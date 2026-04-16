import { Stack } from 'expo-router';
import { colors } from '../../../constants/theme';

export default function NewShipmentStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Itinéraire' }} />
      <Stack.Screen name="bagages" options={{ title: 'Bagages' }} />
      <Stack.Screen name="resume" options={{ title: 'Résumé' }} />
    </Stack>
  );
}
