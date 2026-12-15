import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LangProvider, useLang } from '@/lib/lang';
import { StoreProvider, useStore } from '@/lib/store';
import { C } from '@/lib/theme';

function Nav() {
  const { mode } = useStore();
  const { t } = useLang();
  if (mode === 'loading') return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ink }}><ActivityIndicator color={C.tape} /></View>;
  const ready = mode === 'ready';
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: C.ink }, headerTintColor: '#fff', headerTransparent: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="order/[id]" options={{ title: t('nav_orders') }} />
        <Stack.Screen name="customer/[id]" options={{ title: t('cust_profile') }} />
        <Stack.Screen name="new-order" options={{ title: t('new_order'), presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!ready}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <LangProvider>
        <StoreProvider>
          <StatusBar style="light" />
          <Nav />
        </StoreProvider>
      </LangProvider>
    </SafeAreaProvider>
  );
}
