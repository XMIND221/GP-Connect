import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { useAuth } from '../../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../../constants/theme';
import { getShipmentDraft, resetShipmentDraft } from '../../../lib/shipmentDraft';

export default function NewShipmentResumeStep() {
  const { createEnvoiLocal } = useAuth();
  const draft = getShipmentDraft();

  const summary = useMemo(() => {
    if (!draft) return { n: 0, w: 0, price: 0 };
    const n = draft.bagages.length;
    const w = draft.bagages.reduce((s, b) => s + b.poidsEstimeKg, 0);
    const price = Math.round(w * 4000);
    return { n, w, price };
  }, [draft]);

  if (!draft) {
    return (
      <View style={styles.center}>
        <Text style={{ color: colors.textMuted }}>Session expirée. Recommencez depuis l’accueil.</Text>
        <PrimaryButton title="Retour" onPress={() => router.replace('/shipment/new')} />
      </View>
    );
  }

  const d = draft;

  async function createAndContinue() {
    const envoi = await createEnvoiLocal(d.bagages, {
      depart: d.depart,
      destination: d.destination,
      date: d.date,
      trajetId: d.trajetId,
    });
    if (!envoi) {
      Alert.alert('Erreur', 'Impossible de créer l’envoi.');
      return;
    }
    resetShipmentDraft();
    if (d.trajetId) {
      router.replace(`/payment/${envoi.id}`);
      return;
    }
    router.replace({
      pathname: '/search',
      params: {
        presetDepart: d.depart,
        presetDestination: d.destination,
        presetDate: d.date,
      },
    });
  }

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <Text style={[typography.title, styles.title]}>Résumé</Text>
      <Text style={styles.sub}>Étape 3/3 — vérifiez avant de poursuivre.</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Itinéraire</Text>
        <Text style={styles.line}>
          {d.depart} → {d.destination}
        </Text>
        <Text style={styles.lineMuted}>Date : {d.date}</Text>
        {d.trajetId ? (
          <Text style={styles.lineMuted}>Trajet présélectionné (réservation).</Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Totaux</Text>
        <Text style={styles.line}>
          {summary.n} bagage(s) · {summary.w.toFixed(1)} kg
        </Text>
        <Text style={styles.price}>~{summary.price.toLocaleString('fr-FR')} FCFA estimés</Text>
      </View>

      {d.trajetId ? (
        <PrimaryButton title="Confirmer et payer" onPress={createAndContinue} />
      ) : (
        <PrimaryButton title="Créer l’envoi et voir les transporteurs" onPress={createAndContinue} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: spacing.md, gap: spacing.md },
  scroll: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text, marginBottom: spacing.xs },
  sub: { color: colors.textMuted, marginBottom: spacing.lg },
  card: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  cardTitle: { fontWeight: '800', color: colors.primary, marginBottom: spacing.sm },
  line: { color: colors.text, fontSize: 16 },
  lineMuted: { color: colors.textMuted, marginTop: spacing.xs },
  price: { fontWeight: '800', color: colors.primary, marginTop: spacing.sm, fontSize: 18 },
});
