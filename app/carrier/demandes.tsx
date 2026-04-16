import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../constants/theme';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchPendingEnvoisForCarrier, fetchTransporteurIdForUser } from '../../lib/supabaseApi';
import { isUuid } from '../../lib/uuid';
import type { Envoi } from '../../types';

export default function CarrierDemandesScreen() {
  const { ready, user, carrierSubscriptionActive, updateEnvoiStatusLocal, dataRevision } =
    useAuth();
  const [rows, setRows] = useState<Envoi[]>([]);

  useFocusEffect(
    useCallback(() => {
      void dataRevision;
      if (!ready || user?.role !== 'transporteur') return;
      if (!carrierSubscriptionActive) {
        router.replace({ pathname: '/subscription', params: { reason: 'activate' } });
        return;
      }
      if (!isSupabaseConfigured || !user?.id || !isUuid(user.id)) {
        setRows([]);
        return;
      }
      (async () => {
        const tid = await fetchTransporteurIdForUser(user.id);
        if (!tid) {
          setRows([]);
          return;
        }
        const list = await fetchPendingEnvoisForCarrier(tid);
        setRows(list);
      })();
    }, [ready, user, carrierSubscriptionActive, dataRevision])
  );

  function accept(e: Envoi) {
    Alert.alert('Accepter', 'Confirmer la réservation de cet envoi ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Accepter',
        onPress: () => updateEnvoiStatusLocal(e.id, 'accepte'),
      },
    ]);
  }

  function refuse(e: Envoi) {
    Alert.alert('Refuser', 'Refuser cette demande ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Refuser',
        style: 'destructive',
        onPress: () => updateEnvoiStatusLocal(e.id, 'refuse'),
      },
    ]);
  }

  if (user?.role !== 'transporteur') {
    return (
      <Screen>
        <Text style={{ color: colors.text }}>Espace réservé aux transporteurs.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={[typography.subtitle, styles.heading]}>Demandes en attente</Text>
      <Text style={styles.sub}>
        {isSupabaseConfigured && isUuid(user?.id)
          ? 'Réservations sur vos trajets publiés.'
          : 'Configurez Supabase pour synchroniser les demandes.'}
      </Text>
      <FlatList
        data={rows}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.route}>
              {item.departSouhaite ?? '—'} → {item.destinationSouhaite ?? '—'}
            </Text>
            <Text style={styles.meta}>
              {item.poidsTotalKg} kg · {item.prixEstimeFcfa.toLocaleString('fr-FR')} FCFA
            </Text>
            <PrimaryButton
              title="Livraison / suivi"
              variant="outline"
              onPress={() => router.push(`/shipment/${item.id}`)}
              style={{ marginTop: spacing.sm }}
            />
            <View style={styles.row}>
              <PrimaryButton title="Accepter" onPress={() => accept(item)} style={{ flex: 1 }} />
              <PrimaryButton
                title="Refuser"
                variant="outline"
                onPress={() => refuse(item)}
                style={{ flex: 1, marginLeft: spacing.sm }}
              />
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>Aucune demande en attente pour le moment.</Text>
        }
        contentContainerStyle={{ paddingBottom: spacing.xl }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { color: colors.text, marginBottom: spacing.xs },
  sub: { color: colors.textMuted, marginBottom: spacing.md },
  card: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  route: { fontWeight: '700', color: colors.text, fontSize: 16 },
  meta: { color: colors.textMuted, marginTop: spacing.xs },
  row: { flexDirection: 'row', marginTop: spacing.md },
  empty: { color: colors.textMuted },
});
