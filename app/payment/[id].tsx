import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { TextField } from '../../components/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { runMobileMoneyPayment } from '../../lib/payments';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  fetchEnvoiById,
  fetchPaiementByEnvoiId,
  insertPaiementEscrow,
} from '../../lib/supabaseApi';
import { isUuid } from '../../lib/uuid';

export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [phone, setPhone] = useState('+221 ');
  const [provider, setProvider] = useState<'wave' | 'orange_money'>('wave');
  const [loading, setLoading] = useState(false);
  const [escrow, setEscrow] = useState(false);
  const [amountFcfa, setAmountFcfa] = useState(50000);
  const [paiementStatus, setPaiementStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !id || !isUuid(id)) return;
    let cancelled = false;
    (async () => {
      const envoi = await fetchEnvoiById(id);
      if (cancelled || !envoi) return;
      setAmountFcfa(envoi.prixEstimeFcfa || 50000);
      const pay = await fetchPaiementByEnvoiId(id);
      if (pay) {
        setPaiementStatus(pay.status);
        if (pay.status === 'escrow' || pay.status === 'libere') setEscrow(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function pay() {
    if (!id) return;
    setLoading(true);
    const res = await runMobileMoneyPayment({
      amountFcfa,
      phone,
      provider,
      envoiId: isUuid(id) ? id : undefined,
    });
    setLoading(false);
    if (!res.success) {
      Alert.alert('Erreur', res.message);
      return;
    }
    if (isSupabaseConfigured && isUuid(id)) {
      const ins = await insertPaiementEscrow(
        id,
        amountFcfa,
        provider,
        res.externalRef ?? res.transactionId
      );
      if (ins.error) {
        Alert.alert('Paiement OK, enregistrement DB', ins.error);
      }
    }
    setEscrow(true);
    setPaiementStatus('escrow');
    Alert.alert('Paiement', res.message);
  }

  return (
    <ScrollView contentContainerStyle={styles.pad} style={{ backgroundColor: colors.background }}>
      <Text style={[typography.title, styles.title]}>Paiement sécurisé</Text>
      <Text style={styles.sub}>
        Envoi {id} — {amountFcfa.toLocaleString('fr-FR')} FCFA — fonds en escrow jusqu’à livraison
        confirmée.
      </Text>
      {paiementStatus ? (
        <Text style={styles.badge}>Statut en base : {paiementStatus}</Text>
      ) : null}
      <View style={styles.row}>
        <PrimaryButton
          title="Wave"
          variant={provider === 'wave' ? 'primary' : 'outline'}
          onPress={() => setProvider('wave')}
          style={{ flex: 1 }}
        />
        <PrimaryButton
          title="Orange Money"
          variant={provider === 'orange_money' ? 'primary' : 'outline'}
          onPress={() => setProvider('orange_money')}
          style={{ flex: 1 }}
        />
      </View>
      <TextField label="Téléphone Mobile Money" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <PrimaryButton title="Payer" onPress={pay} loading={loading} variant="accent" />
      {escrow ? (
        <View style={styles.ok}>
          <Text style={styles.okText}>Statut : ESCROW — libération après livraison.</Text>
          <PrimaryButton title="Retour au suivi" onPress={() => router.replace(`/shipment/${id}`)} />
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  title: { color: colors.text },
  sub: { color: colors.textMuted, marginVertical: spacing.md, lineHeight: 22 },
  badge: { color: colors.textMuted, marginBottom: spacing.sm, fontSize: 13 },
  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  ok: { marginTop: spacing.lg, gap: spacing.sm },
  okText: { color: colors.success, fontWeight: '700', marginBottom: spacing.sm },
});
