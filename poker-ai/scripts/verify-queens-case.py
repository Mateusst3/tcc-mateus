#!/usr/bin/env python3
"""Reproduce the documented preflop queens scenario through the API."""
import json
import os
import urllib.request

payload = {'hand': [{'rank':'QUEEN','suit':'SPADES'}, {'rank':'QUEEN','suit':'DIAMONDS'}],
           'community': [], 'opponentsInHand': 1, 'potSize': 20, 'amountToCall': 0}
url = os.environ.get('API_BASE_URL', 'http://127.0.0.1:18080').rstrip('/') + '/api/play'
request = urllib.request.Request(url, data=json.dumps(payload).encode(), headers={'Content-Type':'application/json'})
with urllib.request.urlopen(request, timeout=60) as response:
    result = json.load(response)
assert result['action'] == 'raise' and result['reason'] == 'preflop_pair', result
assert result['analysis']['handCategory'] == 'one_pair', result
assert result['analysis']['potOdds'] == 0 and result['analysis']['sampleCount'] == 5000, result
print(json.dumps({'request':payload,'response':result}, ensure_ascii=False))
