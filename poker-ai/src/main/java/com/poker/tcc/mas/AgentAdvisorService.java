package com.poker.tcc.mas;

import com.poker.tcc.api.dto.CardDto;
import com.poker.tcc.api.dto.PlayRequest;
import com.poker.tcc.api.dto.PlayResponse;
import jason.asSemantics.Agent;
import jason.asSyntax.Literal;
import jason.asSyntax.PredicateIndicator;
import jason.infra.local.BaseLocalMAS;
import jason.infra.local.LocalAgArch;
import org.springframework.stereotype.Service;

import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
public class AgentAdvisorService {

    private static final String AGENT_NAME = "advisorAgent";
    private static final PredicateIndicator RECOMMENDATION_PI = new PredicateIndicator("recommendation", 2);
    private static final PredicateIndicator REQUEST_PI = new PredicateIndicator("request", 2);
    private static final PredicateIndicator HAND_RANK_PI = new PredicateIndicator("hand_rank", 1);
    private static final PredicateIndicator HAND_SUIT_PI = new PredicateIndicator("hand_suit", 1);
    private static final PredicateIndicator BOARD_RANK_PI = new PredicateIndicator("board_rank", 1);
    private static final PredicateIndicator BOARD_SUIT_PI = new PredicateIndicator("board_suit", 1);
    private static final PredicateIndicator BOARD_COUNT_PI = new PredicateIndicator("board_count", 1);
    private static final PredicateIndicator BOARD_RANK_COUNT_PI = new PredicateIndicator("board_rank_count", 2);
    private static final PredicateIndicator BOARD_SUIT_COUNT_PI = new PredicateIndicator("board_suit_count", 2);

    public PlayResponse advise(PlayRequest request) {
        validateRequest(request);

        var runner = BaseLocalMAS.getRunner();
        if (runner == null) {
            return new PlayResponse("ERROR", "JaCaMo runner not available");
        }

        var agentArch = runner.getAg(AGENT_NAME);
        if (!(agentArch instanceof LocalAgArch)) {
            return new PlayResponse("ERROR", "Agent not available");
        }

        var localAg = (LocalAgArch) agentArch;
        var agent = localAg.getTS().getAg();

        clearBeliefs(agent);
        addRequestBelief(agent, request);
        addHandBeliefs(agent, request.getHand());
        addBoardBeliefs(agent, request.getCommunity());

        localAg.wakeUpDeliberate();

        var recommendation = waitForRecommendation(agent, 500);
        if (recommendation == null) {
            return new PlayResponse("NO_DECISION", "timeout");
        }

        var action = recommendation.getTerm(0).toString();
        var reason = recommendation.getTerm(1).toString().replace("\"", "");
        return new PlayResponse(action, reason);
    }

    private void validateRequest(PlayRequest request) {
        if (request == null || request.getHand() == null || request.getHand().size() != 2) {
            throw new IllegalArgumentException("hand must contain exactly 2 cards");
        }
    }

    private void clearBeliefs(Agent agent) {
        agent.getBB().abolish(RECOMMENDATION_PI);
        agent.getBB().abolish(REQUEST_PI);
        agent.getBB().abolish(HAND_RANK_PI);
        agent.getBB().abolish(HAND_SUIT_PI);
        agent.getBB().abolish(BOARD_RANK_PI);
        agent.getBB().abolish(BOARD_SUIT_PI);
        agent.getBB().abolish(BOARD_COUNT_PI);
        agent.getBB().abolish(BOARD_RANK_COUNT_PI);
        agent.getBB().abolish(BOARD_SUIT_COUNT_PI);
    }

    private void addRequestBelief(Agent agent, PlayRequest request) {
        var card1 = toCardTerm(request.getHand().get(0));
        var card2 = toCardTerm(request.getHand().get(1));
        var literal = Literal.parseLiteral("request(" + card1 + "," + card2 + ")");
        try {
            agent.addBel(literal);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to add request belief", e);
        }
    }

    private String toCardTerm(CardDto card) {
        var rank = card.getRank().name().toLowerCase(Locale.ROOT);
        var suit = card.getSuit().name().toLowerCase(Locale.ROOT);
        return "card(" + rank + "," + suit + ")";
    }

    private void addHandBeliefs(Agent agent, List<CardDto> hand) {
        for (var card : hand) {
            addBelief(agent, "hand_rank(" + card.getRank().name().toLowerCase(Locale.ROOT) + ")");
            addBelief(agent, "hand_suit(" + card.getSuit().name().toLowerCase(Locale.ROOT) + ")");
        }
    }

    private void addBoardBeliefs(Agent agent, List<CardDto> community) {
        if (community == null) {
            addBelief(agent, "board_count(0)");
            return;
        }

        addBelief(agent, "board_count(" + community.size() + ")");

        for (var card : community) {
            addBelief(agent, "board_rank(" + card.getRank().name().toLowerCase(Locale.ROOT) + ")");
            addBelief(agent, "board_suit(" + card.getSuit().name().toLowerCase(Locale.ROOT) + ")");
        }

        var rankCounts = countBy(community, card -> card.getRank().name().toLowerCase(Locale.ROOT));
        for (var entry : rankCounts.entrySet()) {
            addBelief(agent, "board_rank_count(" + entry.getKey() + "," + entry.getValue() + ")");
        }

        var suitCounts = countBy(community, card -> card.getSuit().name().toLowerCase(Locale.ROOT));
        for (var entry : suitCounts.entrySet()) {
            addBelief(agent, "board_suit_count(" + entry.getKey() + "," + entry.getValue() + ")");
        }
    }

    private Map<String, Long> countBy(List<CardDto> cards, Function<CardDto, String> keyFn) {
        return cards.stream().collect(Collectors.groupingBy(keyFn, Collectors.counting()));
    }

    private void addBelief(Agent agent, String literalText) {
        try {
            agent.addBel(Literal.parseLiteral(literalText));
        } catch (Exception e) {
            throw new IllegalStateException("Failed to add belief: " + literalText, e);
        }
    }

    private Literal waitForRecommendation(Agent agent, long timeoutMs) {
        var start = System.nanoTime();
        while (TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start) < timeoutMs) {
            var rec = findLatest(agent, RECOMMENDATION_PI);
            if (rec != null) {
                return rec;
            }
            try {
                Thread.sleep(25);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
                return null;
            }
        }
        return null;
    }

    private Literal findLatest(Agent agent, PredicateIndicator pi) {
        Iterator<Literal> it = agent.getBB().getCandidateBeliefs(pi);
        if (it == null) {
            return null;
        }
        Literal found = null;
        while (it.hasNext()) {
            found = it.next();
        }
        return found;
    }
}
