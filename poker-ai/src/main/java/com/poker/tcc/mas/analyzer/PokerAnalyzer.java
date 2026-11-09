package com.poker.tcc.mas.analyzer;

import java.util.*;

/** Deterministic Hold'em analysis with action-weighted opponent ranges. */
public final class PokerAnalyzer {
    public static final int SAMPLE_COUNT = 5_000;

    public record Card(int rank, int suit) { // ranks 2..14, suits clubs/diamonds/hearts/spades = 0..3
        int id() { return suit * 13 + rank - 2; }
    }
    public record Event(String player, String street, String action, Double amount) { }
    public record Result(String category, List<String> draws, Double equity, String equityStatus,
                         Double potOdds, String potOddsStatus, Integer opponents, Integer samples,
                         RangeSummary opponentRangeSummary) { }
    public record RangeSummary(String strength, String coverage, int modeledOpponents,
                               int aggressiveActions, int calls) { }

    private PokerAnalyzer() { }

    public static Result analyze(List<Card> hole, List<Card> board, String hero, List<Event> history,
                                 Integer opponents, String snapshotSeed, Double potSize, Double amountToCall) {
        HandRank rank = evaluate(concat(hole, board));
        List<String> draws = findDraws(hole, board, rank);
        RangeModel rangeModel = buildRangeModel(hole, board, hero, history, opponents);
        Double equity = null;
        String equityStatus = "OPPONENT_COUNT_MISSING";
        Integer samples = 0;
        if (opponents != null) {
            equity = estimateEquity(hole, board, opponents, stableSeed(snapshotSeed), rangeModel);
            equityStatus = "AVAILABLE";
            samples = SAMPLE_COUNT;
        }
        PotOdds odds = potSize != null && amountToCall != null
                ? new PotOdds(potSize + amountToCall == 0 ? 0d : amountToCall / (potSize + amountToCall), "AVAILABLE")
                : calculatePotOdds(hero, history, board.size());
        return new Result(rank.category, draws, equity, equityStatus, odds.value, odds.status,
                opponents, samples, rangeModel.summary);
    }

    private record PotOdds(Double value, String status) { }

    private static PotOdds calculatePotOdds(String hero, List<Event> events, int boardSize) {
        if (events == null || events.isEmpty() || hero == null || hero.isBlank())
            return new PotOdds(null, "HISTORY_MISSING");
        if (events.stream().anyMatch(e -> e.action.startsWith("all_in_")))
            return new PotOdds(null, "SIDE_POT_UNSUPPORTED");
        double pot = 0;
        Map<String, Double> streetTotals = new HashMap<>();
        String currentStreet = switch (boardSize) {
            case 0 -> "preflop"; case 3 -> "flop"; case 4 -> "turn"; case 5 -> "river"; default -> "";
        };
        for (Event event : events) {
            if (event.amount != null) {
                pot += event.amount;
                if (event.street.equals(currentStreet) && !event.action.equals("ante"))
                    streetTotals.merge(event.player, event.amount, Double::sum);
            }
        }
        double max = streetTotals.values().stream().mapToDouble(Double::doubleValue).max().orElse(0);
        double heroTotal = streetTotals.getOrDefault(hero, 0d);
        double toCall = Math.max(0, max - heroTotal);
        double denominator = pot + toCall;
        return new PotOdds(denominator == 0 ? 0d : toCall / denominator, "AVAILABLE");
    }

    private record Combo(Card first, Card second, long key) { }
    private static final class WeightedCombo {
        private final Combo combo;
        private double strengthPercentile;
        private boolean draw;
        private double weight = 1;
        private double cumulative;
        private WeightedCombo(Combo combo, double strengthPercentile, boolean draw) {
            this.combo = combo;
            this.strengthPercentile = strengthPercentile;
            this.draw = draw;
        }
    }
    private static final class OpponentRange {
        private final String player;
        private final List<WeightedCombo> combos;
        private double totalWeight;
        private boolean informative;
        private int aggressiveActions;
        private int calls;
        private OpponentRange(String player, List<WeightedCombo> combos) { this.player = player; this.combos = combos; normalize(); }
        private void normalize() {
            double maxWeight = combos.stream().mapToDouble(combo -> combo.weight).max().orElse(1);
            totalWeight = 0;
            for (WeightedCombo combo : combos) {
                combo.weight /= maxWeight;
                totalWeight += combo.weight;
                combo.cumulative = totalWeight;
            }
        }
        private double meanStrength(List<Card> knownBoard) {
            Set<Integer> blocked = new HashSet<>();
            knownBoard.forEach(card -> blocked.add(card.id()));
            double total = 0;
            double weight = 0;
            for (WeightedCombo combo : combos) {
                if (blocked.contains(combo.combo.first.id()) || blocked.contains(combo.combo.second.id())) continue;
                total += combo.weight * combo.strengthPercentile;
                weight += combo.weight;
            }
            return weight == 0 ? 0.5 : total / weight;
        }
    }
    private record RangeModel(List<OpponentRange> activeRanges, RangeSummary summary, boolean inconsistent) { }
    private record RangeProfile(Map<Long, Double> percentiles, Set<Long> draws) { }

    private static RangeModel buildRangeModel(List<Card> hole, List<Card> board, String hero,
                                               List<Event> events, Integer opponents) {
        if (events == null || events.isEmpty() || hero == null || hero.isBlank()) {
            return new RangeModel(List.of(), new RangeSummary("UNKNOWN", "UNKNOWN", 0, 0, 0), false);
        }
        // The range prior starts from the hero's known cards only. Each action profile
        // removes only the community cards visible at that action's street.
        List<Card> candidates = remainingDeck(hole, List.of());
        List<Combo> allCombos = combinations(candidates);
        Map<String, OpponentRange> ranges = new LinkedHashMap<>();
        Map<String, Integer> sameStreetActions = new HashMap<>();
        Map<String, RangeProfile> profileCache = new HashMap<>();
        Set<String> folded = new HashSet<>();
        double potBefore = 0;

        for (Event event : events) {
            if (event.amount != null) potBefore += event.amount;
            if (event.player.equals(hero)) continue;
            String action = event.action;
            if (action.equals("fold")) { folded.add(event.player); continue; }
            if (folded.contains(event.player) || isForcedAction(action)) continue;
            boolean aggressive = isAggressiveAction(action);
            boolean call = isCallAction(action);
            if (!aggressive && !call) continue;

            RangeProfile profile = profileCache.computeIfAbsent(event.street,
                    street -> buildStreetProfile(allCombos, boardForStreet(board, street)));
            OpponentRange range = ranges.computeIfAbsent(event.player, player ->
                    new OpponentRange(player, allCombos.stream()
                            .map(combo -> new WeightedCombo(combo, 0.5, false)).toList()));
            double sizeRatio = event.amount == null || potBefore - event.amount <= 0
                    ? Double.NaN : event.amount / (potBefore - event.amount);
            String actionKey = event.player + "|" + event.street;
            int ordinal = sameStreetActions.merge(actionKey, 1, Integer::sum);
            double evidencePower = ordinal == 1 ? 1.0 : 0.5;
            for (WeightedCombo combo : range.combos) {
                Double percentile = profile.percentiles.get(combo.combo.key);
                if (percentile == null) continue; // the combo contains a card already visible then
                combo.strengthPercentile = percentile;
                combo.draw = profile.draws.contains(combo.combo.key);
                double likelihood = actionLikelihood(combo, aggressive, call, sizeRatio);
                combo.weight *= Math.pow(likelihood, evidencePower);
            }
            range.normalize();
            range.informative = true;
            if (aggressive) range.aggressiveActions++;
            if (call) range.calls++;
        }

        List<OpponentRange> active = ranges.values().stream().filter(r -> !folded.contains(r.player)).toList();
        boolean inconsistent = opponents != null && active.size() > opponents;
        int modeled = inconsistent ? 0 : (int) active.stream().filter(r -> r.informative).count();
        int aggressiveCount = inconsistent ? 0 : active.stream().mapToInt(r -> r.aggressiveActions).sum();
        int callCount = inconsistent ? 0 : active.stream().mapToInt(r -> r.calls).sum();
        double strength = inconsistent || modeled == 0 ? Double.NaN
                : active.stream().filter(r -> r.informative).mapToDouble(r -> r.meanStrength(board)).average().orElse(Double.NaN);
        String strengthLabel = Double.isNaN(strength) ? "UNKNOWN"
                : strength < 0.35 ? "WEAK" : strength > 0.65 ? "STRONG" : "MEDIUM";
        String coverage = inconsistent ? "INCONSISTENT"
                : opponents == null ? "UNKNOWN"
                : active.size() == opponents ? "COMPLETE"
                : active.size() < opponents ? "PARTIAL" : "INCONSISTENT";
        RangeSummary summary = new RangeSummary(strengthLabel, coverage, modeled, aggressiveCount, callCount);
        return new RangeModel(inconsistent ? List.of() : active, summary, inconsistent);
    }

    private static RangeProfile buildStreetProfile(List<Combo> combos, List<Card> board) {
        Set<Integer> visible = new HashSet<>();
        board.forEach(card -> visible.add(card.id()));
        List<Combo> legal = combos.stream()
                .filter(combo -> !visible.contains(combo.first.id()) && !visible.contains(combo.second.id()))
                .toList();
        return buildProfile(legal, board);
    }

    private static RangeProfile buildProfile(List<Combo> combos, List<Card> board) {
        Map<Long, Double> scores = new HashMap<>();
        Map<Long, HandRank> ranks = new HashMap<>();
        Map<Long, Boolean> drawFlags = new HashMap<>();
        for (Combo combo : combos) {
            if (board.isEmpty()) scores.put(combo.key, preflopScore(combo));
            else {
                HandRank handRank = evaluate(concat(List.of(combo.first, combo.second), board));
                ranks.put(combo.key, handRank);
                drawFlags.put(combo.key, !findDraws(List.of(combo.first, combo.second), board, handRank).isEmpty());
            }
        }
        List<Combo> ordered = new ArrayList<>(combos);
        if (board.isEmpty()) ordered.sort(Comparator.comparingDouble(c -> scores.get(c.key)));
        else ordered.sort((a, b) -> ranks.get(a.key).compareTo(ranks.get(b.key)));
        Map<Long, Double> percentiles = new HashMap<>();
        int start = 0;
        while (start < ordered.size()) {
            int end = start + 1;
            while (end < ordered.size() && equalStrength(ordered.get(start), ordered.get(end), board, scores, ranks)) end++;
            double percentile = ordered.size() <= 1 ? 0.5 : (start + end - 1) / (2d * (ordered.size() - 1));
            for (int i = start; i < end; i++) percentiles.put(ordered.get(i).key, percentile);
            start = end;
        }
        Set<Long> draws = drawFlags.entrySet().stream().filter(Map.Entry::getValue).map(Map.Entry::getKey).collect(java.util.stream.Collectors.toSet());
        return new RangeProfile(percentiles, draws);
    }

    private static boolean equalStrength(Combo a, Combo b, List<Card> board,
                                         Map<Long, Double> scores, Map<Long, HandRank> ranks) {
        return board.isEmpty() ? Double.compare(scores.get(a.key), scores.get(b.key)) == 0
                : ranks.get(a.key).compareTo(ranks.get(b.key)) == 0;
    }

    private static double preflopScore(Combo combo) {
        int high = Math.max(combo.first.rank, combo.second.rank);
        int low = Math.min(combo.first.rank, combo.second.rank);
        if (high == low) return 18 + 0.5 * high;
        int gap = high - low - 1;
        return high + 0.5 * low + (combo.first.suit == combo.second.suit ? 3 : 0)
                + (gap == 0 ? 2 : gap == 1 ? 1 : 0) - 0.5 * Math.max(0, gap - 1);
    }

    private static double actionLikelihood(WeightedCombo combo, boolean aggressive, boolean call, double sizeRatio) {
        if (!aggressive && !call) return 1;
        String bucket = combo.strengthPercentile < 0.35 ? "weak"
                : combo.strengthPercentile >= 0.80 ? "strong" : "medium";
        double likelihood;
        if (aggressive) likelihood = switch (bucket) { case "strong" -> 4.0; case "weak" -> 0.4; default -> 1.0; };
        else likelihood = switch (bucket) { case "strong" -> 0.8; case "weak" -> 0.6; default -> 1.5; };
        if (combo.draw) likelihood *= aggressive ? 1.5 : 1.4;
        if (Double.isNaN(sizeRatio)) return likelihood;
        if (aggressive) {
            if (sizeRatio > 1.0) likelihood *= bucket.equals("strong") ? 1.5 : bucket.equals("weak") ? 0.5 : 0.7;
            else if (sizeRatio > 0.5) likelihood *= bucket.equals("strong") ? 1.2 : bucket.equals("weak") ? 0.8 : 0.9;
            if (combo.draw && sizeRatio > 0.5) likelihood *= sizeRatio > 1.0 ? 1.3 : 1.1;
        } else {
            if (sizeRatio > 1.0) likelihood *= bucket.equals("strong") ? 1.25 : bucket.equals("weak") ? 0.6 : 1.15;
            else if (sizeRatio > 0.5) likelihood *= bucket.equals("strong") ? 1.1 : bucket.equals("weak") ? 0.8 : 1.05;
            if (combo.draw && sizeRatio > 0.5) likelihood *= sizeRatio > 1.0 ? 1.25 : 1.1;
        }
        return likelihood;
    }

    private static boolean isForcedAction(String action) {
        return action.equals("ante") || action.equals("small_blind") || action.equals("big_blind");
    }
    private static boolean isAggressiveAction(String action) {
        return action.equals("bet") || action.equals("raise") || action.equals("all_in_bet") || action.equals("all_in_raise");
    }
    private static boolean isCallAction(String action) { return action.equals("call") || action.equals("all_in_call"); }

    private static List<Card> boardForStreet(List<Card> board, String street) {
        int count = switch (street) { case "preflop" -> 0; case "flop" -> 3; case "turn" -> 4; case "river" -> 5; default -> 0; };
        return List.copyOf(board.subList(0, Math.min(count, board.size())));
    }

    private static List<Card> remainingDeck(List<Card> hole, List<Card> board) {
        Set<Integer> known = new HashSet<>();
        concat(hole, board).forEach(c -> known.add(c.id()));
        List<Card> deck = new ArrayList<>();
        for (int suit = 0; suit < 4; suit++) for (int rank = 2; rank <= 14; rank++) {
            Card card = new Card(rank, suit); if (!known.contains(card.id())) deck.add(card);
        }
        return deck;
    }

    private static List<Combo> combinations(List<Card> cards) {
        List<Combo> result = new ArrayList<>();
        for (int i = 0; i < cards.size(); i++) for (int j = i + 1; j < cards.size(); j++) {
            Card first = cards.get(i), second = cards.get(j);
            result.add(new Combo(first, second, comboKey(first, second)));
        }
        return result;
    }

    private static long comboKey(Card a, Card b) { int low = Math.min(a.id(), b.id()), high = Math.max(a.id(), b.id()); return low * 52L + high; }

    private static double estimateEquity(List<Card> hole, List<Card> board, int opponents, long seed, RangeModel model) {
        List<Card> deck = remainingDeck(hole, board);
        SplittableRandom random = new SplittableRandom(seed);
        double share = 0;
        int missingBoard = 5 - board.size();
        int knownRanges = Math.min(opponents, model.activeRanges.size());
        for (int sample = 0; sample < SAMPLE_COUNT; sample++) {
            List<Card> remaining = new ArrayList<>(deck);
            Set<Integer> used = new HashSet<>();
            board.forEach(card -> used.add(card.id()));
            List<OpponentRange> ranges = new ArrayList<>(model.activeRanges.subList(0, knownRanges));
            for (int i = ranges.size() - 1; i > 0; i--) Collections.swap(ranges, i, random.nextInt(i + 1));
            List<List<Card>> villainHands = new ArrayList<>(opponents);
            for (OpponentRange range : ranges) {
                Combo combo = sampleCombo(range, used, random);
                used.add(combo.first.id()); used.add(combo.second.id());
                villainHands.add(List.of(combo.first, combo.second));
            }
            while (villainHands.size() < opponents) {
                Card first = drawCard(remaining, used, random); used.add(first.id());
                Card second = drawCard(remaining, used, random); used.add(second.id());
                villainHands.add(List.of(first, second));
            }
            List<Card> finalBoard = new ArrayList<>(board);
            List<Card> runoutDeck = remaining.stream().filter(card -> !used.contains(card.id()))
                    .collect(java.util.stream.Collectors.toCollection(ArrayList::new));
            for (int i = 0; i < missingBoard; i++) {
                finalBoard.add(runoutDeck.remove(random.nextInt(runoutDeck.size())));
            }
            HandRank heroRank = evaluate(concat(hole, finalBoard));
            HandRank best = heroRank;
            int tied = 1;
            for (List<Card> villain : villainHands) {
                HandRank villainRank = evaluate(concat(villain, finalBoard));
                int compare = villainRank.compareTo(best);
                if (compare > 0) { best = villainRank; tied = 1; }
                else if (compare == 0) tied++;
            }
            if (heroRank.compareTo(best) == 0) share += 1d / tied;
        }
        return share / SAMPLE_COUNT;
    }

    private static Combo sampleCombo(OpponentRange range, Set<Integer> used, SplittableRandom random) {
        while (true) {
            double target = random.nextDouble(range.totalWeight);
            int low = 0, high = range.combos.size() - 1;
            while (low < high) { int mid = (low + high) >>> 1; if (target < range.combos.get(mid).cumulative) high = mid; else low = mid + 1; }
            Combo combo = range.combos.get(low).combo;
            if (!used.contains(combo.first.id()) && !used.contains(combo.second.id())) return combo;
        }
    }

    private static Card drawCard(List<Card> deck, Set<Integer> used, SplittableRandom random) {
        int availableCount = 0;
        for (Card card : deck) if (!used.contains(card.id())) availableCount++;
        int selected = random.nextInt(availableCount);
        for (Card card : deck) if (!used.contains(card.id()) && selected-- == 0) return card;
        throw new IllegalStateException("No cards remain to sample");
    }

    private static List<String> findDraws(List<Card> hole, List<Card> board, HandRank made) {
        if (board.size() < 3 || board.size() >= 5) return List.of();
        List<Card> visible = concat(hole, board);
        List<String> draws = new ArrayList<>();
        Map<Integer, Integer> suits = new HashMap<>();
        visible.forEach(c -> suits.merge(c.suit, 1, Integer::sum));
        if (suits.values().stream().anyMatch(count -> count == 4)) draws.add("flush_draw");
        if (made.categoryIndex < 4) {
            Set<Integer> ranks = new HashSet<>(); visible.forEach(c -> ranks.add(c.rank));
            if (ranks.contains(14)) ranks.add(1);
            int outs = 0;
            for (int candidate = 2; candidate <= 14; candidate++) {
                if (ranks.contains(candidate)) continue;
                Set<Integer> with = new HashSet<>(ranks); with.add(candidate); if (candidate == 14) with.add(1);
                if (hasStraight(with)) outs++;
            }
            if (outs >= 1) draws.add(isOpenEnded(ranks) ? "open_ended_straight_draw" : "gutshot_straight_draw");
        }
        return draws;
    }

    private static boolean isOpenEnded(Set<Integer> ranks) {
        for (int low = 1; low <= 11; low++) {
            boolean run = true;
            for (int r = low; r < low + 4; r++) if (!ranks.contains(r)) { run = false; break; }
            if (!run) continue;
            int lowerOut = low - 1;
            int upperOut = low + 4;
            boolean lowerValid = lowerOut == 1 ? !ranks.contains(1) : lowerOut >= 2 && lowerOut <= 14;
            boolean upperValid = upperOut >= 2 && upperOut <= 14 && !ranks.contains(upperOut);
            if (lowerValid && upperValid) return true;
        }
        return false;
    }

    private static boolean hasStraight(Set<Integer> ranks) {
        for (int high = 14; high >= 5; high--) {
            boolean found = true;
            for (int r = high - 4; r <= high; r++) if (!ranks.contains(r)) { found = false; break; }
            if (found) return true;
        }
        return false;
    }

    private static long stableSeed(String value) {
        long hash = 0xcbf29ce484222325L;
        for (byte b : value.getBytes(java.nio.charset.StandardCharsets.UTF_8)) { hash ^= b & 0xff; hash *= 0x100000001b3L; }
        return hash;
    }

    private static List<Card> concat(List<Card> a, List<Card> b) { List<Card> result = new ArrayList<>(a); result.addAll(b); return result; }

    private static HandRank evaluate(List<Card> cards) {
        if (cards.size() < 5) {
            List<Integer> rs = cards.stream().map(Card::rank).sorted(Comparator.reverseOrder()).toList();
            if (rs.size() == 2 && rs.get(0).equals(rs.get(1))) return new HandRank(1, List.of(rs.get(0)), "one_pair");
            return new HandRank(0, rs, "high_card");
        }
        HandRank[] best = {null};
        chooseFive(cards, 0, new ArrayList<>(), best);
        return best[0];
    }

    private static void chooseFive(List<Card> cards, int start, List<Card> pick, HandRank[] best) {
        if (pick.size() == 5) { HandRank current = evaluateFive(pick); if (best[0] == null || current.compareTo(best[0]) > 0) best[0] = current; return; }
        for (int i = start; i <= cards.size() - (5 - pick.size()); i++) { pick.add(cards.get(i)); chooseFive(cards, i + 1, pick, best); pick.remove(pick.size() - 1); }
    }

    private static HandRank evaluateFive(List<Card> cards) {
        Map<Integer, Integer> counts = new HashMap<>(); cards.forEach(c -> counts.merge(c.rank, 1, Integer::sum));
        List<Integer> groups = counts.keySet().stream().sorted(Comparator.<Integer>comparingInt(counts::get).reversed().thenComparing(Comparator.reverseOrder())).toList();
        boolean flush = cards.stream().allMatch(c -> c.suit == cards.get(0).suit);
        Set<Integer> ranks = new HashSet<>(counts.keySet()); if (ranks.contains(14)) ranks.add(1);
        int straightHigh = straightHigh(ranks);
        if (flush && straightHigh > 0) return new HandRank(8, List.of(straightHigh), "straight_flush");
        if (counts.containsValue(4)) return new HandRank(7, kickers(groups, counts, 4), "four_of_a_kind");
        if (counts.containsValue(3)) {
            int trips = groups.stream().filter(r -> counts.get(r) == 3).findFirst().orElseThrow();
            Integer pair = groups.stream().filter(r -> !r.equals(trips) && counts.get(r) >= 2).findFirst().orElse(null);
            if (pair != null) return new HandRank(6, List.of(trips, pair), "full_house");
        }
        if (flush) return new HandRank(5, cards.stream().map(Card::rank).sorted(Comparator.reverseOrder()).toList(), "flush");
        if (straightHigh > 0) return new HandRank(4, List.of(straightHigh), "straight");
        if (counts.containsValue(3)) return new HandRank(3, kickers(groups, counts, 3), "three_of_a_kind");
        List<Integer> pairs = groups.stream().filter(r -> counts.get(r) == 2).toList();
        if (pairs.size() >= 2) return new HandRank(2, List.of(pairs.get(0), pairs.get(1), groups.stream().filter(r -> counts.get(r) == 1).findFirst().orElse(0)), "two_pair");
        if (pairs.size() == 1) return new HandRank(1, kickers(groups, counts, 2), "one_pair");
        return new HandRank(0, groups, "high_card");
    }

    private static List<Integer> kickers(List<Integer> groups, Map<Integer,Integer> counts, int count) {
        List<Integer> result = new ArrayList<>(); groups.stream().filter(r -> counts.get(r) == count).forEach(result::add);
        groups.stream().filter(r -> counts.get(r) != count).forEach(result::add); return result;
    }
    private static int straightHigh(Set<Integer> ranks) { for (int high = 14; high >= 5; high--) { boolean ok = true; for (int r = high - 4; r <= high; r++) if (!ranks.contains(r)) { ok = false; break; } if (ok) return high; } return 0; }

    private record HandRank(int categoryIndex, List<Integer> kickers, String category) implements Comparable<HandRank> {
        @Override public int compareTo(HandRank other) { int c = Integer.compare(categoryIndex, other.categoryIndex); if (c != 0) return c; for (int i = 0; i < Math.min(kickers.size(), other.kickers.size()); i++) { c = Integer.compare(kickers.get(i), other.kickers.get(i)); if (c != 0) return c; } return Integer.compare(kickers.size(), other.kickers.size()); }
    }
}
