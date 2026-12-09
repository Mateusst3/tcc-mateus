#!/usr/bin/env python3
"""Reproduce the two assumed pot sizes in the 2003 hand case study."""
import json
import os
import urllib.request

base = {
    'hand': [{'rank':'FIVE','suit':'DIAMONDS'}, {'rank':'FOUR','suit':'SPADES'}],
    'community': [{'rank':'JACK','suit':'SPADES'}, {'rank':'FIVE','suit':'SPADES'}, {'rank':'FOUR','suit':'CLUBS'}],
    'heroPlayerId': 'moneymaker',
    'history': [
        {'playerId':'moneymaker','street':'FLOP','action':'CHECK'},
        {'playerId':'farha','street':'FLOP','action':'BET','amount':175000},
    ],
    'opponentsInHand': 1, 'amountToCall': 175000,
}
url = os.environ.get('API_BASE_URL', 'http://127.0.0.1:18080').rstrip('/') + '/api/play'
for pot in (385000, 375000):
    payload = {**base, 'potSize':pot}
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req, timeout=60) as response:
        result = json.load(response)
    assert result['action'] == 'call' and result['reason'] == 'flop_pair_with_board', result
    assert abs(result['analysis']['potOdds'] - 175000/(pot+175000)) < 1e-12, result
    print(json.dumps({'request':payload, 'response':result}, ensure_ascii=False))
