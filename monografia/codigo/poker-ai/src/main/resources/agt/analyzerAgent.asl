!start.

+!start <- .print("Poker analyzer online").

+!analyze_snapshot(Id, Card1, Card2, Board, Stage, Hero, History, Opponents,
                  Facing, LastAggressor, AggressionCount, PotSize, AmountToCall)[source(controllerAgent)]
 <- com.poker.tcc.mas.analyzer.analyze(Card1, Card2, Board, Hero, History, Opponents, PotSize, AmountToCall, Report);
    !route_result(Id, Card1, Card2, Board, Stage, Facing, LastAggressor, AggressionCount, Report).

+!route_result(Id, Card1, Card2, Board, Stage, Facing, LastAggressor, Count, analysis_error)
 <- .send(controllerAgent, tell, analysis_error(Id)).

+!route_result(Id, Card1, Card2, Board, Stage, Facing, LastAggressor, Count, Report)
 <- .send(controllerAgent, tell,
          analysis_result(Id, Card1, Card2, Board, Stage, Facing, LastAggressor, Count, Report)).
