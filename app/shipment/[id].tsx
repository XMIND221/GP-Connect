import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing, typography } from '../../constants/theme';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  fetchEnvoiById,
  insertAvis,
  resolveTransporteurIdForEnvoi,
  updateEnvoiProofPhoto,
  type EnvoiProofKind,
} from '../../lib/supabaseApi';
import { uploadImageToBucket } from '../../lib/supabaseUpload';
import { isUuid } from '../../lib/uuid';
import type { Envoi, EnvoiStatus } from '../../types';

const FLOW: EnvoiStatus[] = [
  'en_attente',
  'accepte',
  'pris_en_charge',
  'en_transit',
  'livre',
];

const LABELS: Record<EnvoiStatus, string> = {
  en_attente: 'En attente',
  accepte: 'Accepté',
  pris_en_charge: 'Pris en charge',
  en_transit: 'En transit',
  livre: 'Livré',
  refuse: 'Refusé',
  annule: 'Annulé',
};

export default function ShipmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, listEnvoisLocal, updateEnvoiStatusLocal, dataRevision, refreshRemoteData } =
    useAuth();
  const [remote, setRemote] = useState<Envoi | null>(null);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [noteText, setNoteText] = useState('5');
  const [commentText, setCommentText] = useState('');

  const localEnvoi = useMemo(() => {
    void dataRevision;
    return listEnvoisLocal().find((e) => e.id === id);
  }, [id, listEnvoisLocal, dataRevision]);

  useEffect(() => {
    if (!isSupabaseConfigured || !id || !isUuid(id)) return;
    let cancelled = false;
    fetchEnvoiById(id).then((e) => {
      if (!cancelled) setRemote(e);
    });
    return () => {
      cancelled = true;
    };
  }, [id, dataRevision]);

  const envoi = isSupabaseConfigured && isUuid(id) ? remote ?? localEnvoi : localEnvoi;

  const [proofDepot, setProofDepot] = useState<string | undefined>();
  const [proofRec, setProofRec] = useState<string | undefined>();
  const [proofLiv, setProofLiv] = useState<string | undefined>();

  useEffect(() => {
    if (!envoi) return;
    setProofDepot(envoi.photoDepotUrl);
    setProofRec(envoi.photoReceptionUrl);
    setProofLiv(envoi.photoLivraisonUrl);
  }, [envoi]);

  async function snap(kind: EnvoiProofKind) {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) {
      Alert.alert('Permission caméra requise');
      return;
    }
    const r = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (r.canceled || !r.assets[0]) return;
    const uri = r.assets[0].uri;

    if (!envoi) return;
    if (isSupabaseConfigured && isUuid(envoi.id)) {
      const path = `${envoi.clientId}/${envoi.id}/proof-${kind}-${Date.now()}.jpg`;
      const up = await uploadImageToBucket('bagages', path, uri);
      if (!up.url) {
        Alert.alert('Upload', up.error ?? 'Échec envoi photo.');
        return;
      }
      const { error } = await updateEnvoiProofPhoto(envoi.id, kind, up.url);
      if (error) {
        Alert.alert('Supabase', error);
        return;
      }
      refreshRemoteData();
      if (kind === 'depot') setProofDepot(up.url);
      if (kind === 'reception') setProofRec(up.url);
      if (kind === 'livraison') setProofLiv(up.url);
      return;
    }

    if (kind === 'depot') setProofDepot(uri);
    if (kind === 'reception') setProofRec(uri);
    if (kind === 'livraison') setProofLiv(uri);
  }

  if (!envoi) {
    return (
      <View style={styles.center}>
        <Text>Chargement ou envoi introuvable.</Text>
      </View>
    );
  }

  const idx = FLOW.indexOf(envoi.status as EnvoiStatus);
  const canAdvance = idx >= 0 && idx < FLOW.length - 1;

  async function submitAvis() {
    if (!envoi || !user?.id) return;
    const n = parseInt(noteText, 10);
    if (!Number.isFinite(n) || n < 1 || n > 5) {
      Alert.alert('Note', 'Indiquez une note entre 1 et 5.');
      return;
    }
    const tid = await resolveTransporteurIdForEnvoi(envoi);
    if (!tid) {
      Alert.alert(
        'Avis',
        'Aucun transporteur assigné à cet envoi pour le moment. Réessayez après la réservation.'
      );
      return;
    }
    const { error } = await insertAvis(envoi.id, user.id, tid, n, commentText.trim() || undefined);
    if (error) {
      Alert.alert('Avis', error);
      return;
    }
    setRatingOpen(false);
    Alert.alert('Merci', 'Votre avis a été enregistré.');
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll} style={{ backgroundColor: colors.background }}>
      <Text style={[typography.title, styles.title]}>Suivi colis</Text>
      <Text style={styles.meta}>Réf. {envoi.id}</Text>
      <View style={styles.steps}>
        {FLOW.map((s, i) => (
          <View key={s} style={styles.stepRow}>
            <View style={[styles.dot, i <= idx ? styles.dotOn : styles.dotOff]} />
            <Text style={styles.stepLabel}>{LABELS[s]}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.section}>Preuves (stockées sur Supabase Storage)</Text>
      <PrimaryButton
        title={proofDepot ? 'Photo dépôt ✓' : '📸 Photo dépôt'}
        variant="outline"
        onPress={() => snap('depot')}
      />
      {proofDepot ? (
        <Image source={{ uri: proofDepot }} style={styles.thumb} accessibilityLabel="Preuve dépôt" />
      ) : null}
      <PrimaryButton
        title={proofRec ? 'Photo réception ✓' : '📸 Photo réception'}
        variant="outline"
        onPress={() => snap('reception')}
        style={{ marginTop: spacing.sm }}
      />
      {proofRec ? (
        <Image source={{ uri: proofRec }} style={styles.thumb} accessibilityLabel="Preuve réception" />
      ) : null}
      <PrimaryButton
        title={proofLiv ? 'Photo livraison ✓' : '📸 Photo livraison'}
        variant="outline"
        onPress={() => snap('livraison')}
        style={{ marginTop: spacing.sm }}
      />
      {proofLiv ? (
        <Image source={{ uri: proofLiv }} style={styles.thumb} accessibilityLabel="Preuve livraison" />
      ) : null}

      <PrimaryButton
        title="💬 Ouvrir le chat"
        variant="accent"
        onPress={() => router.push(`/chat/${envoi.id}`)}
        style={{ marginTop: spacing.lg }}
      />
      <PrimaryButton
        title="💳 Paiement / escrow"
        onPress={() => router.push(`/payment/${envoi.id}`)}
        style={{ marginTop: spacing.sm }}
      />

      {canAdvance ? (
        <PrimaryButton
          title={`Avancer → ${LABELS[FLOW[idx + 1]]}`}
          onPress={() => updateEnvoiStatusLocal(envoi.id, FLOW[idx + 1])}
          style={{ marginTop: spacing.lg }}
        />
      ) : null}

      {envoi.status === 'livre' ? (
        <PrimaryButton
          title="⭐ Laisser un avis"
          variant="outline"
          onPress={() => setRatingOpen(true)}
          style={{ marginTop: spacing.md }}
        />
      ) : null}

      <Modal visible={ratingOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Votre avis</Text>
            <Text style={styles.modalLabel}>Note (1 à 5)</Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="number-pad"
              value={noteText}
              onChangeText={setNoteText}
              maxLength={1}
            />
            <Text style={styles.modalLabel}>Commentaire (optionnel)</Text>
            <TextInput
              style={[styles.modalInput, styles.modalMultiline]}
              value={commentText}
              onChangeText={setCommentText}
              multiline
            />
            <PrimaryButton title="Envoyer" onPress={submitAvis} />
            <PrimaryButton
              title="Fermer"
              variant="outline"
              onPress={() => setRatingOpen(false)}
              style={{ marginTop: spacing.sm }}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: spacing.md },
  scroll: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text },
  meta: { color: colors.textMuted, marginBottom: spacing.md },
  steps: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  stepRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: spacing.sm },
  dotOn: { backgroundColor: colors.success },
  dotOff: { backgroundColor: colors.border },
  stepLabel: { color: colors.text },
  section: { fontWeight: '700', marginBottom: spacing.sm, color: colors.primary },
  thumb: {
    width: '100%',
    height: 160,
    borderRadius: radius.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    resizeMode: 'cover',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: { fontWeight: '800', fontSize: 18, color: colors.text, marginBottom: spacing.md },
  modalLabel: { color: colors.textMuted, marginBottom: spacing.xs },
  modalInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    color: colors.text,
    marginBottom: spacing.md,
  },
  modalMultiline: { minHeight: 80, textAlignVertical: 'top' },
});
