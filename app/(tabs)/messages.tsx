import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  fetchConversationInboxRows,
  type ConversationInboxRow,
} from '../../lib/supabaseApi';
import { isUuid } from '../../lib/uuid';
import { colors, radius, spacing, typography } from '../../constants/theme';

const STATUS_LABEL: Record<string, string> = {
  en_attente: 'En attente',
  accepte: 'Accepté',
  pris_en_charge: 'Pris en charge',
  en_transit: 'En transit',
  livre: 'Livré',
  refuse: 'Refusé',
  annule: 'Annulé',
};

export default function MessagesTabScreen() {
  const { user, dataRevision } = useAuth();
  const [rows, setRows] = useState<ConversationInboxRow[]>([]);

  useFocusEffect(
    useCallback(() => {
      void dataRevision;
      if (!user?.id) {
        setRows([]);
        return;
      }
      if (isSupabaseConfigured && isUuid(user.id)) {
        fetchConversationInboxRows(user.id, user.role).then(setRows);
      } else {
        setRows([]);
      }
    }, [user, dataRevision])
  );

  function renderItem({ item }: { item: ConversationInboxRow }) {
    const route = [item.departSouhaite, item.destinationSouhaite].filter(Boolean).join(' → ');
    return (
      <View style={styles.card}>
        <Text style={styles.route} numberOfLines={1}>
          {route || 'Envoi'}
        </Text>
        <Text style={styles.meta}>
          {STATUS_LABEL[item.status] ?? item.status} · {item.prixEstimeFcfa.toLocaleString('fr-FR')}{' '}
          FCFA
        </Text>
        {item.lastMessageBody ? (
          <Text style={styles.preview} numberOfLines={2}>
            {item.lastMessageBody}
          </Text>
        ) : (
          <Text style={styles.previewMuted}>Aucun message — ouvrez la discussion</Text>
        )}
        <PrimaryButton
          title="Ouvrir le chat"
          variant="outline"
          onPress={() => router.push(`/chat/${item.envoiId}`)}
          style={{ marginTop: spacing.sm }}
        />
      </View>
    );
  }

  return (
    <Screen>
      <Text style={[typography.subtitle, styles.heading]}>Messages</Text>
      <Text style={styles.sub}>
        {isSupabaseConfigured && isUuid(user?.id)
          ? 'Discussions liées à vos envois.'
          : 'Connectez-vous avec un compte Supabase (UUID) pour synchroniser les messages.'}
      </Text>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.envoiId}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Aucune conversation pour le moment. Les envois créés apparaîtront ici.
          </Text>
        }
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
  meta: { color: colors.textMuted, marginTop: spacing.xs, fontSize: 13 },
  preview: { color: colors.text, marginTop: spacing.sm, fontSize: 14 },
  previewMuted: { color: colors.textMuted, marginTop: spacing.sm, fontSize: 14, fontStyle: 'italic' },
  empty: { color: colors.textMuted },
});
