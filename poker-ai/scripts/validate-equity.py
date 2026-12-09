#!/usr/bin/env python3
"""Independent exhaustive turn/river benchmark against one random opponent."""
import itertools
import json
import random
import sys
import urllib.request
from collections import Counter

RANKS = '23456789TJQKA'
SUITS = 'CDHS'
NAMES = {'T':'TEN','J':'JACK','Q':'QUEEN','K':'KING','A':'ACE', **dict(zip('23456789', ['TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE']))}
SUIT_NAMES = dict(zip(SUITS, ['CLUBS','DIAMONDS','HEARTS','SPADES']))
DECK = [(r,s) for r in range(2,15) for s in SUITS]

def card(x): return (RANKS.index(x[0])+2,x[1])
def five(cards):
    ranks = sorted((r for r, _ in cards), reverse=True)
    counts = Counter(ranks)
    groups = sorted(((n,r) for r,n in counts.items()), reverse=True)
    unique = set(ranks)
    if 14 in unique: unique.add(1)
    straight = max((h for h in range(5,15) if set(range(h-4,h+1)) <= unique), default=0)
    flush = len({s for _,s in cards}) == 1
    if flush and straight: return (8,straight)
    if groups[0][0] == 4: return (7,groups[0][1],groups[1][1])
    if [x[0] for x in groups] == [3,2]: return (6,groups[0][1],groups[1][1])
    if flush: return (5,*ranks)
    if straight: return (4,straight)
    if groups[0][0] == 3: return (3,groups[0][1],*sorted((r for r,n in counts.items() if n==1),reverse=True))
    pairs = sorted((r for r,n in counts.items() if n==2),reverse=True)
    if len(pairs)==2: return (2,*pairs,max(r for r,n in counts.items() if n==1))
    if pairs: return (1,pairs[0],*sorted((r for r,n in counts.items() if n==1),reverse=True))
    return (0,*ranks)

def rank(cards): return max(map(five,itertools.combinations(cards,5)))
def dto(c): return {'rank':NAMES[RANKS[c[0]-2]],'suit':SUIT_NAMES[c[1]]}
def run(name, hand, board):
    hand=list(map(card,hand.split())); board=list(map(card,board.split()))
    known=set(hand+board); available=[c for c in DECK if c not in known]
    if len(known) != len(hand) + len(board) or len(hand) != 2 or len(board) not in (4, 5):
        raise ValueError('Expected distinct cards, two in hand and four or five on board')
    wins=ties=losses=0
    runouts = available if len(board) == 4 else [None]
    for river in runouts:
        final_board = board + ([] if river is None else [river])
        remaining = [c for c in available if c != river]
        hero = rank(hand + final_board)
        for opp in itertools.combinations(remaining,2):
            other=rank(list(opp)+final_board)
            if hero>other: wins+=1
            elif hero==other: ties+=1
            else: losses+=1
    payload={'hand':list(map(dto,hand)),'community':list(map(dto,board)),'opponentsInHand':1}
    req=urllib.request.Request('http://127.0.0.1:18080/api/play', data=json.dumps(payload).encode(),headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req, timeout=30) as response: result=json.load(response)
    exact=(wins+ties/2)/(wins+ties+losses); estimated=result['analysis']['equity']
    print(json.dumps({'cenario':name,'hand':hand,'board':board,'vitorias':wins,'empates':ties,'derrotas':losses,'referencia':exact,'estimativa':estimated,'erro_pp':abs(exact-estimated)*100,'amostras':result['analysis']['sampleCount']}), flush=True)

if __name__=='__main__':
    run('empate_mesa', '2C 3D', 'TH JH QH KH AH')
    run('vitoria_garantida', 'AH KH', 'QH JH TH 2C 3D')
    run('resultado_misto', 'QS QD', 'AS AC 2C 7H 9D')
    run('river_par', 'KH JD', 'KC 8S 4D 2H 9C')
    run('river_fraca', '7C 2D', 'AS KD 9H 4C 3S')
    run('river_flush', 'AH 5H', '2H 8H KH QS 3C')
    run('river_sequencia_mesa', '9C 8D', '5S 6H 7C KD 2S')
    run('turn_par', 'QS QD', 'AS AC 2C 7H')
    run('turn_draw', 'AH JH', '2H 8H KC 3D')
    if '--expanded' in sys.argv:
        rng = random.Random(20261109)
        def notation(c): return RANKS[c[0]-2] + c[1]
        for street, count, board_size in [('river', 50, 5), ('turn', 5, 4)]:
            for index in range(count):
                cards = rng.sample(DECK, 2 + board_size)
                run(f'{street}_aleatorio_{index+1:02d}',
                    ' '.join(map(notation, cards[:2])),
                    ' '.join(map(notation, cards[2:])))
