!start.

+!start
 <- .print("Poker proxy online").

// The Spring gateway injects each HTTP request only into this agent.
+api_request(RequestId, Card1, Card2, Board, HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)
 <- .send(controllerAgent, achieve,
          coordinate_play(RequestId, Card1, Card2, Board, HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)).

// A tell message is received as a belief annotated with its sender.
+controller_result(RequestId, Action, Reason, Analysis)[source(controllerAgent)]
 <- +proxy_result(RequestId, Action, Reason, Analysis);
    .abolish(controller_result(RequestId, Action, Reason, Analysis)).
