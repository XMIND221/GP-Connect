import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { TextField } from '../../../components/TextField';
import { colors, radius, spacing, typography } from '../../../constants/theme';
import { getShipmentDraft, patchShipmentDraft } from '../../../lib/shipmentDraft';
import type { BagageDraft, BagageType } from '../../../types';

const TYPES: { key: BagageType; label: string }[] = [
  { key: 'valise', label: 'Valise' },
  { key: 'sac', label: 'Sac' },
  { key: 'carton', label: 'Carton' },
  { key: 'autre', label: 'Autre' },
];

function newId() {
  return `b-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function NewShipmentBagagesStep() {
  const initial = getShipmentDraft()?.bagages ?? [];
  const [bagages, setBagages] = useState<BagageDraft[]>(initial);

  const summary = useMemo(() => {
    const n = bagages.length;
    const w = bagages.reduce((s, b) => s + b.poidsEstimeKg, 0);
    const price = Math.round(w * 4000);
    return { n, w, price };
  }, [bagages]);

  async function pickPhoto(required: boolean, forContent: boolean, bagId: string) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Caméra', 'Autorisation requise pour photographier le bagage.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (res.canceled || !res.assets[0]) return;
    const uri = res.assets[0].uri;
    setBagages((prev) =>
      prev.map((b) =>
        b.id === bagId
          ? forContent
            ? { ...b, photoContenuUri: uri }
            : { ...b, photoUri: uri }
          : b
      )
    );
  }

  function addBagage() {
    setBagages((prev) => [
      ...prev,
      {
        id: newId(),
        type: 'valise',
        poidsEstimeKg: 10,
        description: '',
        photoUri: '',
      },
    ]);
  }

  function updateBag(id: string, patch: Partial<BagageDraft>) {
    setBagages((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }

  function removeBag(id: string) {
    setBagages((prev) => prev.filter((b) => b.id !== id));
  }

  function next() {
    const invalid = bagages.some((b) => !b.photoUri);
    if (bagages.length === 0) {
      Alert.alert('Bagages', 'Ajoutez au moins un bagage avec photo obligatoire.');
      return;
    }
    if (invalid) {
      Alert.alert('Photos', 'Chaque bagage doit avoir une photo principale.');
      return;
    }
    patchShipmentDraft({ bagages });
    router.push('/shipment/new/resume');
  }

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <Text style={[typography.title, styles.title]}>Bagages</Text>
      <Text style={styles.warn}>Étape 2/3 — photos obligatoires pour chaque bagage.</Text>
      <View style={styles.summary}>
        <Text style={styles.summaryText}>
          {summary.n} bagage(s) · {summary.w.toFixed(1)} kg · ~{summary.price} FCFA
        </Text>
      </View>

      <PrimaryButton title="➕ Ajouter un bagage" onPress={addBagage} variant="accent" />

      {bagages.map((b) => (
        <View key={b.id} style={styles.card}>
          <Text style={styles.cardTitle}>Bagage</Text>
          <Text style={styles.label}>Type</Text>
          {TYPES.map((t) => (
            <PrimaryButton
              key={t.key}
              title={t.label}
              variant={b.type === t.key ? 'primary' : 'outline'}
              onPress={() => updateBag(b.id, { type: t.key })}
              style={{ marginBottom: spacing.xs }}
            />
          ))}
          <TextField
            label="Poids estimé (kg)"
            keyboardType="decimal-pad"
            value={String(b.poidsEstimeKg)}
            onChangeText={(x) => updateBag(b.id, { poidsEstimeKg: parseFloat(x) || 0 })}
          />
          <TextField
            label="Description"
            value={b.description}
            onChangeText={(x) => updateBag(b.id, { description: x })}
            multiline
          />
          <PrimaryButton
            title={b.photoUri ? 'Photo bagage ✓' : '📸 Photo bagage (obligatoire)'}
            variant={b.photoUri ? 'outline' : 'primary'}
            onPress={() => pickPhoto(true, false, b.id)}
          />
          <PrimaryButton
            title={b.photoContenuUri ? 'Photo contenu ✓' : '📸 Photo contenu (optionnel)'}
            variant="outline"
            onPress={() => pickPhoto(false, true, b.id)}
            style={{ marginTop: spacing.sm }}
          />
          <PrimaryButton
            title="Retirer ce bagage"
            variant="outline"
            onPress={() => removeBag(b.id)}
            style={{ marginTop: spacing.sm }}
          />
        </View>
      ))}

      <PrimaryButton title="Continuer" onPress={next} style={{ marginTop: spacing.md }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text, marginBottom: spacing.sm },
  warn: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: spacing.md,
    lineHeight: 18,
  },
  summary: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: spacing.md,
  },
  summaryText: { fontWeight: '700', color: colors.primary },
  card: {
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardTitle: { fontWeight: '800', color: colors.text },
  label: { fontWeight: '600', color: colors.text },
});
