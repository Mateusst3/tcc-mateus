package com.poker.tcc.mas.analyzer;

import jason.asSemantics.DefaultInternalAction;
import jason.asSemantics.TransitionSystem;
import jason.asSemantics.Unifier;
import jason.asSyntax.ListTerm;
import jason.asSyntax.Literal;
import jason.asSyntax.NumberTerm;
import jason.asSyntax.Structure;
import jason.asSyntax.StringTerm;
import jason.asSyntax.Term;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

/** Jason internal action: computes the analysis term consumed by analyzerAgent. */
public class analyze extends DefaultInternalAction {
    private static final java.util.logging.Logger LOGGER = java.util.logging.Logger.getLogger(analyze.class.getName());

    @Override
    public Object execute(TransitionSystem ts, Unifier un, Term[] args) throws Exception {
        if (args.length != 9) throw new IllegalArgumentException("analyze expects hand cards, board, hero, history, opponents, pot values, output");
        try {
            var hole = List.of(card(args[0]), card(args[1]));
            var board = board(args[2]);
            var hero = string(args[3]);
            var events = events(args[4]);
            Integer opponents = args[5].isNumeric() ? (int) ((NumberTerm) args[5]).solve() : null;
            Double potSize = args[6].isNumeric() ? ((NumberTerm) args[6]).solve() : null;
            Double amountToCall = args[7].isNumeric() ? ((NumberTerm) args[7]).solve() : null;
            if (opponents != null && (opponents < 1 || opponents > 9)) throw new IllegalArgumentException("opponentsInHand must be between 1 and 9");
            String seed = java.util.stream.Stream.concat(hole.stream(), board.stream())
                    .map(c -> c.rank() + ":" + c.suit()).sorted().collect(Collectors.joining(",")) + ":" + opponents;
            var result = PokerAnalyzer.analyze(hole, board, hero, events, opponents, seed, potSize, amountToCall);
            String equity = result.equity() == null ? "none" : Double.toString(result.equity());
            String odds = result.potOdds() == null ? "none" : Double.toString(result.potOdds());
            String opponentTerm = result.opponents() == null ? "none" : result.opponents().toString();
            String samples = result.samples() == null ? "0" : result.samples().toString();
            String draws = result.draws().stream().map(s -> s.toLowerCase(Locale.ROOT)).collect(Collectors.joining(",", "[", "]"));
            var range = result.opponentRangeSummary();
            String rangeSummary = "range_summary(" + range.strength().toLowerCase(Locale.ROOT) + ","
                    + range.coverage().toLowerCase(Locale.ROOT) + "," + range.modeledOpponents() + ","
                    + range.aggressiveActions() + "," + range.calls() + ")";
            Literal report = Literal.parseLiteral("analysis(" + result.category() + "," + draws + "," + equity + ","
                    + result.equityStatus().toLowerCase(Locale.ROOT) + "," + odds + ","
                    + result.potOddsStatus().toLowerCase(Locale.ROOT) + "," + opponentTerm + "," + samples + ","
                    + rangeSummary + ")");
            return un.unifies(args[8], report);
        } catch (Exception e) {
            LOGGER.log(java.util.logging.Level.SEVERE, "Analyzer internal action failed", e);
            return un.unifies(args[8], Literal.parseLiteral("analysis_error"));
        }
    }

    private static PokerAnalyzer.Card card(Term term) {
        if (!(term instanceof Structure s) || !s.getFunctor().equals("card") || s.getArity() != 2)
            throw new IllegalArgumentException("invalid card term");
        String rank = s.getTerm(0).toString();
        String suit = s.getTerm(1).toString();
        int r = switch (rank) {
            case "ace" -> 14; case "king" -> 13; case "queen" -> 12; case "jack" -> 11;
            case "ten" -> 10; case "nine" -> 9; case "eight" -> 8; case "seven" -> 7;
            case "six" -> 6; case "five" -> 5; case "four" -> 4; case "three" -> 3;
            case "two" -> 2; default -> Integer.parseInt(rank);
        };
        int su = switch (suit) { case "clubs" -> 0; case "diamonds" -> 1; case "hearts" -> 2; case "spades" -> 3; default -> throw new IllegalArgumentException("invalid suit"); };
        return new PokerAnalyzer.Card(r, su);
    }

    private static List<PokerAnalyzer.Card> board(Term term) {
        if (!(term instanceof Structure s) || !s.getFunctor().equals("board") || s.getArity() < 2)
            throw new IllegalArgumentException("invalid board term");
        List<PokerAnalyzer.Card> cards = new ArrayList<>();
        for (Term value : (ListTerm) s.getTerm(1)) cards.add(card(value));
        return cards;
    }

    private static List<PokerAnalyzer.Event> events(Term term) throws Exception {
        List<PokerAnalyzer.Event> events = new ArrayList<>();
        for (Term value : (ListTerm) term) {
            if (!(value instanceof Structure s) || !s.getFunctor().equals("action_event") || s.getArity() != 4) continue;
            String player = string(s.getTerm(0));
            String street = s.getTerm(1).toString();
            String action = s.getTerm(2).toString();
            Term amountTerm = s.getTerm(3);
            Double amount = amountTerm.toString().equals("none") ? null : ((NumberTerm) amountTerm).solve();
            events.add(new PokerAnalyzer.Event(player, street, action, amount));
        }
        return events;
    }

    private static String string(Term term) throws Exception {
        return term instanceof StringTerm s ? s.getString() : term.toString();
    }
}
