!start.

+!start
 <- .print("Poker decision agent online").

// Each request has its own ID, so beliefs and replies cannot be mixed.
+!decide(Id, Card1, Card2, board(_, BoardCards, RankCounts, SuitCounts), Stage,
          FacingAggression, LastAggressor, AggressionCount, Analysis)[source(controllerAgent)]
 <- !load_hand(Id, Card1, Card2);
    +stage(Id, Stage);
    +history_context(Id, FacingAggression, LastAggressor, AggressionCount);
    !load_board_cards(Id, BoardCards);
    !load_rank_counts(Id, RankCounts);
    !load_suit_counts(Id, SuitCounts);
    !extract_hand_profile(Id, Card1, Card2);
    !analyze_pairs(Id);
    !analyze_flush(Id);
    !analyze_board_texture(Id);
    !decide_action(Id);
    ?recommendation(Id, BaseAction, BaseReason);
    !adjust_recommendation(Analysis, BaseAction, BaseReason, Action, Reason);
    .send(executorAgent, achieve, execute(Id, Action, Reason, Analysis));
    !clear_request(Id).

+!load_hand(Id, card(Rank1, Suit1), card(Rank2, Suit2))
 <- +hand_rank(Id, Rank1);
    +hand_rank(Id, Rank2);
    +hand_suit(Id, Suit1);
    +hand_suit(Id, Suit2).

+!load_board_cards(_, []) <- true.
+!load_board_cards(Id, [card(Rank, Suit)|Rest])
 <- +board_rank(Id, Rank);
    +board_suit(Id, Suit);
    !load_board_cards(Id, Rest).

+!load_rank_counts(_, []) <- true.
+!load_rank_counts(Id, [rank_count(Rank, Count)|Rest])
 <- +board_rank_count(Id, Rank, Count);
    !load_rank_counts(Id, Rest).

+!load_suit_counts(_, []) <- true.
+!load_suit_counts(Id, [suit_count(Suit, Count)|Rest])
 <- +board_suit_count(Id, Suit, Count);
    !load_suit_counts(Id, Rest).

// Basic preflop hand patterns.
+!extract_hand_profile(Id, card(ace,_), card(king,_))
 <- +hand_type(Id, ace_king).

+!extract_hand_profile(Id, card(king,_), card(ace,_))
 <- +hand_type(Id, ace_king).

+!extract_hand_profile(Id, card(Rank,_), card(Rank,_))
 <- +hand_type(Id, pair).

+!extract_hand_profile(Id, _, _)
 <- +hand_type(Id, other).

// Simplified pair/trips and flush analysis.
+!analyze_pairs(Id) : hand_type(Id, pair)
 <- +made_hand(Id, pair_in_hand).

+!analyze_pairs(Id) : hand_rank(Id, Rank) & board_rank(Id, Rank) & board_rank_count(Id, Rank, 2)
 <- +made_hand(Id, trips).

+!analyze_pairs(Id) : hand_rank(Id, Rank) & board_rank(Id, Rank)
 <- +made_hand(Id, pair_with_board).

+!analyze_pairs(Id)
 <- +made_hand(Id, none).

+!analyze_flush(Id) : hand_suit(Id, Suit) & board_suit_count(Id, Suit, 4)
 <- +made_hand(Id, flush).

+!analyze_flush(Id) : hand_suit(Id, Suit) & board_suit_count(Id, Suit, 3)
 <- +draw(Id, flush_draw).

+!analyze_flush(Id)
 <- +draw(Id, no_flush).

+!analyze_board_texture(Id) : board_rank_count(Id, _, 2)
 <- +board_texture(Id, paired).

+!analyze_board_texture(Id) : board_suit_count(Id, _, 3)
 <- +board_texture(Id, flushy).

+!analyze_board_texture(Id)
 <- +board_texture(Id, dry).

// Select a recommendation from the request-scoped beliefs.
+!decide_action(Id) : stage(Id, preflop) & hand_type(Id, ace_king)
 <- !final_action(Id, raise, "preflop_ace_king").

+!decide_action(Id) : stage(Id, preflop) & hand_type(Id, pair)
 <- !final_action(Id, raise, "preflop_pair").

+!decide_action(Id) : stage(Id, preflop) & hand_type(Id, other) & history_context(Id, true, _, _)
 <- !final_action(Id, fold, "preflop_other_facing_aggression").

+!decide_action(Id) : stage(Id, preflop) & hand_type(Id, other) & history_context(Id, false, _, _)
 <- !final_action(Id, call, "preflop_other").

+!decide_action(Id) : stage(Id, flop) & made_hand(Id, flush)
 <- !final_action(Id, raise, "flop_flush").

+!decide_action(Id) : stage(Id, flop) & made_hand(Id, trips)
 <- !final_action(Id, raise, "flop_trips").

+!decide_action(Id) : stage(Id, flop) & draw(Id, flush_draw)
 <- !final_action(Id, call, "flop_flush_draw").

+!decide_action(Id) : stage(Id, flop) & made_hand(Id, pair_with_board)
 <- !final_action(Id, call, "flop_pair_with_board").

+!decide_action(Id) : stage(Id, turn) & made_hand(Id, flush)
 <- !final_action(Id, raise, "turn_flush").

+!decide_action(Id) : stage(Id, turn) & draw(Id, flush_draw)
 <- !final_action(Id, call, "turn_flush_draw").

+!decide_action(Id) : stage(Id, turn) & made_hand(Id, pair_with_board)
 <- !final_action(Id, call, "turn_pair_with_board").

+!decide_action(Id) : stage(Id, river) & made_hand(Id, flush)
 <- !final_action(Id, raise, "river_flush").

+!decide_action(Id) : stage(Id, river) & made_hand(Id, pair_with_board)
 <- !final_action(Id, call, "river_pair_with_board").

+!decide_action(Id)
 <- !final_action(Id, fold, "no_edge").

+!final_action(Id, Action, Reason)
 <- +recommendation(Id, Action, Reason).

// When nothing needs to be paid, continuing is a check, never a fold or call.
+!adjust_recommendation(analysis(_, _, _, _, 0, available, _, _, _), fold, _, check,
                        "check_no_bet_to_call")
 <- true.

+!adjust_recommendation(analysis(_, _, _, _, 0, available, _, _, _), call, _, check,
                        "check_no_bet_to_call")
 <- true.

// Reconsider heuristic folds as well as calls when both metrics are available.
// Keep the existing five-percentage-point margin; do not fabricate missing metrics.
+!adjust_recommendation(analysis(_, _, Equity, available, PotOdds, available, _, _, _), fold, _, call,
                        "call_equity_above_pot_odds")
 : Equity > PotOdds + 0.05
 <- true.

+!adjust_recommendation(analysis(_, _, Equity, available, PotOdds, available, _, _, _), call, BaseReason, call,
                        BaseReason)
 : Equity > PotOdds + 0.05
 <- true.

+!adjust_recommendation(analysis(_, _, Equity, available, PotOdds, available, _, _, _), call, _, fold,
                        "fold_equity_below_pot_odds")
 : Equity <= PotOdds + 0.05
 <- true.

+!adjust_recommendation(_, BaseAction, BaseReason, BaseAction, BaseReason)
 <- true.

// Remove request-scoped beliefs after sending the response.
+!clear_request(Id)
 <- .abolish(hand_rank(Id,_));
    .abolish(hand_suit(Id,_));
    .abolish(board_rank(Id,_));
    .abolish(board_suit(Id,_));
    .abolish(board_rank_count(Id,_,_));
    .abolish(board_suit_count(Id,_,_));
    .abolish(stage(Id,_));
    .abolish(history_context(Id,_,_,_));
    .abolish(hand_type(Id,_));
    .abolish(made_hand(Id,_));
    .abolish(draw(Id,_));
    .abolish(board_texture(Id,_));
    .abolish(recommendation(Id,_,_)).
