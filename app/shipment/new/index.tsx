import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { TextField } from '../../../components/TextField';
import { colors, spacing, typography } from '../../../constants/theme';
import {
  getShipmentDraft,
  initShipmentDraft,
  patchShipmentDraft,
  resetShipmentDraft,
} from '../../../lib/shipmentDraft';

export default function NewShipmentRouteStep() {
  const params = useLocalSearchParams<{ trajetId?: string }>();
  const [depart, setDepart] = useState('Dakar');
  const [destination, setDestination] = useState('Paris');
  const [date, setDate] = useState('2026-04-20');

  useEffect(() => {
    resetShipmentDraft();
    initShipmentDraft({ trajetId: params.trajetId });
    const d = getShipmentDraft();
    if (d) {
      setDepart(d.depart);
      setDestination(d.destination);
      setDate(d.date);
    }
  }, [params.trajetId]);

  function next() {
    patchShipmentDraft({ depart, destination, date });
    router.push('/shipment/new/bagages');
  }

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <Text style={[typography.title, styles.title]}>Nouvel envoi</Text>
      <Text style={styles.warn}>
        Étape 1/3 — itinéraire souhaité. Objets interdits : armes, liquides inflammables, produits
        illégaux.
      </Text>
      <TextField label="Départ souhaité" value={depart} onChangeText={setDepart} />
      <TextField label="Destination" value={destination} onChangeText={setDestination} />
      <TextField label="Date" value={date} onChangeText={setDate} />
      <PrimaryButton title="Continuer" onPress={next} style={{ marginTop: spacing.lg }} />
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
});
