import { Stack, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../constants/theme';

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: 'Introuvable' }} />
      <View style={styles.box}>
        <Text style={styles.text}>Cet écran n’existe pas.</Text>
        <Pressable onPress={() => router.replace('/')}>
          <Text style={styles.link}>Retour à l’accueil</Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: colors.background },
  text: { marginBottom: 16, color: colors.text },
  link: { color: colors.primary, fontWeight: '700' },
});
