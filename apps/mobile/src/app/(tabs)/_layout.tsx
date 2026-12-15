import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { useLang } from '@/lib/lang';
import { C } from '@/lib/theme';

const glyph = (g: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{g}</Text>;

export default function TabsLayout() {
  const { t } = useLang();
  return (
    <Tabs screenOptions={{ headerStyle: { backgroundColor: C.navy }, headerTintColor: C.ink, tabBarStyle: { backgroundColor: C.navy, borderTopColor: 'rgba(242,201,110,0.28)' }, tabBarActiveTintColor: C.ink, tabBarInactiveTintColor: C.muted }}>
      <Tabs.Screen name="index" options={{ title: t('nav_dashboard'), tabBarIcon: glyph('⌂') }} />
      <Tabs.Screen name="orders" options={{ title: t('nav_orders'), tabBarIcon: glyph('☰') }} />
      <Tabs.Screen name="customers" options={{ title: t('nav_customers'), tabBarIcon: glyph('☺') }} />
      <Tabs.Screen name="more" options={{ title: t('more'), tabBarIcon: glyph('⋯') }} />
    </Tabs>
  );
}
