import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../constants/theme';
import {
  BASIC_MAX_TRIPS_PER_MONTH,
  planLabel,
  PRO_MONTHLY_FCFA,
  BASIC_MONTHLY_FCFA,
} from '../../lib/plans';

export default function CarrierDashboardScreen() {
  const {
    user,
    carrierSubscription,
    carrierSubscriptionActive,
    canPublishTrip,
  } = useAuth();

  if (user?.role !== 'transporteur') {
    return (
      <Screen>
        <Text style={{ color: colors.text }}>Espace réservé aux transporteurs.</Text>
      </Screen>
    );
  }

  const plan = carrierSubscription.plan;
  const proBadge = plan === 'pro' && carrierSubscriptionActive;

  return (
    <Screen scroll>
      <Text style={[typography.title, styles.title]}>Espace transporteur</Text>
      <Text style={styles.sub}>Tableau de bord — SamaGP</Text>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Niveau</Text>
        <Text style={styles.cardValue}>
          {plan ? planLabel(plan) : 'Aucun plan actif'}
          {proBadge ? '  ·  ⭐ Transporteur Pro' : ''}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Abonnement</Text>
        <Text style={styles.cardValue}>
          {carrierSubscriptionActive ? 'Actif' : 'Inactif ou expiré'}
        </Text>
        {carrierSubscription.endsAt ? (
          <Text style={styles.hint}>
            Expire le {new Date(carrierSubscription.endsAt).toLocaleDateString('fr-SN')}
          </Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Trajets ce mois</Text>
        <Text style={styles.cardValue}>{carrierSubscription.tripsThisMonth}</Text>
        {plan === 'basic' ? (
          <Text style={styles.hint}>
            Plafond Basic : {BASIC_MAX_TRIPS_PER_MONTH} trajets / mois
            {carrierSubscription.tripsThisMonth >= BASIC_MAX_TRIPS_PER_MONTH
              ? ' — limite atteinte, passez en Pro ou attendez le mois prochain.'
              : ''}
          </Text>
        ) : plan === 'pro' ? (
          <Text style={styles.hint}>Illimité avec le plan Pro ({PRO_MONTHLY_FCFA.toLocaleString('fr-FR')} F/mois).</Text>
        ) : (
          <Text style={styles.hint}>
            Souscrivez au Basic ({BASIC_MONTHLY_FCFA.toLocaleString('fr-FR')} F) ou Pro pour publier.
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Publication</Text>
        <Text style={styles.cardValue}>
          {canPublishTrip ? 'Vous pouvez publier un trajet' : 'Publication bloquée'}
        </Text>
      </View>

      <PrimaryButton
        title="Demandes clients"
        variant="accent"
        onPress={() =>
          carrierSubscriptionActive
            ? router.push('/carrier/demandes')
            : router.push({ pathname: '/subscription', params: { reason: 'activate' } })
        }
      />
      <PrimaryButton
        title="Gérer l’abonnement"
        variant="outline"
        onPress={() => router.push('/subscription')}
        style={{ marginTop: spacing.sm }}
      />
      <PrimaryButton
        title="Publier un trajet"
        onPress={() =>
          canPublishTrip
            ? router.push('/trip/new')
            : router.push({ pathname: '/subscription', params: { reason: 'activate' } })
        }
        style={{ marginTop: spacing.sm }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text },
  sub: { color: colors.textMuted, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  cardLabel: { fontSize: 12, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  cardValue: { fontSize: 18, fontWeight: '700', color: colors.primary, marginTop: 4 },
  hint: { color: colors.textMuted, marginTop: spacing.sm, fontSize: 14, lineHeight: 20 },
});
