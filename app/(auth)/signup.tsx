import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { isDemoAuth } from '../../lib/config';
import { colors, spacing, typography } from '../../constants/theme';
import type { UserRole } from '../../types';

const ROLES: { key: UserRole; label: string }[] = [
  { key: 'client', label: 'Client (envoi bagages)' },
  { key: 'transporteur', label: 'Transporteur (GP)' },
];

export default function SignupScreen() {
  const { signUp, verifyOtp } = useAuth();
  const demoAuth = isDemoAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+221 ');
  const [country, setCountry] = useState('SN');
  const [role, setRole] = useState<UserRole>('client');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function goOtp() {
    if (!fullName.trim()) {
      setErr('Indiquez votre nom.');
      return;
    }
    setErr('');
    setLoading(true);
    /** Un seul envoi SMS : signUp appelle déjà signInWithOtp côté Supabase. */
    const r = await signUp(phone, fullName.trim(), country, role);
    setLoading(false);
    if (r.error) setErr(r.error);
    else setStep('otp');
  }

  async function confirm() {
    setErr('');
    setLoading(true);
    const r = await verifyOtp(phone, code);
    setLoading(false);
    if (r.error) setErr(r.error);
    else router.replace('/');
  }

  return (
    <Screen scroll>
      <Text style={[typography.title, styles.title]}>Créer un compte</Text>
      <Text style={styles.hint}>
        Téléphone au format international (ex. +221771234567).
        {demoAuth
          ? ' Mode démo : pas de SMS — utilisez le code 123456 à l’étape suivante.'
          : ' Vous recevrez un SMS avec un code à 6 chiffres (voir docs/SMS_REAL.md si ça échoue).'}
      </Text>
      {step === 'form' ? (
        <>
          <TextField label="Nom complet" value={fullName} onChangeText={setFullName} />
          <TextField
            label="Téléphone"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
          <TextField label="Pays (code)" value={country} onChangeText={setCountry} maxLength={2} />
          <Text style={styles.label}>Je suis</Text>
          <View style={styles.roles}>
            {ROLES.map((r) => (
              <PrimaryButton
                key={r.key}
                title={r.label}
                variant={role === r.key ? 'primary' : 'outline'}
                onPress={() => setRole(r.key)}
                style={{ marginBottom: spacing.sm }}
              />
            ))}
          </View>
          {err ? <Text style={styles.err}>{err}</Text> : null}
          <PrimaryButton title="Continuer" onPress={goOtp} loading={loading} />
        </>
      ) : (
        <>
          <Text style={styles.sub}>
            {demoAuth ? 'Saisissez le code (démo : 123456)' : 'Saisissez le code reçu par SMS'}
          </Text>
          <TextField label="Code OTP" keyboardType="number-pad" value={code} onChangeText={setCode} />
          {err ? <Text style={styles.err}>{err}</Text> : null}
          <PrimaryButton title="Valider" onPress={confirm} loading={loading} />
        </>
      )}
      <View style={styles.footer}>
        <Text style={styles.muted}>Déjà un compte ? </Text>
        <Pressable onPress={() => router.push('/login')}>
          <Text style={styles.link}>Connexion</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, marginBottom: spacing.sm },
  hint: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  label: { fontWeight: '600', marginBottom: spacing.sm, color: colors.text },
  roles: { marginBottom: spacing.md },
  sub: { color: colors.textMuted, marginBottom: spacing.md },
  err: { color: colors.danger, marginBottom: spacing.sm },
  footer: { flexDirection: 'row', marginTop: spacing.xl, justifyContent: 'center' },
  muted: { color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '700' },
});
