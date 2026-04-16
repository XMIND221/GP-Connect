import { Stack } from 'expo-router';
import { colors } from '../../constants/theme';

export default function ShipmentLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="[id]" options={{ title: 'Suivi colis' }} />
      <Stack.Screen name="new" options={{ headerShown: false }} />
    </Stack>
  );
}
