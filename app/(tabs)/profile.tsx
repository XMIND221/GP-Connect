import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../constants/theme';
import { allowAdminPromotion } from '../../lib/config';
import { planLabel } from '../../lib/plans';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchEnvoisForClient } from '../../lib/supabaseApi';
import { isUuid } from '../../lib/uuid';

export default function ProfileScreen() {
  const {
    user,
    signOut,
    updateProfile,
    carrierSubscription,
    carrierSubscriptionActive,
    listEnvoisLocal,
    dataRevision,
  } = useAuth();
  const [name, setName] = useState(user?.fullName ?? '');
  const [country, setCountry] = useState(user?.country ?? 'SN');
  const [envoiCount, setEnvoiCount] = useState<number | null>(null);

  React.useEffect(() => {
    if (!user?.id || !isUuid(user.id) || !isSupabaseConfigured) {
      setEnvoiCount(listEnvoisLocal().length);
      return;
    }
    fetchEnvoisForClient(user.id).then((rows) => setEnvoiCount(rows.length));
  }, [user?.id, listEnvoisLocal, dataRevision]);

  const roleLabel = useMemo(() => {
    if (user?.role === 'transporteur') return 'Transporteur';
    if (user?.role === 'admin') return 'Administrateur';
    return 'Client';
  }, [user?.role]);

  async function save() {
    await updateProfile({ fullName: name, country });
    Alert.alert('Profil', 'Enregistré.');
  }

  return (
    <Screen scroll>
      <Text style={[typography.title, styles.title]}>Profil</Text>
      <TextField label="Nom" value={name} onChangeText={setName} />
      <TextField label="Pays" value={country} onChangeText={setCountry} maxLength={2} />
      <Text style={styles.meta}>
        Tél. {user?.phone} · {roleLabel}
      </Text>

      <View style={styles.box}>
        <Text style={styles.boxTitle}>Activité</Text>
        <Text style={styles.boxBody}>
          {envoiCount !== null ? `${envoiCount} envoi(s) enregistré(s).` : '—'}
        </Text>
        <PrimaryButton
          title="Mes envois"
          variant="outline"
          onPress={() => router.push('/shipments')}
        />
        <PrimaryButton
          title="Messages"
          variant="outline"
          onPress={() => router.push('/messages')}
          style={{ marginTop: spacing.sm }}
        />
      </View>
      {user?.verifiedTransporteur ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Identité vérifiée</Text>
        </View>
      ) : null}
      <PrimaryButton title="Enregistrer" onPress={save} />

      {user?.role === 'transporteur' ? (
        <View style={styles.box}>
          <Text style={styles.boxTitle}>Espace transporteur</Text>
          <Text style={styles.boxBody}>
            {carrierSubscriptionActive
              ? `Abonnement ${planLabel(carrierSubscription.plan)} — actif`
              : 'Aucun abonnement actif — requis pour publier des trajets et traiter les demandes.'}
          </Text>
          <PrimaryButton
            title="💳 Gérer l’abonnement (Basic / Pro)"
            variant="accent"
            onPress={() => router.push('/subscription')}
          />
          <PrimaryButton
            title="Tableau de bord transporteur"
            variant="outline"
            onPress={() => router.push('/carrier')}
            style={{ marginTop: spacing.sm }}
          />
          <PrimaryButton
            title="Demandes clients"
            variant="outline"
            onPress={() => router.push('/carrier/demandes')}
            style={{ marginTop: spacing.sm }}
          />
        </View>
      ) : (
        <View style={styles.box}>
          <Text style={styles.boxTitle}>Espace client</Text>
          <Text style={styles.boxBody}>
            Créez un envoi, suivez le colis et échangez avec le transporteur via Messages.
          </Text>
        </View>
      )}

      {allowAdminPromotion() ? (
        user?.role !== 'admin' ? (
          <PrimaryButton
            title="Mode admin (démo)"
            variant="outline"
            onPress={async () => {
              await updateProfile({ role: 'admin' });
              router.push('/admin');
            }}
            style={{ marginTop: spacing.md }}
          />
        ) : (
          <PrimaryButton
            title="Administration"
            variant="accent"
            onPress={() => router.push('/admin')}
            style={{ marginTop: spacing.md }}
          />
        )
      ) : user?.role === 'admin' ? (
        <PrimaryButton
          title="Administration"
          variant="accent"
          onPress={() => router.push('/admin')}
          style={{ marginTop: spacing.md }}
        />
      ) : null}
      <PrimaryButton
        title="Politique de confidentialité"
        variant="outline"
        onPress={() => router.push('/legal/privacy')}
        style={{ marginTop: spacing.md }}
      />
      <PrimaryButton title="Déconnexion" variant="outline" onPress={signOut} style={{ marginTop: spacing.lg }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, marginBottom: spacing.md },
  meta: { color: colors.textMuted, marginBottom: spacing.md },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.success + '22',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    marginBottom: spacing.md,
  },
  badgeText: { color: colors.success, fontWeight: '700' },
  box: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  boxTitle: { fontWeight: '700', color: colors.primary },
  boxBody: { color: colors.textMuted, marginBottom: spacing.sm },
});
