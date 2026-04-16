import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { colors, spacing, typography } from '../../constants/theme';
import { BASIC_MAX_TRIPS_PER_MONTH } from '../../lib/plans';
import { ensureTransporteurRow, insertTrajet } from '../../lib/supabaseApi';
import { isSupabaseConfigured } from '../../lib/supabase';
import { isUuid } from '../../lib/uuid';

export default function NewTripScreen() {
  const {
    ready,
    user,
    carrierSubscriptionActive,
    canPublishTrip,
    carrierSubscription,
    recordTripPublished,
  } = useAuth();
  const [depart, setDepart] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [kg, setKg] = useState('20');
  const [price, setPrice] = useState('4000');

  useEffect(() => {
    if (!ready || user?.role !== 'transporteur') return;
    if (!carrierSubscriptionActive) {
      router.replace({ pathname: '/subscription', params: { reason: 'activate' } });
    }
  }, [ready, user?.role, carrierSubscriptionActive]);

  async function publish() {
    if (!carrierSubscriptionActive) {
      router.replace({ pathname: '/subscription', params: { reason: 'activate' } });
      return;
    }
    if (!canPublishTrip) {
      if (carrierSubscription.plan === 'basic') {
        Alert.alert(
          'Limite Basic atteinte',
          `Vous avez publié ${BASIC_MAX_TRIPS_PER_MONTH} trajets ce mois. Passez au plan Pro pour des trajets illimités.`,
          [
            { text: 'OK', onPress: () => router.push('/subscription') },
          ]
        );
      } else {
        Alert.alert('Abonnement', 'Renouvelez votre abonnement pour publier.');
      }
      return;
    }
    if (!depart || !destination || !date) {
      Alert.alert('Champs manquants');
      return;
    }
    if (isSupabaseConfigured && user?.id && isUuid(user.id)) {
      const tid = await ensureTransporteurRow(user.id);
      if (tid) {
        const { error } = await insertTrajet(tid, {
          depart,
          destination,
          dateDepart: date,
          kgDisponibles: parseFloat(kg) || 0,
          prixParKgFcfa: parseInt(price, 10) || 0,
        });
        if (error) {
          Alert.alert('Erreur', error);
          return;
        }
      }
    }
    await recordTripPublished();
    Alert.alert(
      'Trajet publié',
      isSupabaseConfigured
        ? 'Trajet enregistré dans Supabase. Compteur mis à jour.'
        : 'Mode hors ligne — données locales uniquement.'
    );
    router.back();
  }

  if (user?.role !== 'transporteur') {
    return (
      <ScrollView contentContainerStyle={styles.pad}>
        <Text style={{ fontSize: 16, color: colors.text }}>
          Réservé aux comptes transporteur.
        </Text>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.pad}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <Text style={[typography.subtitle, { color: colors.text, marginBottom: spacing.md }]}>
        Publier un trajet
      </Text>
      {!carrierSubscriptionActive ? (
        <Text style={styles.warn}>
          Redirection vers l’abonnement…
        </Text>
      ) : !canPublishTrip ? (
        <Text style={styles.warn}>
          Publication temporairement indisponible (limite ou abonnement).
        </Text>
      ) : null}
      <TextField label="Départ" value={depart} onChangeText={setDepart} />
      <TextField label="Destination" value={destination} onChangeText={setDestination} />
      <TextField label="Date (AAAA-MM-JJ)" value={date} onChangeText={setDate} />
      <TextField label="Kg disponibles" value={kg} onChangeText={setKg} keyboardType="decimal-pad" />
      <TextField
        label="Prix / kg (FCFA)"
        value={price}
        onChangeText={setPrice}
        keyboardType="number-pad"
      />
      <PrimaryButton title="Publier" onPress={publish} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, paddingBottom: spacing.xl },
  warn: { color: colors.danger, marginBottom: spacing.md },
});
