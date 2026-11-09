#!/usr/bin/env python3
"""Exercise decision regressions through the real HTTP -> Jason -> HTTP path."""

import json
import os
import urllib.request

API = os.environ.get("API_BASE_URL", "http://127.0.0.1:8080").rstrip("/")


def card(rank, suit):
    return {"rank": rank, "suit": suit}


def play(payload):
    request = urllib.request.Request(
        f"{API}/api/play", data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def expect_error(payload, fragment):
    result = play(payload)
    assert result["action"] == "ERROR", result
    assert fragment in result.get("reason", ""), result


def main():
    queens = [card("QUEEN", "SPADES"), card("QUEEN", "DIAMONDS")]
    flop = [card("ACE", "HEARTS"), card("ACE", "DIAMONDS"), card("TWO", "CLUBS")]
    base = {"hand": queens, "community": flop, "opponentsInHand": 3,
            "potSize": 40, "amountToCall": 20}
    for street, board in [
        ("flop", flop), ("turn", flop + [card("TEN", "CLUBS")]),
        ("river", flop + [card("TEN", "CLUBS"), card("THREE", "HEARTS")]),
    ]:
        result = play({**base, "community": board})
        assert result["action"] == "call", result
        assert result["reason"] == "call_equity_above_pot_odds", result
        analysis = result["analysis"]
        assert analysis["handCategory"] == "two_pair", result
        assert abs(analysis["potOdds"] - 1 / 3) < 1e-9, result
        assert analysis["equity"] > analysis["potOdds"] + 0.05, result
        print(f"OK: QQ paired board {street}: call; equity={analysis['equity']:.4f}")

    result = play({**base, "potSize": 1, "amountToCall": 99})
    assert result["action"] == "fold", result
    print("OK: unfavorable equity/price keeps fold")

    # A call selected by an existing pair-with-board rule must still be rejected
    # when the price is too high, despite the new fold-to-call adjustment.
    result = play({**base, "hand": [card("KING", "SPADES"), card("JACK", "DIAMONDS")],
                   "community": [card("KING", "HEARTS"), card("ACE", "DIAMONDS"),
                                 card("TWO", "CLUBS")], "potSize": 1, "amountToCall": 99})
    assert result["action"] == "fold", result
    assert result["reason"] == "fold_equity_below_pot_odds", result
    print("OK: unfavorable baseline call becomes fold")

    result = play({**base, "opponentsInHand": None, "amountToCall": 0})
    assert result["action"] == "check", result
    print("OK: no payment needed returns check, even without equity")

    result = play({**base, "potSize": None, "amountToCall": None})
    assert result["action"] == "fold", result
    assert result["analysis"]["potOddsStatus"] == "HISTORY_MISSING", result
    print("OK: missing metrics preserve the existing fallback")

    result = play({**base, "hand": [card("ACE", "SPADES"), card("KING", "HEARTS")],
                   "community": []})
    assert result["action"] == "raise", result
    print("OK: premium preflop raise remains unchanged")
    print("OK: 8 decision regressions passed through all seven agents")

    weak = [card("SEVEN", "CLUBS"), card("TWO", "DIAMONDS")]
    priced = {"hand": weak, "community": [], "opponentsInHand": 1,
              "potSize": 1, "amountToCall": 99}
    result = play(priced)
    assert result["action"] == "fold", result
    assert result["reason"] == "fold_equity_below_pot_odds", result
    facing = {**priced, "heroPlayerId": "hero", "history": [
        {"playerId": "opponent-1", "street": "PREFLOP", "action": "RAISE", "amount": 99},
    ]}
    result = play(facing)
    assert result["action"] == "fold", result
    assert result["reason"] == "preflop_other_facing_aggression", result
    print("OK: opponent raise reaches the decision as current-street aggression")

    flop = [card("TWO", "CLUBS"), card("THREE", "DIAMONDS"), card("FOUR", "HEARTS")]
    derived = play({
        "hand": weak, "community": flop, "heroPlayerId": "hero", "opponentsInHand": 1,
        "history": [
            {"playerId": "hero", "street": "PREFLOP", "action": "SMALL_BLIND", "amount": 1},
            {"playerId": "opponent-1", "street": "PREFLOP", "action": "BIG_BLIND", "amount": 2},
            {"playerId": "opponent-1", "street": "FLOP", "action": "BET", "amount": 4},
        ],
    })
    assert derived["analysis"]["potOddsStatus"] == "AVAILABLE", derived
    assert abs(derived["analysis"]["potOdds"] - 4 / 11) < 1e-9, derived
    assert derived["analysis"]["opponentRangeSummary"]["aggressiveActions"] == 1, derived
    print("OK: blinds and a bet derive pot odds when the request omits them")

    all_in = {
        "hand": weak, "community": [], "heroPlayerId": "hero", "opponentsInHand": 1,
        "history": [
            {"playerId": "opponent-1", "street": "PREFLOP", "action": "ALL_IN_BET", "amount": 20},
        ],
    }
    blocked = play(all_in)
    assert blocked["analysis"]["potOddsStatus"] == "SIDE_POT_UNSUPPORTED", blocked
    explicit = play({**all_in, "potSize": 40, "amountToCall": 20})
    assert explicit["analysis"]["potOddsStatus"] == "AVAILABLE", explicit
    assert abs(explicit["analysis"]["potOdds"] - 1 / 3) < 1e-9, explicit
    assert explicit["analysis"]["opponentRangeSummary"]["aggressiveActions"] >= 1, explicit
    print("OK: all-in blocks derived pot odds and still counts when pot and call are explicit")

    expect_error({**facing, "heroPlayerId": None}, "heroPlayerId is required")
    expect_error({**priced, "community": flop, "heroPlayerId": "hero", "history": [
        {"playerId": "opponent-1", "street": "FLOP", "action": "BET", "amount": 4},
        {"playerId": "hero", "street": "PREFLOP", "action": "CALL", "amount": 4},
    ]}, "ordered by betting street")
    expect_error({**priced, "heroPlayerId": "hero", "history": [
        {"playerId": "opponent-1", "street": "FLOP", "action": "BET", "amount": 4},
    ]}, "future betting street")
    expect_error({**priced, "heroPlayerId": "hero", "history": [
        {"playerId": "hero", "street": "PREFLOP", "action": "CHECK", "amount": 1},
    ]}, "must not include an amount")
    expect_error({**priced, "heroPlayerId": "hero", "history": [
        {"playerId": "opponent-1", "street": "PREFLOP", "action": "RAISE", "amount": 0},
    ]}, "positive amount")
    print("OK: history validation rejects missing hero, order, future street, and amounts")


if __name__ == "__main__":
    main()
