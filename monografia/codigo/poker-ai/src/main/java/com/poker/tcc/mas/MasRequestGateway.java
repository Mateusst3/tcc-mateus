package com.poker.tcc.mas;

import com.poker.tcc.api.dto.ActionHistoryDto;
import com.poker.tcc.api.dto.BettingStreet;
import com.poker.tcc.api.dto.CardDto;
import com.poker.tcc.api.dto.PokerAction;
import com.poker.tcc.api.dto.PlayRequest;
import com.poker.tcc.api.dto.PlayResponse;
import com.poker.tcc.api.dto.AnalysisResultDto;
import com.poker.tcc.api.dto.OpponentRangeSummaryDto;
import jason.asSemantics.Agent;
import jason.asSyntax.Literal;
import jason.asSyntax.PredicateIndicator;
import jason.infra.local.BaseLocalMAS;
import jason.infra.local.LocalAgArch;
import org.springframework.stereotype.Service;

import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.math.BigDecimal;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
public class MasRequestGateway {

    private static final String PROXY_AGENT_NAME = "proxyAgent";
    private static final long QUEUE_TIMEOUT_MS = 500;
    private static final long RESPONSE_TIMEOUT_MS = 5_000;
    private static final PredicateIndicator API_REQUEST_PI = new PredicateIndicator("api_request", 9);
    private static final PredicateIndicator PROXY_RESULT_PI = new PredicateIndicator("proxy_result", 4);

    private final Semaphore requestPermit = new Semaphore(1, true);
    private final AtomicLong requestSequence = new AtomicLong();

    public PlayResponse advise(PlayRequest request) {
        try {
            validateRequest(request);
        } catch (IllegalArgumentException e) {
            return new PlayResponse("ERROR", e.getMessage());
        }

        try {
            if (!requestPermit.tryAcquire(QUEUE_TIMEOUT_MS, TimeUnit.MILLISECONDS)) {
                return new PlayResponse("NO_DECISION", "timeout");
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new PlayResponse("NO_DECISION", "interrupted");
        }

        try {
            var runner = BaseLocalMAS.getRunner();
            if (runner == null) {
                return new PlayResponse("ERROR", "JaCaMo runner not available");
            }

            var agentArch = runner.getAg(PROXY_AGENT_NAME);
            if (!(agentArch instanceof LocalAgArch)) {
                return new PlayResponse("ERROR", "Proxy agent not available");
            }

            var localAg = (LocalAgArch) agentArch;
            var proxy = localAg.getTS().getAg();
            proxy.getBB().abolish(PROXY_RESULT_PI);
            proxy.getBB().abolish(API_REQUEST_PI);

            var requestId = requestSequence.incrementAndGet();
            addRequestBelief(proxy, requestId, request);
            localAg.wakeUpDeliberate();

            var result = waitForResult(proxy, requestId, RESPONSE_TIMEOUT_MS);
            if (result == null) {
                return new PlayResponse("NO_DECISION", "timeout");
            }

            var actionTerm = result.getTerm(1).toString();
            var action = "error".equals(actionTerm) ? "ERROR" : actionTerm;
            var reason = result.getTerm(2).toString().replace("\"", "");
            return new PlayResponse(action, reason, analysisResult(result.getTerm(3)));
        } finally {
            requestPermit.release();
        }
    }

    private void validateRequest(PlayRequest request) {
        if (request == null || request.getHand() == null || request.getHand().size() != 2) {
            throw new IllegalArgumentException("hand must contain exactly 2 cards");
        }
        request.getHand().forEach(this::validateCard);
        if (request.getCommunity() != null) {
            request.getCommunity().forEach(this::validateCard);
        }
        validateHistory(request);
        if (request.getOpponentsInHand() != null
                && (request.getOpponentsInHand() < 1 || request.getOpponentsInHand() > 9)) {
            throw new IllegalArgumentException("opponentsInHand must be between 1 and 9");
        }
        if ((request.getPotSize() == null) != (request.getAmountToCall() == null)) {
            throw new IllegalArgumentException("potSize and amountToCall must be provided together");
        }
        if (request.getPotSize() != null && (request.getPotSize().signum() < 0
                || request.getAmountToCall().signum() < 0
                || !Double.isFinite(request.getPotSize().doubleValue())
                || !Double.isFinite(request.getAmountToCall().doubleValue()))) {
            throw new IllegalArgumentException("potSize and amountToCall must be non-negative");
        }
    }

    private void validateHistory(PlayRequest request) {
        var history = request.getHistory();
        if (history == null || history.isEmpty()) {
            return;
        }
        if (request.getHeroPlayerId() == null || request.getHeroPlayerId().isBlank()) {
            throw new IllegalArgumentException("heroPlayerId is required when history is provided");
        }

        var communityCount = request.getCommunity() == null ? 0 : request.getCommunity().size();
        var currentStreetOrder = streetOrderForBoardCount(communityCount);
        var previousStreetOrder = -1;
        for (var event : history) {
            if (event == null || event.getPlayerId() == null || event.getPlayerId().isBlank()
                    || event.getStreet() == null || event.getAction() == null) {
                throw new IllegalArgumentException("each history event must include playerId, street and action");
            }

            var streetOrder = event.getStreet().ordinal();
            if (streetOrder < previousStreetOrder) {
                throw new IllegalArgumentException("history events must be ordered by betting street");
            }
            if (currentStreetOrder >= 0 && streetOrder > currentStreetOrder) {
                throw new IllegalArgumentException("history contains an action from a future betting street");
            }
            if (isForcedBet(event.getAction()) && event.getStreet() != BettingStreet.PREFLOP) {
                throw new IllegalArgumentException("forced bets must belong to the preflop street");
            }
            validateAmount(event);
            previousStreetOrder = streetOrder;
        }
    }

    private int streetOrderForBoardCount(int boardCount) {
        return switch (boardCount) {
            case 0 -> BettingStreet.PREFLOP.ordinal();
            case 3 -> BettingStreet.FLOP.ordinal();
            case 4 -> BettingStreet.TURN.ordinal();
            case 5 -> BettingStreet.RIVER.ordinal();
            default -> -1;
        };
    }

    private boolean isForcedBet(PokerAction action) {
        return action == PokerAction.ANTE || action == PokerAction.SMALL_BLIND
                || action == PokerAction.BIG_BLIND;
    }

    private void validateAmount(ActionHistoryDto event) {
        var amount = event.getAmount();
        var movesChips = switch (event.getAction()) {
            case FOLD, CHECK -> false;
            default -> true;
        };
        if (movesChips && (amount == null || amount.signum() <= 0)) {
            throw new IllegalArgumentException("chip-moving history events require a positive amount");
        }
        if (!movesChips && amount != null) {
            throw new IllegalArgumentException("fold and check history events must not include an amount");
        }
    }

    private void validateCard(CardDto card) {
        if (card == null || card.getRank() == null || card.getSuit() == null) {
            throw new IllegalArgumentException("each card must include rank and suit");
        }
    }

    private void addRequestBelief(Agent proxy, long requestId, PlayRequest request) {
        var hand = request.getHand();
        var community = request.getCommunity() == null ? List.<CardDto>of() : request.getCommunity();
        var rankCounts = countBy(community, this::rankName);
        var suitCounts = countBy(community, this::suitName);
        var literalText = "api_request(" + requestId + "," + cardTerm(hand.get(0)) + ","
                + cardTerm(hand.get(1)) + ",board(" + community.size() + ","
                + cardListTerm(community) + "," + countListTerm(rankCounts, "rank_count")
                + "," + countListTerm(suitCounts, "suit_count") + "),"
                + stringTerm(request.getHeroPlayerId() == null ? "" : request.getHeroPlayerId()) + ","
                + historyTerm(request.getHistory()) + ","
                + (request.getOpponentsInHand() == null ? "none" : request.getOpponentsInHand()) + ","
                + decimalTerm(request.getPotSize()) + "," + decimalTerm(request.getAmountToCall()) + ")";
        try {
            proxy.addBel(Literal.parseLiteral(literalText));
        } catch (Exception e) {
            throw new IllegalStateException("Failed to submit request to proxy agent", e);
        }
    }

    private String cardListTerm(List<CardDto> cards) {
        return cards.stream().map(this::cardTerm).collect(Collectors.joining(",", "[", "]"));
    }

    private String countListTerm(Map<String, Long> counts, String functor) {
        return counts.entrySet().stream()
                .map(entry -> functor + "(" + entry.getKey() + "," + entry.getValue() + ")")
                .collect(Collectors.joining(",", "[", "]"));
    }

    private String cardTerm(CardDto card) {
        return "card(" + rankName(card) + "," + suitName(card) + ")";
    }

    private String historyTerm(List<ActionHistoryDto> history) {
        if (history == null || history.isEmpty()) {
            return "[]";
        }
        return history.stream().map(event -> "action_event(" + stringTerm(event.getPlayerId()) + ","
                        + event.getStreet().name().toLowerCase(Locale.ROOT) + ","
                        + event.getAction().name().toLowerCase(Locale.ROOT) + ","
                        + amountTerm(event) + ")")
                .collect(Collectors.joining(",", "[", "]"));
    }

    private String amountTerm(ActionHistoryDto event) {
        return event.getAmount() == null ? "none" : event.getAmount().stripTrailingZeros().toPlainString();
    }

    private String decimalTerm(BigDecimal value) {
        return value == null ? "none" : value.stripTrailingZeros().toPlainString();
    }

    private String stringTerm(String value) {
        var escaped = value.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t");
        return "\"" + escaped + "\"";
    }

    private String rankName(CardDto card) {
        return card.getRank().name().toLowerCase(Locale.ROOT);
    }

    private String suitName(CardDto card) {
        return card.getSuit().name().toLowerCase(Locale.ROOT);
    }

    private AnalysisResultDto analysisResult(jason.asSyntax.Term term) {
        if (!(term instanceof Literal literal) || !"analysis".equals(literal.getFunctor()) || literal.getArity() != 9) {
            return null;
        }
        var draws = new java.util.ArrayList<String>();
        if (literal.getTerm(1) instanceof jason.asSyntax.ListTerm list) {
            for (var draw : list) {
                draws.add(draw.toString());
            }
        }
        OpponentRangeSummaryDto rangeSummary = null;
        if (literal.getTerm(8) instanceof jason.asSyntax.Structure range &&
                "range_summary".equals(range.getFunctor()) && range.getArity() == 5) {
            rangeSummary = new OpponentRangeSummaryDto(
                    range.getTerm(0).toString().toUpperCase(Locale.ROOT),
                    range.getTerm(1).toString().toUpperCase(Locale.ROOT),
                    integerOrNull(range.getTerm(2)), integerOrNull(range.getTerm(3)),
                    integerOrNull(range.getTerm(4)));
        }
        return new AnalysisResultDto(
                literal.getTerm(0).toString(), draws,
                numericOrNull(literal.getTerm(2)), literal.getTerm(3).toString().toUpperCase(Locale.ROOT),
                numericOrNull(literal.getTerm(4)), literal.getTerm(5).toString().toUpperCase(Locale.ROOT),
                integerOrNull(literal.getTerm(6)), integerOrNull(literal.getTerm(7)), rangeSummary);
    }

    private Double numericOrNull(jason.asSyntax.Term term) {
        if (!(term instanceof jason.asSyntax.NumberTerm number)) {
            return null;
        }
        try {
            return number.solve();
        } catch (jason.NoValueException ignored) {
            return null;
        }
    }

    private Integer integerOrNull(jason.asSyntax.Term term) {
        Double value = numericOrNull(term);
        return value == null ? null : value.intValue();
    }

    private Map<String, Long> countBy(List<CardDto> cards, Function<CardDto, String> keyFn) {
        return cards.stream().collect(Collectors.groupingBy(
                keyFn, LinkedHashMap::new, Collectors.counting()));
    }

    private Literal waitForResult(Agent proxy, long requestId, long timeoutMs) {
        var deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(timeoutMs);
        while (System.nanoTime() < deadline) {
            var result = findResult(proxy, requestId);
            if (result != null) {
                return result;
            }
            try {
                Thread.sleep(20);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return null;
            }
        }
        return null;
    }

    private Literal findResult(Agent proxy, long requestId) {
        Iterator<Literal> results = proxy.getBB().getCandidateBeliefs(PROXY_RESULT_PI);
        if (results == null) {
            return null;
        }
        while (results.hasNext()) {
            var result = results.next();
            if (Long.toString(requestId).equals(result.getTerm(0).toString())) {
                return result;
            }
        }
        return null;
    }
}
