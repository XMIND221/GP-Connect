import { Stack } from 'expo-router';
import { colors } from '../../constants/theme';

export default function CarrierLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Espace transporteur' }} />
      <Stack.Screen name="demandes" options={{ title: 'Demandes' }} />
    </Stack>
  );
}
