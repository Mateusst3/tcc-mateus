import type { BettingStreet, DetectionResponse, PokerAction } from './api';
import type { PokerCard } from './cards';
import { BOARD_SIZES, emptyReview, keyOf, reviewFromDetection, type TableReview } from './review';

const STREET_ORDER: Record<BettingStreet, number> = {
  PREFLOP: 0, FLOP: 1, TURN: 2, RIVER: 3,
};
const NEXT_STREET: Partial<Record<BettingStreet, BettingStreet>> = {
  PREFLOP: 'FLOP', FLOP: 'TURN', TURN: 'RIVER',
};

export type HeroActionResult = {
  ok: true;
  review: TableReview;
  handOver: boolean;
} | {
  ok: false;
  message: string;
};

export function handInProgress(review: TableReview): boolean {
  return review.history.length > 0
    || review.hand.some((card) => card !== null)
    || review.community.some((card) => card !== null)
    || review.potSize.trim() !== '';
}

export function nextHand(review: TableReview): TableReview {
  return { ...emptyReview(), opponents: review.opponents };
}

export function advanceStreet(review: TableReview): TableReview | null {
  if (!review.street) return null;
  const street = NEXT_STREET[review.street];
  if (!street) return null;
  return {
    ...review,
    street,
    community: Array.from({ length: BOARD_SIZES[street] }, (_, index) => review.community[index] ?? null),
    amountToCall: review.potSize.trim() ? '0' : '',
  };
}

export function applyHeroAction(
  review: TableReview, action: PokerAction, addedAmount?: string,
): HeroActionResult {
  if (!review.street) return { ok: false, message: 'Confirme a rodada antes de registrar a ação.' };
  if (action === 'FOLD' || action === 'CHECK') {
    return {
      ok: true,
      handOver: action === 'FOLD',
      review: {
        ...review,
        amountToCall: action === 'CHECK' && review.potSize.trim() ? '0' : review.amountToCall,
        history: [...review.history, { actor: 'hero', street: review.street, action, amount: '' }],
      },
    };
  }

  const source = action === 'CALL' || action === 'ALL_IN_CALL'
    ? (addedAmount ?? review.amountToCall) : (addedAmount ?? '');
  const chips = parseAmount(source);
  if (!source.trim() || !Number.isFinite(chips) || chips <= 0) {
    return { ok: false, message: action === 'CALL' || action === 'ALL_IN_CALL'
      ? 'Informe o valor para pagar antes de seguir a sugestão.'
      : 'Informe quanto foi acrescentado nesta ação.' };
  }
  const pot = parseAmount(review.potSize);
  if (!review.potSize.trim() || !Number.isFinite(pot) || pot < 0) {
    return { ok: false, message: 'Informe o pote antes de registrar esta ação.' };
  }
  return {
    ok: true,
    handOver: false,
    review: {
      ...review,
      potSize: formatChips(pot + chips),
      amountToCall: '0',
      history: [...review.history, {
        actor: 'hero', street: review.street, action, amount: formatChips(chips),
      }],
    },
  };
}

export function freshReading(previous: TableReview, result: DetectionResponse): TableReview {
  const next = reviewFromDetection(result);
  if (!next.opponents.trim() && previous.opponents.trim()) next.opponents = previous.opponents;
  return next;
}

export function mergeDetection(review: TableReview, result: DetectionResponse): TableReview {
  const used = new Set([...review.hand, ...review.community]
    .filter((card): card is PokerCard => card !== null).map(keyOf));
  const fresh = result.detections.filter((card) => {
    const key = keyOf(card);
    if (used.has(key)) return false;
    used.add(key);
    return true;
  });
  const hand: (PokerCard | null)[] = [review.hand[0] ?? null, review.hand[1] ?? null];
  for (const card of fresh.filter((card) => card.role === 'HAND')) {
    const index = hand.findIndex((slot) => slot === null);
    if (index === -1) break;
    hand[index] = { rank: card.rank, suit: card.suit };
  }

  const incoming = fresh.filter((card) => card.role === 'COMMUNITY')
    .map(({ rank, suit }) => ({ rank, suit }));
  const community = [...review.community];
  fillHoles(community, incoming);
  const street = laterStreet(review.street, result.table_context?.street ?? null, community, incoming);
  if (street && BOARD_SIZES[street] !== community.length) {
    const expanded = Array.from({ length: BOARD_SIZES[street] }, (_, index) => community[index] ?? null);
    fillHoles(expanded, incoming);
    return { ...review, hand, community: expanded, street };
  }
  return { ...review, hand, community, street: street ?? review.street };
}

function fillHoles(community: (PokerCard | null)[], incoming: PokerCard[]) {
  for (let index = 0; index < community.length && incoming.length; index += 1) {
    if (!community[index]) community[index] = incoming.shift() ?? null;
  }
}

function laterStreet(
  current: BettingStreet | null, detected: BettingStreet | null,
  community: (PokerCard | null)[], incoming: PokerCard[],
): BettingStreet | null {
  const known = community.filter((card) => card !== null).length + incoming.length;
  const inferred: BettingStreet | null = known === 3 ? 'FLOP' : known === 4 ? 'TURN' : known === 5 ? 'RIVER' : null;
  return [detected, inferred].find((street): street is BettingStreet => Boolean(
    street && (!current || STREET_ORDER[street] > STREET_ORDER[current]) && BOARD_SIZES[street] >= known,
  )) ?? null;
}

function parseAmount(value: string): number {
  return Number(value.trim().replace(',', '.'));
}

function formatChips(value: number): string {
  return String(Math.round((value + Number.EPSILON) * 100) / 100);
}
