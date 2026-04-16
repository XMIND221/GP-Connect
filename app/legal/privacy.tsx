import { Stack } from 'expo-router';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Screen } from '../../components/Screen';
import { PRIVACY_POLICY_FR } from '../../constants/legal';
import { colors, spacing, typography } from '../../constants/theme';

export default function PrivacyScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Confidentialité', headerShown: true }} />
      <Screen scroll>
        <Text style={[typography.title, styles.title]}>Politique de confidentialité</Text>
        <Text style={styles.body}>{PRIVACY_POLICY_FR}</Text>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, marginBottom: spacing.md },
  body: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 22,
  },
});
