import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing, typography } from '../constants/theme';
import { isSupabaseConfigured } from '../lib/supabase';
import { ensureTransporteurRow } from '../lib/supabaseApi';
import { isUuid } from '../lib/uuid';
import type { UserRole } from '../types';

const slides = [
  {
    title: 'Envoyez vos bagages en toute confiance',
    text: 'Mettez en relation avec des transporteurs vérifiés entre le Sénégal et la diaspora.',
  },
  {
    title: 'Paiement sécurisé & suivi',
    text: 'Escrow Mobile Money : les fonds sont libérés après confirmation de livraison.',
  },
];

export default function OnboardingScreen() {
  const { completeOnboarding, updateProfile, user } = useAuth();
  const [step, setStep] = useState(0);

  async function finishWithRole(role: UserRole) {
    await updateProfile({ role });
    if (role === 'transporteur' && isSupabaseConfigured && user?.id && isUuid(user.id)) {
      await ensureTransporteurRow(user.id);
    }
    await completeOnboarding();
    router.replace('/(tabs)/home');
  }

  async function nextFromSlides() {
    if (step < slides.length - 1) {
      setStep(step + 1);
    } else {
      setStep(slides.length);
    }
  }

  if (step >= slides.length) {
    return (
      <Screen scroll>
        <View style={styles.hero}>
          <Text style={[typography.title, styles.title]}>Vous souhaitez…</Text>
          <Text style={styles.body}>
            Choisissez votre activité principale sur SamaGP. Vous pourrez la modifier plus tard dans
            le profil.
          </Text>
        </View>
        <PrimaryButton title="Envoyer un colis (client)" onPress={() => finishWithRole('client')} />
        <PrimaryButton
          title="Transporter des colis"
          variant="accent"
          onPress={() => finishWithRole('transporteur')}
          style={{ marginTop: spacing.sm }}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>🇸🇳 SamaGP</Text>
        </View>
        <Text style={[typography.title, styles.title]}>{slides[step].title}</Text>
        <Text style={styles.body}>{slides[step].text}</Text>
        <View style={styles.dots}>
          {slides.map((_, i) => (
            <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
          ))}
        </View>
      </View>
      <PrimaryButton title={step < slides.length - 1 ? 'Suivant' : 'Continuer'} onPress={nextFromSlides} />
      <PrimaryButton
        title="Passer"
        variant="outline"
        onPress={() => setStep(slides.length)}
        style={{ marginTop: spacing.sm }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.overlay,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    marginBottom: spacing.md,
  },
  badgeText: { fontWeight: '700', color: colors.primary },
  title: { color: colors.text, marginBottom: spacing.sm },
  body: { fontSize: 16, color: colors.textMuted, lineHeight: 24 },
  dots: { flexDirection: 'row', gap: 8, marginTop: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.accent, width: 24 },
});
