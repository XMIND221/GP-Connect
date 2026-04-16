import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../constants/theme';
import {
  BASIC_MONTHLY_FCFA,
  BASIC_MAX_TRIPS_PER_MONTH,
  planLabel,
  PRO_MONTHLY_FCFA,
} from '../../lib/plans';
import { mockMobileMoneyPay } from '../../lib/payments';
import { scheduleSubscriptionExpiryReminder } from '../../lib/subscriptionNotifications';
import type { CarrierPlan } from '../../types';

export default function SubscriptionScreen() {
  const params = useLocalSearchParams<{ reason?: string }>();
  const {
    user,
    carrierSubscription,
    carrierSubscriptionActive,
    subscribeCarrier,
    expireSubscriptionDemo,
  } = useAuth();
  const [phone, setPhone] = useState(user?.phone ?? '+221 ');
  const [loading, setLoading] = useState(false);

  async function pay(plan: CarrierPlan) {
    const amount = plan === 'basic' ? BASIC_MONTHLY_FCFA : PRO_MONTHLY_FCFA;
    setLoading(true);
    const res = await mockMobileMoneyPay({
      amountFcfa: amount,
      phone,
      provider: 'wave',
    });
    setLoading(false);
    if (!res.success) {
      Alert.alert('Paiement', res.message);
      return;
    }
    await subscribeCarrier(plan);
    const endsAt = new Date(Date.now() + 30 * 86400000).toISOString();
    await scheduleSubscriptionExpiryReminder(endsAt);
    Alert.alert('Merci', `Abonnement ${planLabel(plan)} activé.`);
    router.back();
  }

  if (user?.role !== 'transporteur') {
    return (
      <ScrollView contentContainerStyle={styles.pad}>
        <Text style={{ color: colors.text }}>Réservé aux transporteurs.</Text>
      </ScrollView>
    );
  }

  const ends = carrierSubscription.endsAt
    ? new Date(carrierSubscription.endsAt).toLocaleString('fr-SN')
    : '—';

  return (
    <ScrollView
      contentContainerStyle={styles.pad}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <Text style={[typography.title, styles.title]}>Abonnement transporteur</Text>
      <Text style={styles.tagline}>Aucune commission — uniquement votre abonnement mensuel.</Text>
      {params.reason === 'activate' ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTxt}>
            Publication de trajet bloquée : activez un abonnement pour continuer.
          </Text>
        </View>
      ) : null}

      <View style={styles.statusBox}>
        <Text style={styles.statusTitle}>Statut</Text>
        <Text style={styles.statusLine}>
          {carrierSubscriptionActive ? '● Actif' : '○ Inactif ou expiré'}
        </Text>
        <Text style={styles.statusLine}>Plan : {planLabel(carrierSubscription.plan)}</Text>
        <Text style={styles.statusLine}>Expiration : {ends}</Text>
        <Text style={styles.statusLine}>
          Trajets ce mois : {carrierSubscription.tripsThisMonth}
          {carrierSubscription.plan === 'basic'
            ? ` / ${BASIC_MAX_TRIPS_PER_MONTH} max (Basic)`
            : carrierSubscription.plan === 'pro'
              ? ' (illimité Pro)'
              : ''}
        </Text>
      </View>

      <TextField
        label="Téléphone Mobile Money (paiement)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />

      <Text style={styles.section}>Choisir un plan</Text>

      <View style={styles.planCard}>
        <Text style={styles.planName}>Basic — {BASIC_MONTHLY_FCFA.toLocaleString('fr-FR')} FCFA/mois</Text>
        <Text style={styles.planFeat}>• Max {BASIC_MAX_TRIPS_PER_MONTH} trajets / mois</Text>
        <Text style={styles.planFeat}>• Visibilité normale</Text>
        <PrimaryButton
          title={`Payer Basic`}
          onPress={() => pay('basic')}
          loading={loading}
          variant="outline"
        />
      </View>

      <View style={[styles.planCard, styles.planPro]}>
        <Text style={styles.planName}>Pro — {PRO_MONTHLY_FCFA.toLocaleString('fr-FR')} FCFA/mois</Text>
        <Text style={styles.planFeat}>• Trajets illimités</Text>
        <Text style={styles.planFeat}>• Visibilité boostée + priorité dans la recherche</Text>
        <Text style={styles.planFeat}>• Badge « Transporteur Pro »</Text>
        <PrimaryButton title="Payer Pro" onPress={() => pay('pro')} loading={loading} variant="accent" />
      </View>

      {carrierSubscriptionActive ? (
        <PrimaryButton
          title="Simuler expiration (test)"
          variant="outline"
          onPress={async () => {
            await expireSubscriptionDemo();
            Alert.alert('Abonnement expiré (démo)');
          }}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text, marginBottom: spacing.xs },
  tagline: { color: colors.textMuted, marginBottom: spacing.md },
  banner: {
    backgroundColor: colors.accent + '33',
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  bannerTxt: { color: colors.text, fontWeight: '600' },
  statusBox: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  statusTitle: { fontWeight: '800', color: colors.primary, marginBottom: spacing.sm },
  statusLine: { color: colors.text, marginBottom: 4 },
  section: { ...typography.subtitle, color: colors.text, marginBottom: spacing.sm },
  planCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.surface,
  },
  planPro: { borderColor: colors.accentDark, borderWidth: 2 },
  planName: { fontWeight: '800', color: colors.text, fontSize: 16 },
  planFeat: { color: colors.textMuted, fontSize: 14 },
});
