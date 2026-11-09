import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmedRequest, reviewFromDetection, reviewIssue } from '../src/features/poker/review.ts';

const card = (rank, suit, role) => ({ rank, suit, role, confidence: 0.9, box: null });
const hand = [card('ACE', 'SPADES', 'HAND'), card('KING', 'HEARTS', 'HAND')];
const board = [card('TWO', 'CLUBS', 'COMMUNITY'), card('SEVEN', 'DIAMONDS', 'COMMUNITY'),
  card('NINE', 'CLUBS', 'COMMUNITY')];
const detection = (detections, table_context = {}) => ({ detections, table_context });

test('fills hand and board from roles and infers flop without requiring manual setup', () => {
  const review = reviewFromDetection(detection([...hand, ...board]));
  assert.equal(review.street, 'FLOP');
  assert.equal(reviewIssue(review), null);
  const request = confirmedRequest(review);
  assert.equal(request.hand.length, 2);
  assert.equal(request.community.length, 3);
  assert.deepEqual(request.hand[0], { rank: 'ACE', suit: 'SPADES' });
  assert.equal('opponentsInHand' in request, false);
  assert.equal('potSize' in request, false);
  assert.equal('history' in request, false);
  assert.equal('heroPlayerId' in request, false);
});

test('never treats unassigned or opponent cards as the hero hand', () => {
  const unknown = hand.map((value) => ({ ...value, role: 'UNKNOWN' }));
  const review = reviewFromDetection(detection([...unknown, ...board]));
  assert.deepEqual(review.hand, [null, null]);
  assert.ok(reviewIssue(review));
  assert.throws(() => confirmedRequest(review));
});

test('does not select a hero when more than two cards have HAND role', () => {
  const review = reviewFromDetection(detection([...hand, card('QUEEN', 'CLUBS', 'HAND')]));
  assert.deepEqual(review.hand, [null, null]);
});

test('missing board detections require correction instead of a fabricated snapshot', () => {
  const review = reviewFromDetection(detection([...hand, ...board.slice(0, 2)], { street: 'FLOP' }));
  assert.equal(review.community.length, 3);
  assert.equal(review.community[2], null);
  assert.ok(reviewIssue(review));
});

test('a contradiction between stage and board blocks confirmation', () => {
  const review = reviewFromDetection(detection([...hand, ...board], { street: 'PREFLOP' }));
  assert.ok(reviewIssue(review));
});

test('duplicate detections cannot create duplicate cards in the request', () => {
  const review = reviewFromDetection(detection([hand[0], hand[0]], { street: 'PREFLOP' }));
  assert.equal(review.hand[1], null);
  assert.ok(reviewIssue(review));
  const valid = reviewFromDetection(detection(hand, { street: 'PREFLOP' }));
  valid.community = [hand[0], ...board.slice(1)];
  valid.street = 'FLOP';
  assert.match(reviewIssue(valid), /repetida/);
});

test('does not carry cards or money into the next photographed hand', () => {
  const first = reviewFromDetection(detection([...hand, ...board], { pot_size: 20, amount_to_call: 5 }));
  const second = reviewFromDetection(detection([]));
  assert.equal(first.community.length, 3);
  assert.deepEqual(second.hand, [null, null]);
  assert.deepEqual(second.community, []);
  assert.equal(second.street, null);
  assert.equal(second.potSize, '');
  first.history = [{ actor: 1, street: 'FLOP', action: 'BET', amount: '4' }];
  const fresh = reviewFromDetection(detection([]));
  assert.deepEqual(fresh.history, []);
});

test('parses comma decimals, preserves zero calls, and validates optional opponents', () => {
  const review = reviewFromDetection(detection(hand, { street: 'PREFLOP' }));
  review.potSize = '20,50';
  review.amountToCall = '0';
  review.opponents = '2';
  assert.equal(confirmedRequest(review).potSize, 20.5);
  assert.equal(confirmedRequest(review).amountToCall, 0);
  assert.equal(confirmedRequest(review).opponentsInHand, 2);
  review.opponents = '1.5';
  assert.ok(reviewIssue(review));
  review.opponents = '';
  review.amountToCall = '';
  assert.ok(reviewIssue(review));
  review.amountToCall = '-1';
  assert.ok(reviewIssue(review));
});

test('sends ordered history with a fixed hero id and omits amounts on check or fold', () => {
  const review = reviewFromDetection(detection(hand, { street: 'PREFLOP' }));
  review.history = [
    { actor: 1, street: 'PREFLOP', action: 'RAISE', amount: '6,5' },
    { actor: 'hero', street: 'PREFLOP', action: 'CALL', amount: '6.5' },
    { actor: 2, street: 'PREFLOP', action: 'FOLD', amount: '' },
  ];
  assert.equal(reviewIssue(review), null);
  const request = confirmedRequest(review);
  assert.equal(request.heroPlayerId, 'hero');
  assert.deepEqual(request.history, [
    { playerId: 'opponent-1', street: 'PREFLOP', action: 'RAISE', amount: 6.5 },
    { playerId: 'hero', street: 'PREFLOP', action: 'CALL', amount: 6.5 },
    { playerId: 'opponent-2', street: 'PREFLOP', action: 'FOLD' },
  ]);
});

test('rejects a future street, a backward street, a blind after preflop, and a valued check', () => {
  const review = reviewFromDetection(detection(hand, { street: 'PREFLOP' }));
  review.history = [{ actor: 1, street: 'FLOP', action: 'BET', amount: '4' }];
  assert.match(reviewIssue(review), /ainda não chegou/);
  review.street = 'FLOP';
  review.community = board;
  review.history = [
    { actor: 1, street: 'FLOP', action: 'BET', amount: '4' },
    { actor: 'hero', street: 'PREFLOP', action: 'CALL', amount: '2' },
  ];
  assert.match(reviewIssue(review), /ordem das rodadas/);
  review.history = [{ actor: 1, street: 'FLOP', action: 'BIG_BLIND', amount: '2' }];
  assert.match(reviewIssue(review), /pré-flop/);
  review.history = [{ actor: 'hero', street: 'FLOP', action: 'CHECK', amount: '1' }];
  assert.match(reviewIssue(review), /não levam valor/);
  review.history = [{ actor: 1, street: 'FLOP', action: 'BET', amount: '0' }];
  assert.match(reviewIssue(review), /valor positivo/);
});
