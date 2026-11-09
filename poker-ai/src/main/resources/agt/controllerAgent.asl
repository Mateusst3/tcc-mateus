!start.

+!start <- .print("Poker controller online").

+!coordinate_play(Id, Card1, Card2, Board, Hero, History, Opponents, PotSize, AmountToCall)[source(proxyAgent)]
 <- .send(observerAgent, achieve, observe_state(Id, Card1, Card2, Board, Hero, History, Opponents, PotSize, AmountToCall)).

+observed_state(Id, Card1, Card2, Board, Stage, Hero, History, Opponents, PotSize, AmountToCall)[source(observerAgent)]
 <- .send(historyAgent, achieve,
          analyze_history(Id, Card1, Card2, Board, Stage, Hero, History, Opponents, PotSize, AmountToCall));
    .abolish(observed_state(Id, Card1, Card2, Board, Stage, Hero, History, Opponents, PotSize, AmountToCall)).

+history_result(Id, Card1, Card2, Board, Stage, Hero, History, Opponents,
                Facing, LastAggressor, AggressionCount, PotSize, AmountToCall)[source(historyAgent)]
 <- .send(analyzerAgent, achieve,
          analyze_snapshot(Id, Card1, Card2, Board, Stage, Hero, History, Opponents,
                           Facing, LastAggressor, AggressionCount, PotSize, AmountToCall));
    .abolish(history_result(Id, Card1, Card2, Board, Stage, Hero, History, Opponents,
                            Facing, LastAggressor, AggressionCount, PotSize, AmountToCall)).

+analysis_result(Id, Card1, Card2, Board, Stage, Facing, LastAggressor, Count, Analysis)
   [source(analyzerAgent)]
 <- .send(decisionAgent, achieve,
          decide(Id, Card1, Card2, Board, Stage, Facing, LastAggressor, Count, Analysis));
    .abolish(analysis_result(Id, Card1, Card2, Board, Stage, Facing, LastAggressor, Count, Analysis)).

+analysis_error(Id)[source(analyzerAgent)]
 <- .send(proxyAgent, tell, controller_result(Id, error, "analysis_failed", none));
    .abolish(analysis_error(Id)).

+history_error(Id, Reason)[source(historyAgent)]
 <- .send(proxyAgent, tell, controller_result(Id, error, Reason, none));
    .abolish(history_error(Id, Reason)).

+observation_error(Id, Reason)[source(observerAgent)]
 <- .send(proxyAgent, tell, controller_result(Id, error, Reason, none));
    .abolish(observation_error(Id, Reason)).

+analysis_result(Id, Action, Reason, Analysis)[source(executorAgent)]
 <- .send(proxyAgent, tell, controller_result(Id, Action, Reason, Analysis));
    .abolish(analysis_result(Id, Action, Reason, Analysis)).
