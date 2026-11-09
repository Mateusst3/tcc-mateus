!start.

+!start
 <- .print("Poker history agent online").

// Each request contains the ordered action log for one hand; no history is retained.
+!analyze_history(Id, Card1, Card2, Board, Stage, HeroPlayerId, Events, Opponents, PotSize, AmountToCall)
   [source(controllerAgent)]
 <- !scan_current_street(Events, HeroPlayerId, Stage, false, none, [],
                         FacingAggression, LastAggressor, AggressionCount);
    .send(controllerAgent, tell,
          history_result(Id, Card1, Card2, Board, Stage, HeroPlayerId, Events, Opponents,
                         FacingAggression, LastAggressor, AggressionCount, PotSize, AmountToCall)).

+!scan_current_street([], _, _, Facing, LastAggressor, Aggressions,
                      Facing, LastAggressor, AggressionCount)
 <- .length(Aggressions, AggressionCount).

// An opponent's bet, raise, or raising all-in puts the hero under pressure.
+!scan_current_street([action_event(Player, Stage, bet, _)|Rest], Hero, Stage,
                       _, _, Aggressions, Facing, Last, FinalCount)
 : Player \== Hero
 <- !scan_current_street(Rest, Hero, Stage, true, Player, [Player|Aggressions],
                         Facing, Last, FinalCount).

+!scan_current_street([action_event(Player, Stage, raise, _)|Rest], Hero, Stage,
                       _, _, Aggressions, Facing, Last, FinalCount)
 : Player \== Hero
 <- !scan_current_street(Rest, Hero, Stage, true, Player, [Player|Aggressions],
                         Facing, Last, FinalCount).

+!scan_current_street([action_event(Player, Stage, all_in_bet, _)|Rest], Hero, Stage,
                       _, _, Aggressions, Facing, Last, FinalCount)
 : Player \== Hero
 <- !scan_current_street(Rest, Hero, Stage, true, Player, [Player|Aggressions],
                         Facing, Last, FinalCount).

+!scan_current_street([action_event(Player, Stage, all_in_raise, _)|Rest], Hero, Stage,
                       _, _, Aggressions, Facing, Last, FinalCount)
 : Player \== Hero
 <- !scan_current_street(Rest, Hero, Stage, true, Player, [Player|Aggressions],
                         Facing, Last, FinalCount).

// A response by the hero clears outstanding pressure; a later raise can reopen it.
+!scan_current_street([action_event(Hero, Stage, call, _)|Rest], Hero, Stage,
                       _, Last, Aggressions, Facing, FinalLast, FinalCount)
 <- !scan_current_street(Rest, Hero, Stage, false, Last, Aggressions,
                         Facing, FinalLast, FinalCount).

+!scan_current_street([action_event(Hero, Stage, raise, _)|Rest], Hero, Stage,
                       _, Last, Aggressions, Facing, FinalLast, FinalCount)
 <- !scan_current_street(Rest, Hero, Stage, false, Last, Aggressions,
                         Facing, FinalLast, FinalCount).

+!scan_current_street([action_event(Hero, Stage, all_in_call, _)|Rest], Hero, Stage,
                       _, Last, Aggressions, Facing, FinalLast, FinalCount)
 <- !scan_current_street(Rest, Hero, Stage, false, Last, Aggressions,
                         Facing, FinalLast, FinalCount).

+!scan_current_street([action_event(Hero, Stage, all_in_bet, _)|Rest], Hero, Stage,
                       _, Last, Aggressions, Facing, FinalLast, FinalCount)
 <- !scan_current_street(Rest, Hero, Stage, false, Last, Aggressions,
                         Facing, FinalLast, FinalCount).

+!scan_current_street([action_event(Hero, Stage, all_in_raise, _)|Rest], Hero, Stage,
                       _, Last, Aggressions, Facing, FinalLast, FinalCount)
 <- !scan_current_street(Rest, Hero, Stage, false, Last, Aggressions,
                         Facing, FinalLast, FinalCount).

// Earlier streets and non-aggressive actions do not alter current-street pressure.
+!scan_current_street([_|Rest], Hero, Stage, Pending, Last, Aggressions,
                       Facing, FinalLast, FinalCount)
 <- !scan_current_street(Rest, Hero, Stage, Pending, Last, Aggressions,
                         Facing, FinalLast, FinalCount).
