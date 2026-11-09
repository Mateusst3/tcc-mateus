export const CARD_RANKS = [
  'TWO',
  'THREE',
  'FOUR',
  'FIVE',
  'SIX',
  'SEVEN',
  'EIGHT',
  'NINE',
  'TEN',
  'JACK',
  'QUEEN',
  'KING',
  'ACE',
] as const;

export const CARD_SUITS = ['CLUBS', 'DIAMONDS', 'HEARTS', 'SPADES'] as const;

export type CardRank = (typeof CARD_RANKS)[number];
export type CardSuit = (typeof CARD_SUITS)[number];

export type PokerCard = {
  rank: CardRank;
  suit: CardSuit;
};

export const CARD_RANK_LABEL: Record<CardRank, string> = {
  TWO: '2',
  THREE: '3',
  FOUR: '4',
  FIVE: '5',
  SIX: '6',
  SEVEN: '7',
  EIGHT: '8',
  NINE: '9',
  TEN: '10',
  JACK: 'J',
  QUEEN: 'Q',
  KING: 'K',
  ACE: 'A',
};

export const CARD_SUIT_SYMBOL: Record<CardSuit, string> = {
  CLUBS: '♣',
  DIAMONDS: '♦',
  HEARTS: '♥',
  SPADES: '♠',
};

export const CARD_SUIT_LABEL: Record<CardSuit, string> = {
  CLUBS: 'Paus',
  DIAMONDS: 'Ouros',
  HEARTS: 'Copas',
  SPADES: 'Espadas',
};

export function cardKey(card: PokerCard): string {
  return `${card.rank}_${card.suit}`;
}

export function cardLabel(card: PokerCard): string {
  return `${CARD_RANK_LABEL[card.rank]}${CARD_SUIT_SYMBOL[card.suit]}`;
}

export const CARD_DECK: PokerCard[] = CARD_SUITS.flatMap((suit) =>
  CARD_RANKS.map((rank) => ({ rank, suit }))
);
