!start.

+!start
 <- .print("Poker executor agent online").

// Turn the decision into the stable response envelope consumed by the Controller.
+!execute(Id, Action, Reason, Analysis)[source(decisionAgent)]
 <- .send(controllerAgent, tell, analysis_result(Id, Action, Reason, Analysis)).
