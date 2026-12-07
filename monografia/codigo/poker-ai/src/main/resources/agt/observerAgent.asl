!start.

+!start
 <- .print("Poker observer online").

// The observer is stateless: each call validates one complete confirmed snapshot.
// Preserve the two input cards while collecting them for duplicate checking.
+!observe_state(Id, card(Rank1, Suit1), card(Rank2, Suit2),
                board(BoardCount, BoardCards, RankCounts, SuitCounts), HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)
  [source(controllerAgent)]
 <- !unique_cards([card(Rank1, Suit1), card(Rank2, Suit2)|BoardCards], [], Unique);
    !route_snapshot(Id, card(Rank1, Suit1), card(Rank2, Suit2), BoardCount,
                    BoardCards, RankCounts, SuitCounts, Unique, HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall).

+!observe_state(Id, _, _, _, _, _, _, _, _)[source(controllerAgent)]
 <- .send(controllerAgent, tell, observation_error(Id, "invalid_snapshot")).

// A repeated card anywhere in the hand and board makes the snapshot invalid.
+!unique_cards([], _, true) <- true.
+!unique_cards([Card|Rest], Seen, false) : .member(Card, Seen) <- true.
+!unique_cards([Card|Rest], Seen, Unique)
 : not .member(Card, Seen)
 <- !unique_cards(Rest, [Card|Seen], Unique).

// Board size and list length must match a valid Hold'em street.
+!route_snapshot(Id, Card1, Card2, 0, [], RankCounts, SuitCounts, true, HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)
 <- .send(controllerAgent, tell,
          observed_state(Id, Card1, Card2, board(0, [], RankCounts, SuitCounts),
                         preflop, HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)).

+!route_snapshot(Id, Card1, Card2, 3,
                 [card(R1,S1),card(R2,S2),card(R3,S3)], RankCounts, SuitCounts, true,
                 HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)
 <- .send(controllerAgent, tell,
          observed_state(Id, Card1, Card2,
                         board(3, [card(R1,S1),card(R2,S2),card(R3,S3)], RankCounts, SuitCounts),
                         flop, HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)).

+!route_snapshot(Id, Card1, Card2, 4,
                 [card(R1,S1),card(R2,S2),card(R3,S3),card(R4,S4)], RankCounts, SuitCounts, true,
                 HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)
 <- .send(controllerAgent, tell,
          observed_state(Id, Card1, Card2,
                         board(4, [card(R1,S1),card(R2,S2),card(R3,S3),card(R4,S4)], RankCounts, SuitCounts),
                         turn, HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)).

+!route_snapshot(Id, Card1, Card2, 5,
                 [card(R1,S1),card(R2,S2),card(R3,S3),card(R4,S4),card(R5,S5)], RankCounts, SuitCounts, true,
                 HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)
 <- .send(controllerAgent, tell,
          observed_state(Id, Card1, Card2,
                         board(5, [card(R1,S1),card(R2,S2),card(R3,S3),card(R4,S4),card(R5,S5)], RankCounts, SuitCounts),
                         river, HeroPlayerId, History, OpponentsInHand, PotSize, AmountToCall)).

+!route_snapshot(Id, _, _, _, _, _, _, _, _, _, _, _, _)
 <- .send(controllerAgent, tell, observation_error(Id, "invalid_board_or_duplicate_card")).
