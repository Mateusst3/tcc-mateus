import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  CARD_DECK,
  CARD_RANK_LABEL,
  CARD_SUIT_SYMBOL,
  cardKey,
  type PokerCard,
} from '@/features/poker/cards';

type CardPickerModalProps = {
  visible: boolean;
  title: string;
  unavailableCards: Set<string>;
  onSelect: (card: PokerCard) => void;
  onClose: () => void;
  onClear?: () => void;
};

export function CardPickerModal({
  visible,
  title,
  unavailableCards,
  onSelect,
  onClose,
  onClear,
}: CardPickerModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>BARALHO</Text>
            <Text style={styles.title}>{title}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>Fechar</Text>
          </Pressable>
        </View>
        {onClear && (
          <Pressable accessibilityRole="button" onPress={onClear} style={styles.clearButton}>
            <Text style={styles.closeText}>Remover esta carta</Text>
          </Pressable>
        )}
        <ScrollView contentContainerStyle={styles.grid}>
          {CARD_DECK.map((card) => {
            const disabled = unavailableCards.has(cardKey(card));
            const red = card.suit === 'DIAMONDS' || card.suit === 'HEARTS';
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${CARD_RANK_LABEL[card.rank]} ${card.suit.toLowerCase()}`}
                disabled={disabled}
                key={cardKey(card)}
                onPress={() => onSelect(card)}
                style={({ pressed }) => [
                  styles.card,
                  disabled && styles.cardDisabled,
                  pressed && !disabled && styles.cardPressed,
                ]}>
                <Text style={[styles.cardRank, red && styles.redCard]}>
                  {CARD_RANK_LABEL[card.rank]}
                </Text>
                <Text style={[styles.cardSuit, red && styles.redCard]}>
                  {CARD_SUIT_SYMBOL[card.suit]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0B1512' },
  header: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: { color: '#87A795', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  title: { color: '#F4F4EC', fontSize: 22, fontWeight: '800', marginTop: 5 },
  closeButton: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, backgroundColor: '#1D3029' },
  closeText: { color: '#E5EEE8', fontSize: 13, fontWeight: '700' },
  clearButton: { minHeight: 44, marginHorizontal: 22, marginBottom: 16,
    justifyContent: 'center', alignItems: 'center', borderRadius: 10, backgroundColor: '#1D3029' },
  grid: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  card: {
    width: '22%',
    minHeight: 78,
    borderRadius: 12,
    backgroundColor: '#F3F0E7',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  cardDisabled: { opacity: 0.25 },
  cardPressed: { transform: [{ scale: 0.96 }] },
  cardRank: { color: '#19221E', fontSize: 22, fontWeight: '900' },
  cardSuit: { color: '#19221E', fontSize: 20, lineHeight: 22 },
  redCard: { color: '#C44942' },
});
