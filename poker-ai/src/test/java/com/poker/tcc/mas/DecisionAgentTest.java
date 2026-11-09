package com.poker.tcc.mas;

import jason.architecture.AgArch;
import jason.asSemantics.Agent;
import jason.asSemantics.Intention;
import jason.asSyntax.ASSyntax;
import jason.runtime.Settings;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.io.StringReader;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertNotNull;

class DecisionAgentTest {
    @ParameterizedTest
    @CsvSource({
            "0.64,available,0.3333333333333333,available,fold,call,call_equity_above_pot_odds",
            "0.20,available,0.3333333333333333,available,fold,fold,baseline",
            "0.20,available,0.3333333333333333,available,call,fold,fold_equity_below_pot_odds",
            "0.64,available,0.3333333333333333,available,call,call,baseline",
            "0.38,available,0.3333333333333333,available,fold,fold,baseline",
            "0.5,available,0.45,available,call,fold,fold_equity_below_pot_odds",
            "none,opponent_count_missing,0.3333333333333333,available,fold,fold,baseline",
            "0.64,available,none,history_missing,fold,fold,baseline",
            "0.64,available,0.3333333333333333,available,raise,raise,baseline",
            "0.64,available,0.0,available,fold,check,check_no_bet_to_call",
            "none,opponent_count_missing,0.0,available,call,check,check_no_bet_to_call"
    })
    void adjustsTheRealJasonPlan(String equity, String equityStatus, String potOdds,
                                String potOddsStatus, String baseAction,
                                String expectedAction, String expectedReason) throws Exception {
        var source = Path.of("src/main/resources/agt/decisionAgent.asl").toAbsolutePath().toString();
        var agent = Agent.create(new AgArch(), Agent.class.getName(), null, source, new Settings());
        // Run the production adjustment goal with deterministic metrics, rather than
        // reimplementing its policy in Java or depending on Monte Carlo sampling.
        var analysis = "analysis(two_pair,[]," + equity + "," + equityStatus + ","
                + potOdds + "," + potOddsStatus + ",3,5000,unknown)";
        agent.parseAS(new StringReader("+!probe <- !adjust_recommendation(" + analysis
                + "," + baseAction + ",\"baseline\",Action,Reason); +probe_result(Action,Reason)."), "probe");
        var expected = ASSyntax.parseLiteral("probe_result(" + expectedAction + ",\"" + expectedReason + "\")");
        agent.getTS().getC().addAchvGoal(ASSyntax.parseLiteral("probe"), Intention.EmptyInt);
        for (int cycle = 0; cycle < 200 && agent.getBB().contains(expected) == null; cycle++) {
            agent.getTS().reasoningCycle();
        }
        assertNotNull(agent.getBB().contains(expected), "Expected " + expected + " for " + analysis);
    }
}
