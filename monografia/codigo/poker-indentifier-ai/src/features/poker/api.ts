import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import type { PokerCard } from '@/features/poker/cards';

export type BoundingBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CardDetection = PokerCard & {
  confidence: number;
  box: BoundingBox | null;
  role: 'UNKNOWN' | 'HAND' | 'COMMUNITY';
};

export type DetectionResponse = {
  detection_id: string;
  model_version: string;
  image: {
    width: number;
    height: number;
    format: string;
  };
  detections: CardDetection[];
  table_context?: {
    street: 'PREFLOP' | 'FLOP' | 'TURN' | 'RIVER' | null;
    street_confidence: number | null;
    pot_size: number | null;
    pot_size_confidence: number | null;
    amount_to_call: number | null;
    amount_to_call_confidence: number | null;
  };
};

export type AnalysisResult = {
  handCategory?: string | null;
  draws?: string[] | null;
  equity?: number | null;
  equityStatus?: string | null;
  potOdds?: number | null;
  potOddsStatus?: string | null;
  opponentsInHand?: number | null;
  sampleCount?: number | null;
  opponentRangeSummary?: {
    strength?: string | null;
    coverage?: string | null;
    modeledOpponents?: number | null;
    aggressiveActions?: number | null;
    calls?: number | null;
  } | null;
};

export type PlayResponse = {
  action: string;
  reason?: string | null;
  analysis?: AnalysisResult | null;
};

export type BettingStreet = 'PREFLOP' | 'FLOP' | 'TURN' | 'RIVER';
export type PokerAction =
  | 'ANTE' | 'SMALL_BLIND' | 'BIG_BLIND' | 'FOLD' | 'CHECK' | 'CALL'
  | 'BET' | 'RAISE' | 'ALL_IN_CALL' | 'ALL_IN_BET' | 'ALL_IN_RAISE';
export type ActionHistoryEvent = {
  playerId: string;
  street: BettingStreet;
  action: PokerAction;
  amount?: number;
};

export type PlayRequest = {
  hand: PokerCard[];
  community: PokerCard[];
  opponentsInHand?: number;
  potSize?: number;
  amountToCall?: number;
  heroPlayerId?: string;
  history?: ActionHistoryEvent[];
};

function apiUrl(baseUrl: string | undefined, path: string): string {
  const normalizedBase = baseUrl?.trim().replace(/\/+$/, '');
  if (!normalizedBase) {
    throw new Error('Configure o endereço da API no arquivo .env do app.');
  }
  return `${normalizedBase}${path}`;
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.text();
  let parsed: unknown;

  try {
    parsed = body ? JSON.parse(body) : {};
  } catch {
    parsed = {};
  }

  if (!response.ok) {
    const errorBody = parsed as { detail?: string; error?: string };
    throw new Error(
      errorBody.detail ?? errorBody.error ?? `Falha na API (HTTP ${response.status}).`
    );
  }

  return parsed as T;
}

export async function detectCards(imageUri: string, signal?: AbortSignal): Promise<DetectionResponse> {
  const url = apiUrl(process.env.EXPO_PUBLIC_VISION_API_URL, '/v1/card-detections');
  const formData = new FormData();
  if (Platform.OS === 'web') {
    const imageResponse = await fetch(imageUri, { signal });
    formData.append('image', await imageResponse.blob(), 'mesa.jpg');
  } else {
    // SDK 57's global fetch is expo/fetch: legacy { uri, name, type }
    // objects are rejected by its multipart encoder. File exposes the bytes
    // interface supported by that encoder (and by Expo Go).
    formData.append('image', new File(imageUri));
  }

  const response = await fetch(url, {
    method: 'POST',
    body: formData,
    headers: { Accept: 'application/json' },
    signal,
  });

  return readResponse<DetectionResponse>(response);
}

export async function requestRecommendation(
  request: PlayRequest, signal?: AbortSignal
): Promise<PlayResponse> {
  const url = apiUrl(process.env.EXPO_PUBLIC_POKER_API_URL, '/api/play');
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
    signal,
  });

  return readResponse<PlayResponse>(response);
}
