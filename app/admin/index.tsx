import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../constants/theme';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  fetchAdminAbonnements,
  fetchAdminPaiements,
  fetchAdminTransporteurs,
  fetchAdminUsers,
  setTransporteurIdentityVerified,
  setUserSuspended,
  type AdminAbonnementRow,
  type AdminPaiementRow,
  type AdminTransporteurRow,
  type AdminUserRow,
} from '../../lib/supabaseApi';

export default function AdminScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [carriers, setCarriers] = useState<AdminTransporteurRow[]>([]);
  const [subs, setSubs] = useState<AdminAbonnementRow[]>([]);
  const [tx, setTx] = useState<AdminPaiementRow[]>([]);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [u, c, s, p] = await Promise.all([
      fetchAdminUsers(),
      fetchAdminTransporteurs(),
      fetchAdminAbonnements(),
      fetchAdminPaiements(),
    ]);
    setUsers(u);
    setCarriers(c);
    setSubs(s);
    setTx(p);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') void load();
  }, [user?.role, load]);

  if (user?.role !== 'admin') {
    return (
      <View style={styles.center}>
        <Text>Accès réservé aux administrateurs.</Text>
      </View>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Configurez EXPO_PUBLIC_SUPABASE_* pour charger les données admin.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Text style={[typography.title, styles.title]}>Administration</Text>
      <Text style={styles.intro}>Données Supabase (rôle admin requis côté RLS).</Text>
      <PrimaryButton title="Rafraîchir" variant="outline" onPress={() => void load()} />

      {loading ? (
        <ActivityIndicator style={{ marginTop: spacing.md }} color={colors.primary} />
      ) : null}

      <Text style={styles.section}>Utilisateurs</Text>
      {users.map((u) => (
        <View key={u.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {u.full_name ?? '—'} · {u.phone ?? '—'} · {u.role}
          </Text>
          <PrimaryButton
            title={u.suspended ? 'Réactiver' : 'Suspendre le compte'}
            variant="outline"
            onPress={async () => {
              const next = !u.suspended;
              const { error } = await setUserSuspended(u.id, next);
              if (error) Alert.alert('Erreur', error);
              else void load();
            }}
          />
        </View>
      ))}

      <Text style={styles.section}>Transporteurs</Text>
      {carriers.map((c) => (
        <View key={c.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {c.fullName || c.userId}
            {c.identityVerified ? ' · identité vérifiée' : ''}
          </Text>
          {!c.identityVerified ? (
            <PrimaryButton
              title="Marquer identité vérifiée"
              variant="outline"
              onPress={async () => {
                const { error } = await setTransporteurIdentityVerified(c.id, true);
                if (error) Alert.alert('Erreur', error);
                else void load();
              }}
            />
          ) : null}
        </View>
      ))}

      <Text style={styles.section}>Abonnements</Text>
      {subs.map((s) => (
        <View key={s.id} style={styles.card}>
          <Text style={styles.cardBody}>
            {s.planType ?? '—'} · {s.amountFcfa.toLocaleString('fr-FR')} FCFA
          </Text>
          <Text style={styles.meta}>
            {s.status} · fin {s.endsAt ? new Date(s.endsAt).toLocaleDateString('fr-FR') : '—'}
          </Text>
        </View>
      ))}

      <Text style={styles.section}>Paiements (escrow)</Text>
      {tx.map((t) => (
        <View key={t.id} style={styles.card}>
          <Text style={styles.cardBody}>
            {t.amountFcfa.toLocaleString('fr-FR')} FCFA · {t.provider} · envoi {t.envoiId.slice(0, 8)}…
          </Text>
          <Text style={styles.meta}>
            {t.status} · {new Date(t.createdAt).toLocaleString('fr-FR')}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.md },
  muted: { color: colors.textMuted, textAlign: 'center' },
  pad: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text, marginBottom: spacing.xs },
  intro: { color: colors.textMuted, marginBottom: spacing.md, fontSize: 13 },
  section: { fontWeight: '800', color: colors.primary, marginTop: spacing.md, marginBottom: spacing.sm },
  card: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  cardTitle: { fontWeight: '700', marginBottom: spacing.sm },
  cardBody: { color: colors.text },
  meta: { color: colors.textMuted, marginTop: spacing.xs, fontSize: 12 },
});
