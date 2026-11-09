#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${API_BASE_URL:-http://localhost:8080}"

run_case() {
  local title="$1"
  local payload="$2"
  printf '\n=== %s ===\n' "$title"
  curl -sS -X POST "${BASE_URL}/api/play" \
    -H 'Content-Type: application/json' \
    --data "$payload" | python3 -m json.tool
}

run_case "Pre-flop: mao premium sem historico" '{
  "hand": [
    {"rank": "ACE", "suit": "SPADES"},
    {"rank": "KING", "suit": "HEARTS"}
  ],
  "community": [],
  "opponentsInHand": 1
}'

run_case "Pre-flop: mao fraca enfrentando raise" '{
  "hand": [
    {"rank": "SEVEN", "suit": "CLUBS"},
    {"rank": "TWO", "suit": "DIAMONDS"}
  ],
  "community": [],
  "heroPlayerId": "hero",
  "opponentsInHand": 1,
  "history": [
    {"playerId": "hero", "street": "PREFLOP", "action": "SMALL_BLIND", "amount": 1},
    {"playerId": "bb", "street": "PREFLOP", "action": "BIG_BLIND", "amount": 2},
    {"playerId": "raiser", "street": "PREFLOP", "action": "RAISE", "amount": 6},
    {"playerId": "bb", "street": "PREFLOP", "action": "FOLD"}
  ]
}'

run_case "Pre-flop: raise seguido de call adversario" '{
  "hand": [
    {"rank": "QUEEN", "suit": "SPADES"},
    {"rank": "JACK", "suit": "DIAMONDS"}
  ],
  "community": [],
  "heroPlayerId": "hero",
  "opponentsInHand": 2,
  "history": [
    {"playerId": "small", "street": "PREFLOP", "action": "SMALL_BLIND", "amount": 1},
    {"playerId": "big", "street": "PREFLOP", "action": "BIG_BLIND", "amount": 2},
    {"playerId": "small", "street": "PREFLOP", "action": "RAISE", "amount": 6},
    {"playerId": "big", "street": "PREFLOP", "action": "CALL", "amount": 4}
  ]
}'

run_case "Flop: flush draw contra aposta" '{
  "hand": [
    {"rank": "JACK", "suit": "HEARTS"},
    {"rank": "TEN", "suit": "CLUBS"}
  ],
  "community": [
    {"rank": "NINE", "suit": "HEARTS"},
    {"rank": "TWO", "suit": "HEARTS"},
    {"rank": "FOUR", "suit": "HEARTS"}
  ],
  "heroPlayerId": "hero",
  "opponentsInHand": 1,
  "history": [
    {"playerId": "hero", "street": "PREFLOP", "action": "SMALL_BLIND", "amount": 1},
    {"playerId": "villain", "street": "PREFLOP", "action": "BIG_BLIND", "amount": 2},
    {"playerId": "villain", "street": "PREFLOP", "action": "RAISE", "amount": 6},
    {"playerId": "hero", "street": "PREFLOP", "action": "CALL", "amount": 5},
    {"playerId": "villain", "street": "FLOP", "action": "BET", "amount": 8},
    {"playerId": "hero", "street": "FLOP", "action": "CALL", "amount": 8}
  ]
}'

run_case "Validacao: carta repetida entre mao e bordo" '{
  "hand": [
    {"rank": "ACE", "suit": "SPADES"},
    {"rank": "KING", "suit": "HEARTS"}
  ],
  "community": [
    {"rank": "ACE", "suit": "SPADES"},
    {"rank": "TWO", "suit": "CLUBS"},
    {"rank": "THREE", "suit": "DIAMONDS"}
  ],
  "opponentsInHand": 1
}'
