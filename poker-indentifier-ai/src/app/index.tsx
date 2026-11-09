import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CardPickerModal } from '@/components/poker/card-picker-modal';
import {
  detectCards, requestRecommendation,
  type BettingStreet, type DetectionResponse, type PlayResponse, type PokerAction,
} from '@/features/poker/api';
import { cardLabel, CARD_SUIT_LABEL, type PokerCard } from '@/features/poker/cards';
import {
  BOARD_SIZES, confirmedRequest, emptyReview, historyMovesChips, keyOf, reviewFromDetection, reviewIssue,
  type HistoryActor, type HistoryDraft, type TableReview,
} from '@/features/poker/review';
import {
  advanceStreet, applyHeroAction, freshReading, handInProgress, mergeDetection, nextHand,
} from '@/features/poker/session';

type Photo = { uri: string; width: number; height: number };
type Target = { group: 'hand' | 'community'; index: number };
type Busy = 'photo' | 'vision' | 'advice' | null;

const STREETS: Record<BettingStreet, string> = {
  PREFLOP: 'Pré-flop', FLOP: 'Flop', TURN: 'Turn', RIVER: 'River',
};
const ACTIONS: Record<string, string> = {
  RAISE: 'Aumentar', CALL: 'Pagar', FOLD: 'Desistir', CHECK: 'Passar',
};
const CATEGORIES: Record<string, string> = {
  HIGH_CARD: 'Carta alta', PAIR: 'Par', ONE_PAIR: 'Par', TWO_PAIR: 'Dois pares',
  THREE_OF_A_KIND: 'Trinca', STRAIGHT: 'Sequência', FLUSH: 'Flush', FULL_HOUSE: 'Full house',
  FOUR_OF_A_KIND: 'Quadra', STRAIGHT_FLUSH: 'Straight flush',
};
const HISTORY_ACTORS: { id: HistoryActor; label: string }[] = [
  { id: 'hero', label: 'Eu' },
  ...([1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map((id) => ({ id, label: `Adv. ${id}` })),
];
const HISTORY_ACTIONS: { id: PokerAction; label: string }[] = [
  { id: 'ANTE', label: 'Ante' },
  { id: 'SMALL_BLIND', label: 'Small blind' },
  { id: 'BIG_BLIND', label: 'Big blind' },
  { id: 'FOLD', label: 'Desistir' },
  { id: 'CHECK', label: 'Passar' },
  { id: 'CALL', label: 'Pagar' },
  { id: 'BET', label: 'Apostar' },
  { id: 'RAISE', label: 'Aumentar' },
  { id: 'ALL_IN_CALL', label: 'All-in call' },
  { id: 'ALL_IN_BET', label: 'All-in bet' },
  { id: 'ALL_IN_RAISE', label: 'All-in raise' },
];
const REASONS: Record<string, string> = {
  call_equity_above_pot_odds: 'A chance de vitória estimada supera a proporção do pote que você precisa pagar, com margem de segurança.',
  check_no_bet_to_call: 'Não há valor a pagar. Você pode continuar na mão passando a vez.',
  preflop_ace_king: 'Ás e rei formam uma mão inicial forte.',
  preflop_pair: 'Seu par na mão favorece uma abertura agressiva.',
  preflop_other: 'A estratégia sugere continuar com esta mão.',
  preflop_other_facing_aggression: 'A força da mão não justifica enfrentar a aposta adversária.',
  fold_equity_below_pot_odds: 'A chance de vitória estimada não compensa o valor para pagar.',
  no_edge: 'A análise não encontrou vantagem suficiente para continuar.',
};

function rangeLine(result: PlayResponse): string | null {
  const summary = result.analysis?.opponentRangeSummary;
  const modeled = summary?.modeledOpponents ?? 0;
  if (!summary || modeled <= 0) return null;
  const aggressions = summary.aggressiveActions ?? 0;
  const calls = summary.calls ?? 0;
  const aggressionLabel = aggressions === 1 ? '1 agressão' : `${aggressions} agressões`;
  const callLabel = calls === 1 ? '1 pagamento' : `${calls} pagamentos`;
  return `Histórico considerado: ${aggressionLabel} e ${callLabel} de adversário.`;
}

function HistoryEditor({ review, onChange }: {
  review: TableReview;
  onChange: (next: TableReview) => void;
}) {
  function replace(history: HistoryDraft[]) {
    onChange({ ...review, history });
  }

  return (
    <View>
      <Text style={s.fieldLabel}>Histórico da mão · opcional</Text>
      <Text style={s.helper}>Informe as ações na ordem em que aconteceram. Sem histórico, a sugestão usa só as cartas e os valores confirmados.</Text>
      {review.history.map((event, index) => (
        <View key={`history-${index}`} style={s.historyEvent}>
          <View style={s.historyHeading}>
            <Text style={s.fieldLabel}>Ação {index + 1}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remover ação ${index + 1}`}
              onPress={() => replace(review.history.filter((_, item) => item !== index))} style={s.textButton}>
              <Text style={s.link}>Remover</Text>
            </Pressable>
          </View>
          <View style={s.streetOptions}>
            {HISTORY_ACTORS.map((actor) => (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: event.actor === actor.id }}
                key={String(actor.id)} onPress={() => replace(review.history.map((item, itemIndex) => itemIndex === index ? { ...item, actor: actor.id } : item))}
                style={[s.streetOption, event.actor === actor.id && s.selectedOption]}>
                <Text style={s.optionText}>{actor.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.streetOptions}>
            {(Object.keys(STREETS) as BettingStreet[]).map((street) => (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: event.street === street }}
                key={street} onPress={() => replace(review.history.map((item, itemIndex) => itemIndex === index ? { ...item, street } : item))}
                style={[s.streetOption, event.street === street && s.selectedOption]}>
                <Text style={s.optionText}>{STREETS[street]}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.streetOptions}>
            {HISTORY_ACTIONS.map((action) => (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: event.action === action.id }}
                key={action.id} onPress={() => replace(review.history.map((item, itemIndex) => itemIndex === index ? {
                  ...item, action: action.id, amount: historyMovesChips(action.id) ? item.amount : '',
                } : item))}
                style={[s.streetOption, event.action === action.id && s.selectedOption]}>
                <Text style={s.optionText}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
          {historyMovesChips(event.action) && (
            <TextInput accessibilityLabel={`Valor da ação ${index + 1}`} keyboardType="decimal-pad"
              placeholder="Fichas acrescentadas" placeholderTextColor={colors.muted} value={event.amount}
              onChangeText={(amount) => replace(review.history.map((item, itemIndex) => itemIndex === index ? { ...item, amount } : item))}
              style={s.input} />
          )}
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={() => replace([...review.history, {
        actor: 1, street: review.street ?? 'PREFLOP', action: 'RAISE', amount: '',
      }])} style={s.textButton}>
        <Text style={s.link}>Adicionar ação</Text>
      </Pressable>
    </View>
  );
}

function explanation(result: PlayResponse): string {
  if (result.reason && REASONS[result.reason]) return REASONS[result.reason];
  if (result.reason?.includes('flush_draw')) return 'Sua mão ainda pode completar um flush.';
  if (result.reason?.endsWith('_flush')) return 'Você já tem um flush.';
  if (result.reason?.endsWith('_trips')) return 'Você já tem uma trinca.';
  if (result.reason?.includes('pair_with_board')) return 'Uma das suas cartas forma um par com a mesa.';
  return 'Recomendação baseada nas cartas e nos valores que você confirmou.';
}

function Card({ card, onPress, small = false, disabled = false }: {
  card: PokerCard | null; onPress: () => void; small?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled}
      accessibilityLabel={card ? `Corrigir ${cardLabel(card)}, ${CARD_SUIT_LABEL[card.suit]}` : 'Informar carta'}
      onPress={onPress} style={({ pressed }) => [s.card, small && s.smallCard,
        !card && s.emptyCard, pressed && s.pressed]}>
      <Text style={[s.cardText, small && s.smallCardText,
        card && ['HEARTS', 'DIAMONDS'].includes(card.suit) && s.red, !card && s.muted]}>
        {card ? cardLabel(card) : '+'}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [reading, setReading] = useState<DetectionResponse | null>(null);
  const [review, setReview] = useState<TableReview>(emptyReview);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [editing, setEditing] = useState(false);
  const [picker, setPicker] = useState<Target | null>(null);
  const [recommendation, setRecommendation] = useState<PlayResponse | null>(null);
  const [handOver, setHandOver] = useState(false);
  const [raiseAmount, setRaiseAmount] = useState('');
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherAction, setOtherAction] = useState<PokerAction>('CALL');
  const [otherAmount, setOtherAmount] = useState('');
  const photoMode = useRef<'auto' | 'replace'>('auto');
  const active = useRef(true);
  const locked = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const visionConfigured = Boolean(process.env.EXPO_PUBLIC_VISION_API_URL?.trim());
  const pokerConfigured = Boolean(process.env.EXPO_PUBLIC_POKER_API_URL?.trim());

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; controller.current?.abort(); };
  }, []);

  const issue = reviewIssue(review);
  const allCards = [...review.hand, ...review.community].filter((card): card is PokerCard => card !== null);
  const currentCard = picker ? review[picker.group][picker.index] : null;
  const unavailable = new Set(allCards.filter((card) => !currentCard || keyOf(card) !== keyOf(currentCard)).map(keyOf));
  const unassigned = reading?.detections.filter((card) => !allCards.some((selected) => keyOf(selected) === keyOf(card))) ?? [];

  function changeReview(next: TableReview) {
    setReview(next);
    setRecommendation(null);
    setHandOver(false);
    setError(null);
  }

  function commitHand(next: TableReview, over = false) {
    setReview(next);
    setRecommendation(null);
    setHandOver(over);
    setError(null);
    setOtherOpen(false);
    setRaiseAmount('');
    setOtherAmount('');
  }

  async function readPhoto(next: Photo, mode: 'auto' | 'replace' = photoMode.current) {
    const merging = mode === 'auto' && handInProgress(review);
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const timeout = setTimeout(() => abort.abort(), 60_000);
    setBusy('vision');
    setRecommendation(null);
    setError(null);
    try {
      const result = await detectCards(next.uri, abort.signal);
      if (!active.current) return;
      setReading(result);
      setReview(merging ? mergeDetection(review, result)
        : mode === 'replace' ? reviewFromDetection(result) : freshReading(review, result));
      setHandOver(false);
      setEditing(false);
    } catch (caught) {
      if (!active.current) return;
      setError(abort.signal.aborted
        ? 'A leitura demorou demais. Sua foto foi mantida; tente enviar novamente.'
        : caught instanceof TypeError
          ? 'Não foi possível conectar à leitura da mesa. Confira se o celular e o computador estão na mesma rede e se os serviços estão ligados.'
          : caught instanceof Error ? caught.message : 'Não foi possível ler esta foto.');
    } finally {
      clearTimeout(timeout);
      if (active.current) setBusy(null);
    }
  }

  async function choosePhoto(source: 'camera' | 'library', mode: 'auto' | 'replace' = 'auto') {
    if (locked.current) return;
    locked.current = true;
    setBusy('photo');
    setError(null);
    setPermissionBlocked(false);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!active.current) return;
        if (!permission.granted) {
          setPermissionBlocked(!permission.canAskAgain);
          setError('Permita o acesso à câmera para tirar uma foto, ou escolha uma imagem da galeria.');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'], allowsEditing: false, quality: 0.9,
        cameraType: ImagePicker.CameraType.back,
      };
      const picked = source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (!active.current || picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      // Camera/library assets may be HEIC/AVIF. Always upload actual JPEG bytes,
      // normalize orientation and limit size before the multipart request.
      const context = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > 1280) {
        context.resize(asset.width >= asset.height ? { width: 1280 } : { height: 1280 });
      }
      const rendered = await context.renderAsync();
      const next = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.88 });
      if (!active.current) return;
      setPhoto(next);
      photoMode.current = mode;
      await readPhoto(next, mode);
    } catch (caught) {
      if (active.current) setError(source === 'camera'
        ? 'Não foi possível abrir a câmera ou preparar a foto. Tente novamente ou envie pela galeria.'
        : caught instanceof Error ? caught.message : 'Não foi possível abrir esta imagem.');
    } finally {
      locked.current = false;
      if (active.current) setBusy(null);
    }
  }

  async function confirmAndAdvise() {
    if (locked.current || issue) return;
    locked.current = true;
    const abort = new AbortController();
    controller.current = abort;
    const timeout = setTimeout(() => abort.abort(), 15_000);
    setBusy('advice');
    setError(null);
    setRecommendation(null);
    setEditing(false);
    try {
      const result = await requestRecommendation(confirmedRequest(review), abort.signal);
      if (!active.current) return;
      if (result.action?.toUpperCase() === 'ERROR') {
        setError('A análise não aceitou os dados desta mão. Confira as cartas e os valores antes de tentar novamente.');
      } else {
        setRecommendation(result);
      }
    } catch (caught) {
      if (active.current) setError(abort.signal.aborted
        ? 'A recomendação demorou demais. Tente novamente.'
        : caught instanceof TypeError ? 'Não foi possível conectar à análise. Confira se os serviços estão ligados.'
          : caught instanceof Error ? caught.message : 'Não foi possível obter a recomendação.');
    } finally {
      clearTimeout(timeout);
      locked.current = false;
      if (active.current) setBusy(null);
    }
  }

  function followSuggestion() {
    const suggested = action === 'CHECK' || action === 'CALL' || action === 'FOLD' || action === 'RAISE'
      ? action : null;
    if (!suggested) return;
    const result = applyHeroAction(review, suggested, suggested === 'RAISE' ? raiseAmount : undefined);
    if (!result.ok) { setError(result.message); return; }
    commitHand(result.review, result.handOver);
  }

  function registerOtherAction() {
    const result = applyHeroAction(review, otherAction, historyMovesChips(otherAction) ? otherAmount : undefined);
    if (!result.ok) { setError(result.message); return; }
    commitHand(result.review, result.handOver);
  }

  function goToNextStreet() {
    const next = advanceStreet(review);
    if (!next) return;
    commitHand(next);
    setEditing(true);
  }

  function beginNextHand() {
    setReview(nextHand(review));
    setRecommendation(null);
    setHandOver(false);
    setReading(null);
    setPhoto(null);
    setEditing(true);
    setError(null);
    setOtherOpen(false);
    setRaiseAmount('');
    setOtherAmount('');
  }

  function setStreet(street: BettingStreet) {
    changeReview({ ...review, street,
      community: Array.from({ length: BOARD_SIZES[street] }, (_, i) => review.community[i] ?? null) });
  }

  function assignCard(card: PokerCard, group: Target['group']) {
    const index = review[group].findIndex((slot) => slot === null);
    if (index === -1) {
      setError(group === 'hand' ? 'Toque em uma carta da sua mão para substituí-la.' : 'Confirme a rodada e toque em uma carta da mesa para substituí-la.');
      return;
    }
    changeReview({ ...review, [group]: review[group].map((slot, i) => i === index ? card : slot) });
  }

  const action = recommendation?.action?.toUpperCase();
  const continuing = handInProgress(review);
  const showReview = Boolean(reading || editing || continuing || handOver);
  const hasMissingHand = review.hand.some((card) => card === null);
  const suggested = action === 'CHECK' || action === 'CALL' || action === 'FOLD' || action === 'RAISE'
    ? action : null;

  return (
    <SafeAreaView style={s.page} edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
        <View style={s.header}>
          <Text style={s.brand}>poker<Text style={s.brandAccent}>/</Text>assist</Text>
          <Text style={s.headerSuit}>♠</Text>
        </View>

        <Text style={s.eyebrow}>UMA FOTO. UMA NOVA PERSPECTIVA.</Text>
        <Text accessibilityRole="header" style={s.title}>{photo ? 'Vamos ler\na sua mesa.' : 'Sua próxima\njogada começa aqui.'}</Text>
        <Text style={s.intro}>Fotografe suas cartas e a mesa. Confira a leitura e receba uma sugestão de jogada.</Text>

        <View style={s.steps}>
          {['Fotografar', 'Conferir', 'Decidir'].map((label, i) => (
            <View key={label} style={s.step}>
              <Text style={[s.stepNumber, (i === 0 || (i === 1 && reading) || (i === 2 && recommendation)) && s.stepActive]}>{`0${i + 1}`}</Text>
              <Text style={s.stepLabel}>{label}</Text>
            </View>
          ))}
        </View>

        <View style={s.photoFrame}>
          {photo ? (
            <Image source={{ uri: photo.uri }} style={s.photo} contentFit="contain" accessibilityLabel="Foto enviada para leitura da mesa" />
          ) : (
            <View style={s.emptyPhoto}>
              <View style={s.cardIllustration}>
                <View style={[s.illustrationCard, s.tiltedCard]}><Text style={s.illustrationText}>A♠</Text></View>
                <View style={s.illustrationCard}><Text style={[s.illustrationText, s.red]}>K♥</Text></View>
              </View>
              <Text style={s.photoTitle}>A mesa inteira, sem complicar.</Text>
              <Text style={s.photoHint}>Inclua suas duas cartas e as cartas abertas.{ '\n' }Não precisa marcar nenhuma região.</Text>
            </View>
          )}
          {photo && !busy && <View style={s.photoTag}><Text style={s.photoTagText}>SUA FOTO</Text></View>}
          {busy === 'vision' && (
            <View style={s.readingOverlay} accessibilityLiveRegion="polite">
              <ActivityIndicator size="large" color={colors.gold} />
              <Text style={s.readingTitle}>Lendo sua mesa…</Text>
              <Text style={s.readingHint}>Identificando cartas e contexto.{ '\n' }Isso pode levar alguns segundos.</Text>
            </View>
          )}
        </View>

        <View style={s.photoActions}>
          <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={() => choosePhoto('camera')}
            style={({ pressed }) => [s.primary, s.flex, busy && s.disabled, pressed && s.pressed]}>
            {busy === 'photo' ? <ActivityIndicator color={colors.ink} /> : <Text style={s.primaryText}>{continuing ? 'Completar com foto' : photo ? 'Tirar outra foto' : 'Tirar foto'} <Text>↗</Text></Text>}
          </Pressable>
          <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={() => choosePhoto('library')}
            style={({ pressed }) => [s.secondary, busy && s.disabled, pressed && s.pressed]}>
            <Text style={s.secondaryText}>Galeria</Text>
          </Pressable>
        </View>
        {continuing && (
          <View style={s.retryActions}>
            <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={() => choosePhoto('camera', 'replace')} style={s.textButton}><Text style={s.link}>Substituir a mesa pela foto</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={() => choosePhoto('library', 'replace')} style={s.textButton}><Text style={s.link}>Substituir pela galeria</Text></Pressable>
          </View>
        )}

        {(!visionConfigured || !pokerConfigured) && (
          <Text style={s.notice}>Os endereços dos serviços ainda não estão configurados. Confira o .env do app antes de enviar uma foto.</Text>
        )}
        {error && (
          <View style={s.errorBox} accessibilityLiveRegion="assertive">
            <Text style={s.errorText}>{error}</Text>
            {permissionBlocked && Platform.OS !== 'web' && <Pressable accessibilityRole="button" onPress={() => Linking.openSettings()} style={s.textButton}><Text style={s.link}>Abrir ajustes de permissão</Text></Pressable>}
            {photo && !reading && !busy && (
              <View style={s.retryActions}>
                <Pressable accessibilityRole="button" onPress={async () => {
                  if (locked.current) return;
                  locked.current = true;
                  try { await readPhoto(photo, photoMode.current); } finally { locked.current = false; }
                }} style={s.textButton}><Text style={s.link}>Reenviar foto</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={() => { setEditing(true); setError(null); }} style={s.textButton}><Text style={s.link}>Preencher manualmente</Text></Pressable>
              </View>
            )}
          </View>
        )}

        {showReview && busy !== 'vision' && (
          <View style={s.review}>
            <View style={s.sectionHeader}>
              <View><Text style={s.eyebrow}>02 / CONFERIR</Text><Text accessibilityRole="header" style={s.sectionTitle}>É esta a sua mão?</Text></View>
              <Text style={s.streetTag}>{review.street ? STREETS[review.street] : 'A confirmar'}</Text>
            </View>
            <Text style={s.helper}>Confira as cartas antes de continuar. Toque em uma delas para corrigir.</Text>
            <View style={s.handRow}>
              <Text style={s.groupLabel}>SUA MÃO</Text>
              <View style={s.cards}>{review.hand.map((card, i) => <Card key={i} card={card} disabled={Boolean(busy)} onPress={() => setPicker({ group: 'hand', index: i })} />)}</View>
            </View>
            <View style={s.boardRow}>
              <Text style={s.groupLabel}>NA MESA</Text>
              {review.community.length ? <View style={s.cards}>{review.community.map((card, i) => <Card key={i} card={card} small disabled={Boolean(busy)} onPress={() => setPicker({ group: 'community', index: i })} />)}</View>
                : <Text style={s.helper}>{review.street === 'PREFLOP' ? 'Ainda sem cartas abertas' : 'Não identificada'}</Text>}
            </View>
            <View style={s.values}>
              <View><Text style={s.valueLabel}>POTE</Text><Text style={s.value}>{review.potSize || 'Não visível'}</Text></View>
              <View><Text style={s.valueLabel}>PARA PAGAR</Text><Text style={s.value}>{review.amountToCall || 'Não visível'}</Text></View>
            </View>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: editing }} disabled={Boolean(busy)}
              onPress={() => setEditing(!editing)} style={s.editToggle}><Text style={s.link}>{editing ? 'Fechar ajustes' : hasMissingHand ? 'Indicar suas cartas / ajustar leitura' : 'Ajustar leitura'}</Text><Text style={s.link}>{editing ? '−' : '+'}</Text></Pressable>

            {editing && (
              <View style={s.editor}>
                <Text style={s.fieldLabel}>Rodada</Text>
                <View style={s.streetOptions}>{(Object.keys(STREETS) as BettingStreet[]).map((street) => (
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: review.street === street }} key={street} onPress={() => setStreet(street)} style={[s.streetOption, review.street === street && s.selectedOption]}><Text style={s.optionText}>{STREETS[street]}</Text></Pressable>
                ))}</View>
                {unassigned.length > 0 && <>
                  <Text style={s.fieldLabel}>Outras cartas encontradas</Text>
                  <Text style={s.helper}>Indique apenas as suas cartas ou as da mesa. Não selecione cartas de outros jogadores.</Text>
                  {unassigned.map((card, i) => <View key={`${keyOf(card)}-${i}`} style={s.unassignedRow}>
                    <Text style={[s.detectedCard, ['HEARTS', 'DIAMONDS'].includes(card.suit) && s.red]}>{cardLabel(card)}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Usar ${cardLabel(card)} na minha mão`} onPress={() => assignCard(card, 'hand')} style={s.assignButton}><Text style={s.link}>Minha mão</Text></Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Usar ${cardLabel(card)} na mesa`} onPress={() => assignCard(card, 'community')} style={s.assignButton}><Text style={s.link}>Mesa</Text></Pressable>
                  </View>)}
                </>}
                <View style={s.inputs}>
                  {([{ key: 'potSize', label: 'Pote' }, { key: 'amountToCall', label: 'Para pagar' }] as const).map(({ key, label }) => <View key={key} style={s.flex}>
                    <Text style={s.fieldLabel}>{label}</Text><TextInput accessibilityLabel={label} keyboardType="decimal-pad" placeholder="Não informado" placeholderTextColor={colors.muted} value={review[key]} onChangeText={(value) => changeReview({ ...review, [key]: value })} style={s.input} />
                  </View>)}
                </View>
                <Text style={s.fieldLabel}>Adversários ativos · opcional</Text>
                <TextInput accessibilityLabel="Número de adversários ativos, opcional" keyboardType="number-pad" placeholder="De 1 a 9, sem contar você" placeholderTextColor={colors.muted} value={review.opponents} onChangeText={(value) => changeReview({ ...review, opponents: value })} style={s.input} />
                <Text style={s.helper}>Informe para calcular sua chance de vitória. Valores não visíveis podem ficar em branco.</Text>
                <HistoryEditor review={review} onChange={changeReview} />
              </View>
            )}
            {issue && !recommendation && !handOver && <Text style={s.validation}>{issue}</Text>}
            {!recommendation && !handOver && <Pressable accessibilityRole="button" accessibilityState={{ disabled: Boolean(issue || busy || !pokerConfigured) }} disabled={Boolean(issue || busy || !pokerConfigured)} onPress={confirmAndAdvise}
              style={({ pressed }) => [s.primary, (issue || busy || !pokerConfigured) && s.disabled, pressed && s.pressed]}>
              {busy === 'advice' ? <><ActivityIndicator color={colors.ink} /><Text style={s.primaryText}>Analisando a jogada…</Text></> : <Text style={s.primaryText}>{review.history.length ? 'Ver sugestão desta street →' : 'Confirmar e ver recomendação →'}</Text>}
            </Pressable>}
          </View>
        )}

        {recommendation && (
          <View style={s.result} accessibilityLiveRegion="polite">
            <Text style={s.eyebrow}>03 / SUA PRÓXIMA JOGADA</Text>
            <Text accessibilityRole="header" style={s.action}>{ACTIONS[action ?? ''] ?? 'Recomendação'}</Text>
            <Text style={s.reason}>{explanation(recommendation)}</Text>
            {rangeLine(recommendation) && <Text style={s.reason}>{rangeLine(recommendation)}</Text>}
            <View style={s.resultMetrics}>
              {recommendation.analysis?.handCategory && <View><Text style={s.valueLabel}>SUA COMBINAÇÃO</Text><Text style={s.metric}>{CATEGORIES[recommendation.analysis.handCategory.toUpperCase()] ?? 'Mão analisada'}</Text></View>}
              {typeof recommendation.analysis?.equity === 'number' && <View><Text style={s.valueLabel}>CHANCE ESTIMADA</Text><Text style={s.metric}>{Math.round(recommendation.analysis.equity * 100)}%</Text></View>}
            </View>
            <Text style={s.disclaimer}>Uma sugestão para apoiar sua decisão. Nenhuma jogada é garantida.</Text>
            {suggested === 'RAISE' && <TextInput accessibilityLabel="Quanto você acrescentou" keyboardType="decimal-pad" placeholder="Quanto você acrescentou" placeholderTextColor={colors.muted} value={raiseAmount} onChangeText={setRaiseAmount} style={[s.input, s.sequenceInput]} />}
            {suggested && <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={followSuggestion} style={({ pressed }) => [s.primary, s.sequenceButton, pressed && s.pressed]}><Text style={s.primaryText}>Seguir sugestão</Text></Pressable>}
            <Pressable accessibilityRole="button" onPress={() => setOtherOpen(!otherOpen)} style={s.textButton}><Text style={s.link}>{otherOpen ? 'Fechar outra ação' : 'Fiz outra ação'}</Text></Pressable>
          </View>
        )}
        {otherOpen && !handOver && (
          <View style={s.editor}>
            <Text style={s.fieldLabel}>Sua ação nesta street</Text>
            <View style={s.streetOptions}>{HISTORY_ACTIONS.map((item) => (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: otherAction === item.id }} key={item.id} onPress={() => { setOtherAction(item.id); if (!historyMovesChips(item.id)) setOtherAmount(''); }} style={[s.streetOption, otherAction === item.id && s.selectedOption]}><Text style={s.optionText}>{item.label}</Text></Pressable>
            ))}</View>
            {historyMovesChips(otherAction) && <TextInput accessibilityLabel="Valor da sua ação" keyboardType="decimal-pad" placeholder="Fichas acrescentadas" placeholderTextColor={colors.muted} value={otherAmount} onChangeText={setOtherAmount} style={[s.input, s.sequenceInput]} />}
            <Pressable accessibilityRole="button" onPress={registerOtherAction} style={({ pressed }) => [s.primary, s.sequenceButton, pressed && s.pressed]}><Text style={s.primaryText}>Registrar ação</Text></Pressable>
          </View>
        )}
        {(continuing || handOver) && (
          <View style={s.sequence}>
            {handOver && <Text style={s.sectionTitle}>Mão encerrada.</Text>}
            {!handOver && review.street && review.street !== 'RIVER' && <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={goToNextStreet} style={({ pressed }) => [s.secondary, pressed && s.pressed]}><Text style={s.secondaryText}>Próxima street</Text></Pressable>}
            {(handOver || review.street === 'RIVER') ? <Pressable accessibilityRole="button" onPress={beginNextHand} style={({ pressed }) => [s.primary, pressed && s.pressed]}><Text style={s.primaryText}>Nova mão</Text></Pressable>
              : <Pressable accessibilityRole="button" onPress={beginNextHand} style={s.textButton}><Text style={s.link}>Nova mão</Text></Pressable>}
          </View>
        )}
        <Text style={s.footer}>SUA LEITURA DA MESA, COM MAIS CONTEXTO. <Text style={s.brandAccent}>♠</Text></Text>
      </ScrollView>
      <CardPickerModal visible={picker !== null} title={picker?.group === 'hand' ? 'Sua carta' : 'Carta da mesa'} unavailableCards={unavailable}
        onClear={currentCard ? () => {
          if (!picker) return;
          changeReview({ ...review, [picker.group]: review[picker.group].map((slot, i) => i === picker.index ? null : slot) });
          setPicker(null);
        } : undefined}
        onClose={() => setPicker(null)} onSelect={(card) => {
          if (!picker) return;
          changeReview({ ...review, [picker.group]: review[picker.group].map((slot, i) => i === picker.index ? card : slot) });
          setPicker(null);
        }} />
    </SafeAreaView>
  );
}

const colors = { bg: '#0B1512', panel: '#13231C', border: '#2B3D33', cream: '#F1EFE4',
  gold: '#E2C477', muted: '#A3B4A7', ink: '#14241B' };
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 22, paddingTop: 16, paddingBottom: 44 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 32 },
  brand: { color: colors.cream, fontSize: 23, fontWeight: '800', letterSpacing: -1 },
  brandAccent: { color: colors.gold }, headerSuit: { color: colors.gold, fontSize: 30 },
  eyebrow: { color: colors.gold, fontSize: 10, fontWeight: '800', letterSpacing: 1.8 },
  title: { color: colors.cream, fontSize: 39, lineHeight: 44, fontWeight: '700', letterSpacing: -1.5, marginTop: 12 },
  intro: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 16, maxWidth: 400 },
  steps: { flexDirection: 'row', gap: 24, paddingVertical: 26 },
  step: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  stepNumber: { color: colors.muted, fontSize: 11, fontWeight: '700' }, stepActive: { color: colors.gold },
  stepLabel: { color: colors.cream, fontSize: 12 },
  photoFrame: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border, borderRadius: 20, overflow: 'hidden', aspectRatio: 1.22 },
  photo: { width: '100%', height: '100%' },
  emptyPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18 },
  cardIllustration: { flexDirection: 'row', gap: 2, marginBottom: 22, paddingTop: 8 },
  illustrationCard: { width: 56, height: 78, borderRadius: 7, backgroundColor: colors.cream, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '12deg' }] },
  tiltedCard: { transform: [{ rotate: '-12deg' }], marginRight: -8, marginTop: -5 },
  illustrationText: { color: colors.ink, fontSize: 22, fontWeight: '800' },
  photoTitle: { color: colors.cream, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  photoHint: { color: colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 8 },
  photoTag: { position: 'absolute', top: 14, left: 14, backgroundColor: '#0B1512DD', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7 },
  photoTagText: { color: colors.cream, fontSize: 9, fontWeight: '800', letterSpacing: 1.5 },
  readingOverlay: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#0B1512DC', justifyContent: 'center', alignItems: 'center', padding: 22 },
  readingTitle: { color: colors.cream, fontSize: 22, fontWeight: '600', marginTop: 18 },
  readingHint: { color: colors.muted, fontSize: 14, lineHeight: 22, textAlign: 'center', marginTop: 10 },
  photoActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  primary: { minHeight: 54, backgroundColor: colors.gold, borderRadius: 12, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 14 },
  primaryText: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  secondary: { minHeight: 54, paddingHorizontal: 22, borderWidth: 1, borderColor: colors.border, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.cream, fontSize: 14, fontWeight: '600' },
  flex: { flex: 1 }, disabled: { opacity: 0.45 }, pressed: { opacity: 0.72 },
  notice: { color: colors.gold, fontSize: 13, lineHeight: 20, marginTop: 16 },
  errorBox: { borderLeftWidth: 3, borderColor: '#E6947C', backgroundColor: '#2C211B', padding: 15, borderRadius: 8, marginTop: 18 },
  errorText: { color: '#F4C5B7', fontSize: 14, lineHeight: 22 },
  retryActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 }, textButton: { paddingVertical: 14 },
  link: { color: colors.gold, fontSize: 13, fontWeight: '600' },
  review: { marginTop: 32, paddingTop: 26, borderTopWidth: 1, borderColor: colors.border },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { color: colors.cream, fontSize: 25, fontWeight: '600', letterSpacing: -0.7, marginTop: 8 },
  streetTag: { color: colors.gold, borderWidth: 1, borderColor: colors.border, borderRadius: 7, fontSize: 12, paddingHorizontal: 10, paddingVertical: 7 },
  helper: { color: colors.muted, fontSize: 13, lineHeight: 21, marginTop: 8 },
  groupLabel: { color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 },
  handRow: { marginTop: 24 }, boardRow: { marginTop: 24 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  card: { width: 68, height: 85, borderRadius: 9, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  smallCard: { width: 48, height: 65 }, emptyCard: { backgroundColor: colors.panel, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted },
  cardText: { color: colors.ink, fontSize: 28, fontWeight: '800' }, smallCardText: { fontSize: 21 },
  red: { color: '#BB403A' }, muted: { color: colors.muted },
  values: { flexDirection: 'row', gap: 40, paddingVertical: 24, marginTop: 10 },
  valueLabel: { color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  value: { color: colors.cream, fontSize: 16, fontWeight: '500', marginTop: 8 },
  editToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18, minHeight: 48, borderTopWidth: 1, borderColor: colors.border },
  editor: { backgroundColor: colors.panel, borderRadius: 12, padding: 16, marginBottom: 20 },
  fieldLabel: { color: colors.cream, fontSize: 13, fontWeight: '600', marginTop: 14, marginBottom: 10 },
  streetOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  streetOption: { minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, justifyContent: 'center' },
  selectedOption: { borderColor: colors.gold, backgroundColor: '#2A3525' }, optionText: { color: colors.cream, fontSize: 12 },
  inputs: { flexDirection: 'row', gap: 12 },
  input: { color: colors.cream, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: 8, minHeight: 48, fontSize: 13, paddingHorizontal: 12 },
  historyEvent: { marginTop: 8, paddingTop: 4, borderTopWidth: 1, borderColor: colors.border },
  historyHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  unassignedRow: { flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderColor: colors.border, paddingVertical: 4 },
  detectedCard: { color: colors.cream, fontSize: 21, fontWeight: '700', minWidth: 42 },
  assignButton: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 4 },
  validation: { color: colors.gold, fontSize: 13, lineHeight: 21, marginBottom: 16 },
  sequence: { gap: 10, marginTop: 18 },
  sequenceButton: { marginTop: 14 },
  sequenceInput: { marginTop: 14 },
  result: { marginTop: 28, padding: 24, backgroundColor: '#1D3021', borderRadius: 16, borderWidth: 1, borderColor: '#526143' },
  action: { color: colors.gold, fontSize: 46, fontWeight: '700', letterSpacing: -2, marginTop: 14 },
  reason: { color: colors.cream, fontSize: 16, lineHeight: 25, marginTop: 10 },
  resultMetrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 28, marginTop: 26 },
  metric: { color: colors.cream, fontSize: 20, fontWeight: '600', marginTop: 8 },
  disclaimer: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 24 },
  footer: { color: colors.muted, textAlign: 'center', fontSize: 9, letterSpacing: 1.5, lineHeight: 18, marginTop: 36 },
});
