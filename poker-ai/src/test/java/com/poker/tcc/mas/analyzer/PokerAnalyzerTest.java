package com.poker.tcc.mas.analyzer;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PokerAnalyzerTest {
    private static final List<PokerAnalyzer.Card> HOLE = List.of(
            new PokerAnalyzer.Card(14, 3), new PokerAnalyzer.Card(13, 2));

    @Test
    void queensOnAceAceTwoAreTwoPairsAndNeedOneThirdEquityToCall() {
        var queens = List.of(new PokerAnalyzer.Card(12, 3), new PokerAnalyzer.Card(12, 1));
        var rainbowBoard = List.of(new PokerAnalyzer.Card(14, 2),
                new PokerAnalyzer.Card(14, 1), new PokerAnalyzer.Card(2, 0));
        var result = PokerAnalyzer.analyze(queens, rainbowBoard, null, List.of(), 3,
                "queens-on-paired-flop", 40d, 20d);

        assertEquals("two_pair", result.category());
        assertEquals(1d / 3d, result.potOdds(), 0.000001d);
        org.junit.jupiter.api.Assertions.assertTrue(result.equity() > result.potOdds() + 0.05d);
    }

    @Test
    void usesConfirmedPotAndCallAmountsForPotOdds() {
        var history = List.of(
                new PokerAnalyzer.Event("opponent", "preflop", "raise", 6d),
                new PokerAnalyzer.Event("hero", "preflop", "call", 6d));

        var result = PokerAnalyzer.analyze(HOLE, List.of(), "hero", history, 1,
                "pot-context", 20d, 5d);

        assertEquals(0.2d, result.potOdds(), 0.000001d);
        assertEquals("AVAILABLE", result.potOddsStatus());
    }

    @Test
    void keepsHistoryBasedPotOddsWhenVisualContextIsAbsent() {
        var history = List.of(
                new PokerAnalyzer.Event("opponent", "preflop", "raise", 6d),
                new PokerAnalyzer.Event("hero", "preflop", "call", 6d),
                new PokerAnalyzer.Event("opponent", "flop", "bet", 4d));

        var board = List.of(new PokerAnalyzer.Card(2, 0), new PokerAnalyzer.Card(3, 1),
                new PokerAnalyzer.Card(4, 2));
        var result = PokerAnalyzer.analyze(HOLE, board, "hero", history, 1,
                "history-context", null, null);

        assertEquals(0.2d, result.potOdds(), 0.000001d);
    }
}
