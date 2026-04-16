import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { DEMO_TRAJETS, sortTrajetsProFirst } from '../../lib/demoStore';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchEnvoisForClient } from '../../lib/supabaseApi';
import { isUuid } from '../../lib/uuid';
import { colors, radius, spacing, typography } from '../../constants/theme';
import type { Envoi, Trajet } from '../../types';

const STATUS_LABEL: Record<string, string> = {
  en_attente: 'En attente',
  accepte: 'Accepté',
  pris_en_charge: 'Pris en charge',
  en_transit: 'En transit',
  livre: 'Livré',
  refuse: 'Refusé',
  annule: 'Annulé',
};

export default function HomeScreen() {
  const { user, carrierSubscriptionActive, canPublishTrip, listEnvoisLocal, dataRevision } =
    useAuth();
  const isCarrier = user?.role === 'transporteur';
  const [remoteEnvois, setRemoteEnvois] = useState<Envoi[]>([]);

  useFocusEffect(
    useCallback(() => {
      void dataRevision;
      if (isSupabaseConfigured && user?.id && isUuid(user.id)) {
        fetchEnvoisForClient(user.id).then(setRemoteEnvois);
      }
    }, [user, dataRevision])
  );

  const allEnvois = useMemo(() => {
    void dataRevision;
    if (isSupabaseConfigured && isUuid(user?.id)) return remoteEnvois;
    return listEnvoisLocal();
  }, [user?.id, remoteEnvois, listEnvoisLocal, dataRevision]);

  const derniers = useMemo(() => allEnvois.slice(0, 3), [allEnvois]);

  const suggestions = useMemo(() => sortTrajetsProFirst(DEMO_TRAJETS).slice(0, 3), []);

  function renderSuggestion({ item }: { item: Trajet }) {
    return (
      <View style={styles.suggestCard}>
        <Text style={styles.suggestRoute} numberOfLines={1}>
          {item.depart} → {item.destination}
        </Text>
        <Text style={styles.suggestMeta}>
          {item.carrierName} · {item.dateDepart}
        </Text>
        <PrimaryButton
          title="Voir"
          variant="outline"
          onPress={() => router.push('/search')}
          style={{ marginTop: spacing.sm }}
        />
      </View>
    );
  }

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <Text style={styles.badge}>SamaGP</Text>
        <Text style={[typography.title, styles.title]}>
          Bonjour{user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''} 👋
        </Text>
        <Text style={styles.sub}>
          Envoyez ou transportez des bagages entre le Sénégal et l’international.
        </Text>
      </View>

      <PrimaryButton
        title="Envoyer un colis"
        onPress={() => router.push('/shipment/new')}
        variant="accent"
        style={styles.mainCta}
      />

      <Text style={styles.section}>Derniers envois</Text>
      {derniers.length === 0 ? (
        <Text style={styles.muted}>Aucun envoi récent. Créez votre premier colis ci-dessus.</Text>
      ) : (
        <>
          {derniers.map((e) => (
            <PrimaryButton
              key={e.id}
              title={`${STATUS_LABEL[e.status] ?? e.status} · ${e.prixEstimeFcfa} FCFA`}
              variant="outline"
              onPress={() => router.push(`/shipment/${e.id}`)}
              style={{ marginBottom: spacing.sm }}
            />
          ))}
          <PrimaryButton
            title="Voir tout (Mes envois)"
            variant="outline"
            onPress={() => router.push('/shipments')}
          />
        </>
      )}

      <Text style={[styles.section, { marginTop: spacing.lg }]}>Suggestions de trajets</Text>
      <Text style={styles.muted}>Exemples — ouvrez Recherche pour les trajets réels.</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.suggestList}
      >
        {suggestions.map((item) => (
          <View key={item.id}>{renderSuggestion({ item })}</View>
        ))}
      </ScrollView>

      <PrimaryButton
        title="Rechercher un transporteur"
        onPress={() => router.push('/search')}
        style={{ marginTop: spacing.md }}
      />

      {isCarrier ? (
        <>
          <Text style={[styles.section, { marginTop: spacing.lg }]}>Espace transporteur</Text>
          <PrimaryButton title="Tableau de bord" onPress={() => router.push('/carrier')} />
          <PrimaryButton
            title={
              !carrierSubscriptionActive
                ? 'Activer l’abonnement'
                : canPublishTrip
                  ? 'Publier un trajet'
                  : 'Limite atteinte — passer Pro'
            }
            onPress={() => {
              if (carrierSubscriptionActive && canPublishTrip) {
                router.push('/trip/new');
              } else {
                router.push({ pathname: '/subscription', params: { reason: 'activate' } });
              }
            }}
            variant="accent"
            style={{ marginTop: spacing.sm }}
          />
          {(!carrierSubscriptionActive || !canPublishTrip) ? (
            <Text style={styles.hint}>
              Basic (15k) ou Pro (30k) FCFA/mois — Pro : priorité recherche & trajets illimités.
            </Text>
          ) : null}
        </>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Escrow & Mobile Money</Text>
        <Text style={styles.cardBody}>
          Paiement bloqué jusqu’à livraison confirmée (Wave / Orange Money — mock).
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    alignSelf: 'flex-start',
    color: colors.accentDark,
    fontWeight: '800',
    marginBottom: spacing.sm,
    letterSpacing: 1,
  },
  title: { color: colors.text },
  sub: { color: colors.textMuted, marginTop: spacing.sm, lineHeight: 22, fontSize: 15 },
  mainCta: {
    minHeight: 52,
    marginBottom: spacing.lg,
  },
  section: {
    ...typography.subtitle,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  muted: { color: colors.textMuted, marginBottom: spacing.sm, lineHeight: 20 },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs, marginBottom: spacing.md },
  suggestList: { gap: spacing.sm, paddingVertical: spacing.sm },
  suggestCard: {
    width: 220,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  suggestRoute: { fontWeight: '700', color: colors.text },
  suggestMeta: { color: colors.textMuted, marginTop: spacing.xs, fontSize: 13 },
  card: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.overlay,
    borderRadius: radius.md,
  },
  cardTitle: { fontWeight: '700', color: colors.primary, marginBottom: spacing.xs },
  cardBody: { color: colors.textMuted, lineHeight: 20 },
});
