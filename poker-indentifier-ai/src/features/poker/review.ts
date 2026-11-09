import type { BettingStreet, DetectionResponse, PlayRequest, PokerAction } from './api';
import type { PokerCard } from './cards';

export type HistoryActor = 'hero' | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type HistoryDraft = {
  actor: HistoryActor;
  street: BettingStreet;
  action: PokerAction;
  amount: string;
};

export type TableReview = {
  hand: (PokerCard | null)[];
  community: (PokerCard | null)[];
  street: BettingStreet | null;
  potSize: string;
  amountToCall: string;
  opponents: string;
  history: HistoryDraft[];
};

export const BOARD_SIZES: Record<BettingStreet, number> = {
  PREFLOP: 0, FLOP: 3, TURN: 4, RIVER: 5,
};

export const keyOf = (card: PokerCard) => `${card.rank}_${card.suit}`;

const STREET_ORDER: Record<BettingStreet, number> = {
  PREFLOP: 0, FLOP: 1, TURN: 2, RIVER: 3,
};

export function historyMovesChips(action: PokerAction): boolean {
  return action !== 'FOLD' && action !== 'CHECK';
}

export function emptyReview(): TableReview {
  return { hand: [null, null], community: [], street: null,
    potSize: '', amountToCall: '', opponents: '', history: [] };
}

export function reviewFromDetection(result: DetectionResponse): TableReview {
  // Never guess the hero's cards from their position or from UNKNOWN detections.
  const seen = new Set<string>();
  const unique = result.detections.filter((card) => {
    const key = keyOf(card);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const hands = unique.filter((card) => card.role === 'HAND');
  const board = unique.filter((card) => card.role === 'COMMUNITY');
  const inferredStreet = board.length === 3 ? 'FLOP' : board.length === 4 ? 'TURN'
    : board.length === 5 ? 'RIVER' : null;
  const street = result.table_context?.street ?? inferredStreet;
  const size = Math.max(board.length, street ? BOARD_SIZES[street] : 0);
  return {
    ...emptyReview(), street,
    // More than two HAND detections means hero identity is ambiguous.
    hand: hands.length <= 2 ? [hands[0] ?? null, hands[1] ?? null] : [null, null],
    community: Array.from({ length: size }, (_, index) => board[index] ?? null),
    potSize: result.table_context?.pot_size?.toString() ?? '',
    amountToCall: result.table_context?.amount_to_call?.toString() ?? '',
  };
}

function amount(value: string): number {
  return Number(value.trim().replace(',', '.'));
}

export function reviewIssue(review: TableReview): string | null {
  if (review.hand.length !== 2 || review.hand.some((card) => card === null)) {
    return 'Precisamos identificar suas duas cartas. Toque em “Ajustar leitura”.';
  }
  if (!review.street) return 'Confirme a rodada em “Ajustar leitura”.';
  if (review.community.length !== BOARD_SIZES[review.street]
    || review.community.some((card) => card === null)) {
    return 'As cartas da mesa não correspondem à rodada. Confira a leitura.';
  }
  const cards = [...review.hand, ...review.community] as PokerCard[];
  if (new Set(cards.map(keyOf)).size !== cards.length) return 'Há uma carta repetida na leitura.';
  const pot = review.potSize.trim();
  const call = review.amountToCall.trim();
  if (Boolean(pot) !== Boolean(call)) {
    return 'Informe pote e valor para pagar juntos, ou deixe os dois vazios.';
  }
  if (pot && (![amount(pot), amount(call)].every((value) => Number.isFinite(value) && value >= 0))) {
    return 'Os valores da mesa precisam ser números maiores ou iguais a zero.';
  }
  const opponents = review.opponents.trim();
  if (opponents && (!/^\d+$/.test(opponents) || amount(opponents) < 1 || amount(opponents) > 9)) {
    return 'Informe de 1 a 9 adversários ativos, ou deixe o campo vazio.';
  }
  return historyIssue(review);
}

function historyIssue(review: TableReview): string | null {
  const current = STREET_ORDER[review.street as BettingStreet];
  let previous = -1;
  for (const event of review.history) {
    const order = STREET_ORDER[event.street];
    if (order < previous) return 'As ações do histórico precisam seguir a ordem das rodadas.';
    if (order > current) return 'O histórico tem uma ação de uma rodada que ainda não chegou.';
    if ((event.action === 'ANTE' || event.action === 'SMALL_BLIND' || event.action === 'BIG_BLIND')
      && event.street !== 'PREFLOP') {
      return 'Ante, small blind e big blind só podem ocorrer no pré-flop.';
    }
    const raw = event.amount.trim();
    if (!historyMovesChips(event.action)) {
      if (raw) return 'Passar e desistir não levam valor.';
    } else if (!Number.isFinite(amount(raw)) || amount(raw) <= 0) {
      return 'Informe um valor positivo para cada aposta, pagamento ou aumento do histórico.';
    }
    previous = order;
  }
  return null;
}

export function confirmedRequest(review: TableReview): PlayRequest {
  const issue = reviewIssue(review);
  if (issue) throw new Error(issue);
  const confirmedCards = (cards: (PokerCard | null)[]) =>
    (cards as PokerCard[]).map(({ rank, suit }) => ({ rank, suit }));
  return {
    hand: confirmedCards(review.hand), community: confirmedCards(review.community),
    ...(review.opponents.trim() ? { opponentsInHand: amount(review.opponents) } : {}),
    ...(review.potSize.trim()
      ? { potSize: amount(review.potSize), amountToCall: amount(review.amountToCall) } : {}),
    ...(review.history.length ? {
      heroPlayerId: 'hero',
      history: review.history.map((event) => ({
        playerId: event.actor === 'hero' ? 'hero' : `opponent-${event.actor}`,
        street: event.street,
        action: event.action,
        ...(historyMovesChips(event.action) ? { amount: amount(event.amount) } : {}),
      })),
    } : {}),
  };
}
