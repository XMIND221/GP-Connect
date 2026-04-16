import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { isDemoAuth } from '../../lib/config';
import { colors, spacing, typography } from '../../constants/theme';

export default function LoginScreen() {
  const { signInPhone, verifyOtp } = useAuth();
  const demoAuth = isDemoAuth();
  const [phone, setPhone] = useState('+221 ');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function sendOtp() {
    setErr('');
    setLoading(true);
    const r = await signInPhone(phone);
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
      <Text style={[typography.title, styles.title]}>Bienvenue</Text>
      <Text style={styles.sub}>
        Connexion par téléphone + OTP. Format international (ex. +221771234567).
        {demoAuth ? (
          <>
            {' '}
            <Text style={styles.bold}>Mode démo : code 123456</Text> (EXPO_PUBLIC_AUTH_DEMO=true).
          </>
        ) : (
          <>
            {' '}
            <Text style={styles.bold}>SMS réel</Text> : entrez le code reçu sur votre téléphone. En cas
            d’erreur provider, voir docs/SMS_REAL.md ou repassez en démo avec{' '}
            <Text style={styles.bold}>EXPO_PUBLIC_AUTH_DEMO=true</Text>.
          </>
        )}
      </Text>
      {step === 'phone' ? (
        <>
          <TextField
            label="Téléphone"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            placeholder="+221 77 ..."
          />
          {err ? <Text style={styles.err}>{err}</Text> : null}
          <PrimaryButton title="Recevoir le code" onPress={sendOtp} loading={loading} />
        </>
      ) : (
        <>
          <TextField
            label="Code OTP"
            keyboardType="number-pad"
            value={code}
            onChangeText={setCode}
            placeholder="123456"
            maxLength={6}
          />
          {err ? <Text style={styles.err}>{err}</Text> : null}
          <PrimaryButton title="Valider" onPress={confirm} loading={loading} />
          <PrimaryButton
            title="Changer de numéro"
            variant="outline"
            onPress={() => setStep('phone')}
            style={{ marginTop: spacing.sm }}
          />
        </>
      )}
      <View style={styles.footer}>
        <Text style={styles.muted}>Pas encore de compte ? </Text>
        <Pressable onPress={() => router.push('/signup')}>
          <Text style={styles.link}>S’inscrire</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, marginBottom: spacing.sm },
  sub: { color: colors.textMuted, marginBottom: spacing.lg, fontSize: 15, lineHeight: 22 },
  bold: { fontWeight: '700', color: colors.primary },
  err: { color: colors.danger, marginBottom: spacing.sm },
  footer: { flexDirection: 'row', marginTop: spacing.xl, justifyContent: 'center' },
  muted: { color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '700' },
});
