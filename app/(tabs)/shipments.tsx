import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchEnvoisForClient } from '../../lib/supabaseApi';
import { isUuid } from '../../lib/uuid';
import { colors, spacing, typography } from '../../constants/theme';
import type { Envoi } from '../../types';

const STATUS_LABEL: Record<string, string> = {
  en_attente: 'En attente',
  accepte: 'Accepté',
  pris_en_charge: 'Pris en charge',
  en_transit: 'En transit',
  livre: 'Livré',
  refuse: 'Refusé',
  annule: 'Annulé',
};

export default function ShipmentsScreen() {
  const { user, listEnvoisLocal, dataRevision } = useAuth();
  const [remote, setRemote] = useState<Envoi[]>([]);

  useFocusEffect(
    useCallback(() => {
      void dataRevision;
      if (isSupabaseConfigured && user?.id && isUuid(user.id)) {
        fetchEnvoisForClient(user.id).then(setRemote);
      }
    }, [user, dataRevision])
  );

  const envois =
    isSupabaseConfigured && isUuid(user?.id) ? remote : listEnvoisLocal();

  function renderItem({ item }: { item: Envoi }) {
    return (
      <PrimaryButton
        title={`${STATUS_LABEL[item.status] ?? item.status} · ${item.prixEstimeFcfa} FCFA`}
        variant="outline"
        onPress={() => router.push(`/shipment/${item.id}`)}
        style={{ marginBottom: spacing.sm }}
      />
    );
  }

  return (
    <Screen>
      <Text style={[typography.subtitle, styles.heading]}>Mes envois</Text>
      <Text style={styles.sub}>
        {isSupabaseConfigured && isUuid(user?.id)
          ? 'Historique synchronisé avec Supabase.'
          : 'Historique local (mode démo sans compte UUID).'}
      </Text>
      <FlatList
        data={envois}
        keyExtractor={(e) => e.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <Text style={styles.empty}>Aucun envoi pour le moment. Créez-en depuis l’accueil.</Text>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { color: colors.text, marginBottom: spacing.xs },
  sub: { color: colors.textMuted, marginBottom: spacing.md },
  empty: { color: colors.textMuted },
});
