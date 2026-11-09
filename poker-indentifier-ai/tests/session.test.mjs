import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewFromDetection } from '../src/features/poker/review.ts';
import { advanceStreet, applyHeroAction, freshReading, mergeDetection, nextHand } from '../src/features/poker/session.ts';

const card = (rank, suit, role = 'COMMUNITY') => ({ rank, suit, role, confidence: 0.9, box: null });
const detection = (detections, table_context = {}) => ({ detections, table_context });

function flopReview() {
  const review = reviewFromDetection(detection([
    card('ACE', 'SPADES', 'HAND'), card('KING', 'HEARTS', 'HAND'),
    card('TWO', 'CLUBS'), card('SEVEN', 'DIAMONDS'), card('NINE', 'CLUBS'),
  ], { street: 'FLOP', pot_size: 20, amount_to_call: 5 }));
  review.opponents = '2';
  review.history = [{ actor: 1, street: 'PREFLOP', action: 'RAISE', amount: '6' }];
  return review;
}

test('a call adds the price to the pot and records the hero action', () => {
  const result = applyHeroAction(flopReview(), 'CALL');
  assert.equal(result.ok, true);
  assert.equal(result.handOver, false);
  assert.equal(result.review.potSize, '25');
  assert.equal(result.review.amountToCall, '0');
  assert.deepEqual(result.review.history.at(-1), {
    actor: 'hero', street: 'FLOP', action: 'CALL', amount: '5',
  });
  assert.equal(result.review.history[0].action, 'RAISE');
});

test('fold ends the hand and the next hand keeps only the opponents', () => {
  const folded = applyHeroAction(flopReview(), 'FOLD');
  assert.equal(folded.handOver, true);
  assert.equal(folded.review.history.at(-1).action, 'FOLD');
  const next = nextHand(folded.review);
  assert.equal(next.opponents, '2');
  assert.deepEqual(next.hand, [null, null]);
  assert.deepEqual(next.community, []);
  assert.deepEqual(next.history, []);
  assert.equal(next.potSize, '');
  assert.equal(next.amountToCall, '');
});

test('the next street keeps pot and history and opens one card slot', () => {
  const next = advanceStreet(flopReview());
  assert.equal(next.street, 'TURN');
  assert.equal(next.community.length, 4);
  assert.equal(next.community[3], null);
  assert.equal(next.potSize, '20');
  assert.equal(next.amountToCall, '0');
  assert.equal(next.history.length, 1);
  assert.equal(advanceStreet({ ...next, street: 'RIVER' }), null);
});

test('a later photo fills only missing cards and keeps pot and history', () => {
  const review = flopReview();
  const merged = mergeDetection(review, detection([
    card('QUEEN', 'HEARTS', 'HAND'),
    card('TWO', 'CLUBS'),
    card('JACK', 'SPADES'),
    card('FIVE', 'HEARTS', 'UNKNOWN'),
  ], { street: 'TURN', pot_size: 999, amount_to_call: 50 }));
  assert.equal(merged.hand[0].rank, 'ACE');
  assert.equal(merged.hand[0].suit, 'SPADES');
  assert.equal(merged.hand[1].rank, 'KING');
  assert.equal(merged.hand[1].suit, 'HEARTS');
  assert.equal(merged.street, 'TURN');
  assert.equal(merged.community.length, 4);
  assert.deepEqual(merged.community[3], { rank: 'JACK', suit: 'SPADES' });
  assert.equal(merged.potSize, '20');
  assert.equal(merged.amountToCall, '5');
  assert.equal(merged.history.length, 1);
  assert.equal(merged.opponents, '2');
});

test('a fresh reading of a new hand keeps the saved opponent count', () => {
  const next = freshReading(nextHand(flopReview()), detection([
    card('QUEEN', 'CLUBS', 'HAND'), card('JACK', 'DIAMONDS', 'HAND'),
  ], { street: 'PREFLOP' }));
  assert.equal(next.opponents, '2');
  assert.equal(next.street, 'PREFLOP');
  assert.equal(next.potSize, '');
});
