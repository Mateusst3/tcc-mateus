!start.

+!start
 <- .print("Poker advisor online").

// Entry point: new play request arrives as a belief.
+request(Card1, Card2)
 <- !set_stage;
    !extract_hand_profile(Card1, Card2);
    !analyze_pairs;
    !analyze_flush;
    !analyze_board_texture;
    !decide_action.

// Step 1: stage based on board count.
+!set_stage : board_count(0)
 <- +stage(preflop).

+!set_stage : board_count(3)
 <- +stage(flop).

+!set_stage : board_count(4)
 <- +stage(turn).

+!set_stage : board_count(5)
 <- +stage(river).

+!set_stage
 <- +stage(unknown).

// Step 2: identify special preflop pattern.
+!extract_hand_profile(card(ace,_), card(king,_))
 <- +hand_type(ace_king).

+!extract_hand_profile(card(king,_), card(ace,_))
 <- +hand_type(ace_king).

+!extract_hand_profile(card(R,_), card(R,_))
 <- +hand_type(pair).

+!extract_hand_profile(_, _)
 <- +hand_type(other).

// Step 3: analyze pairs and trips with board.
+!analyze_pairs : hand_type(pair)
 <- +made_hand(pair_in_hand).

+!analyze_pairs : hand_rank(R) & board_rank(R) & board_rank_count(R,2)
 <- +made_hand(trips).

+!analyze_pairs : hand_rank(R) & board_rank(R)
 <- +made_hand(pair_with_board).

+!analyze_pairs
 <- +made_hand(none).

// Step 4: analyze flush potential.
+!analyze_flush : hand_suit(S) & board_suit_count(S,4)
 <- +made_hand(flush).

+!analyze_flush : hand_suit(S) & board_suit_count(S,3)
 <- +draw(flush_draw).

+!analyze_flush
 <- +draw(no_flush).

// Step 5: simple board texture.
+!analyze_board_texture : board_rank_count(_,2)
 <- +board_texture(paired).

+!analyze_board_texture : board_suit_count(_,3)
 <- +board_texture(flushy).

+!analyze_board_texture
 <- +board_texture(dry).

// Step 6: decide action based on chain of beliefs.
+!decide_action : stage(preflop) & hand_type(ace_king)
 <- !final_action(raise, "preflop_ace_king").

+!decide_action : stage(preflop) & hand_type(pair)
 <- !final_action(raise, "preflop_pair").

+!decide_action : stage(preflop)
 <- !final_action(call, "preflop_other").

+!decide_action : stage(flop) & made_hand(flush)
 <- !final_action(raise, "flop_flush").

+!decide_action : stage(flop) & made_hand(trips)
 <- !final_action(raise, "flop_trips").

+!decide_action : stage(flop) & draw(flush_draw)
 <- !final_action(call, "flop_flush_draw").

+!decide_action : stage(flop) & made_hand(pair_with_board)
 <- !final_action(call, "flop_pair_with_board").

+!decide_action : stage(turn) & made_hand(flush)
 <- !final_action(raise, "turn_flush").

+!decide_action : stage(turn) & draw(flush_draw)
 <- !final_action(call, "turn_flush_draw").

+!decide_action : stage(turn) & made_hand(pair_with_board)
 <- !final_action(call, "turn_pair_with_board").

+!decide_action : stage(river) & made_hand(flush)
 <- !final_action(raise, "river_flush").

+!decide_action : stage(river) & made_hand(pair_with_board)
 <- !final_action(call, "river_pair_with_board").

+!decide_action
 <- !final_action(fold, "no_edge").

// Step 7: produce recommendation.
+!final_action(Action, Reason)
 <- +recommendation(Action, Reason);
    .print("Recommendation:", Action, Reason).
