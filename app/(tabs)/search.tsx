import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { DEMO_TRAJETS, sortTrajetsProFirst } from '../../lib/demoStore';
import { fetchTrajetsSearch } from '../../lib/supabaseApi';
import { isSupabaseConfigured } from '../../lib/supabase';
import { colors, radius, spacing, typography } from '../../constants/theme';
import type { Trajet } from '../../types';

export default function SearchScreen() {
  const preset = useLocalSearchParams<{
    presetDepart?: string;
    presetDestination?: string;
    presetDate?: string;
  }>();
  const [depart, setDepart] = useState(preset.presetDepart ?? '');
  const [destination, setDestination] = useState(preset.presetDestination ?? '');
  const [date, setDate] = useState(preset.presetDate ?? '');
  const [proOnly, setProOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState('');
  const [remote, setRemote] = useState<Trajet[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    fetchTrajetsSearch().then((rows) => {
      if (!cancelled) setRemote(rows);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const source = isSupabaseConfigured ? remote : DEMO_TRAJETS;

  const filtered = useMemo(() => {
    const maxP = parseInt(maxPrice.replace(/\s/g, ''), 10);
    const raw = source.filter((t) => {
      const okDep = !depart || t.depart.toLowerCase().includes(depart.toLowerCase());
      const okDest =
        !destination || t.destination.toLowerCase().includes(destination.toLowerCase());
      const okDate = !date || t.dateDepart === date;
      const okPro = !proOnly || t.isProCarrier;
      const okPrice =
        !maxPrice.trim() || (Number.isFinite(maxP) && t.prixParKgFcfa <= maxP);
      return okDep && okDest && okDate && okPro && okPrice;
    });
    return sortTrajetsProFirst(raw);
  }, [source, depart, destination, date, proOnly, maxPrice]);

  function renderItem({ item }: { item: Trajet }) {
    return (
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Text style={styles.avatarTxt}>{item.carrierName?.charAt(0) ?? 'G'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.rowTop}>
            <Text style={styles.name}>{item.carrierName}</Text>
            {item.isProCarrier ? (
              <View style={styles.proBadge}>
                <Text style={styles.proTxt}>Transporteur Pro</Text>
              </View>
            ) : null}
            {item.verified ? (
              <View style={styles.verified}>
                <Text style={styles.verifiedTxt}>✓ Vérifié</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.route}>
            {item.depart} → {item.destination}
          </Text>
          <Text style={styles.meta}>
            ⭐ {item.rating?.toFixed(1)} · {item.kgDisponibles} kg · {item.prixParKgFcfa} F/kg ·{' '}
            {item.dateDepart}
          </Text>
          <PrimaryButton
            title="Réserver (démo)"
            variant="outline"
            onPress={() => router.push({ pathname: '/shipment/new', params: { trajetId: item.id } })}
            style={{ marginTop: spacing.sm }}
          />
        </View>
      </View>
    );
  }

  return (
    <Screen>
      <Text style={[typography.subtitle, styles.heading]}>Rechercher un trajet</Text>
      <Text style={styles.sortHint}>
        {isSupabaseConfigured
          ? 'Données Supabase · Pro en premier.'
          : 'Mode démo · Pro en premier.'}
      </Text>
      <TextField label="Départ" value={depart} onChangeText={setDepart} placeholder="Dakar" />
      <TextField
        label="Destination"
        value={destination}
        onChangeText={setDestination}
        placeholder="Paris"
      />
      <TextField
        label="Date (AAAA-MM-JJ)"
        value={date}
        onChangeText={setDate}
        placeholder="2026-04-20"
      />
      <Text style={styles.filterLabel}>Filtres</Text>
      <View style={styles.chips}>
        <Pressable
          onPress={() => setProOnly((v) => !v)}
          style={[styles.chip, proOnly && styles.chipOn]}
        >
          <Text style={[styles.chipTxt, proOnly && styles.chipTxtOn]}>Transporteurs Pro</Text>
        </Pressable>
      </View>
      <TextField
        label="Prix max. (FCA / kg)"
        value={maxPrice}
        onChangeText={setMaxPrice}
        keyboardType="number-pad"
        placeholder="ex. 5000"
      />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        ListEmptyComponent={
          <Text style={styles.empty}>Aucun trajet ne correspond. Essayez d’autres filtres.</Text>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { marginBottom: spacing.xs, color: colors.text },
  sortHint: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { fontWeight: '800', color: colors.primary, fontSize: 18 },
  rowTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  name: { fontWeight: '700', fontSize: 16, color: colors.text },
  proBadge: {
    backgroundColor: colors.accent + '44',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  proTxt: { fontSize: 11, color: colors.accentDark, fontWeight: '800' },
  verified: {
    backgroundColor: colors.success + '22',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  verifiedTxt: { fontSize: 11, color: colors.success, fontWeight: '700' },
  route: { color: colors.textMuted, marginTop: 4 },
  meta: { color: colors.text, marginTop: 6, fontSize: 13 },
  empty: { color: colors.textMuted, marginTop: spacing.md },
  filterLabel: {
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.accent + '33', borderColor: colors.accent },
  chipTxt: { color: colors.textMuted, fontSize: 13 },
  chipTxtOn: { color: colors.accentDark, fontWeight: '700' },
});
