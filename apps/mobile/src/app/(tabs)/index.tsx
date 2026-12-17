import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { buildWaMessage, daysFromToday, isLate, itemsSummary, orderDue, rs, waLink } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { SITE_URL } from '@/lib/supabase';
import { C, s } from '@/lib/theme';
import { Btn, Card, T, useDir } from '@/components/ui';
import { OrderRow } from '@/components/OrderRow';

export default function Home() {
  const { data, demo, readOnly } = useStore();
  const { t, lang } = useLang();
  const d = useDir();
  const router = useRouter();
  if (!data) return null;
  const act = data.orders.filter((o) => o.status !== 'delivered');
  const ready = act.filter((o) => o.status === 'ready');
  const owed = data.orders.reduce((a, o) => a + orderDue(o, data.payments), 0);
  const stats: [string, string, boolean?][] = [
    [String(act.length), t('dash_active')],
    [String(act.filter((o) => daysFromToday(o.delivery_date) === 0).length), t('dash_today')],
    [String(data.orders.filter(isLate).length), t('dash_late'), true],
    [rs(owed), t('dash_due')],
  ];
  const upcoming = act.filter((o) => o.status !== 'ready').sort((a, b) => a.delivery_date.localeCompare(b.delivery_date)).slice(0, 6);
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      {demo && <T style={{ backgroundColor: C.indigoBg, color: C.ink, padding: 10, borderRadius: 8, marginBottom: 12 }}>{t('demo_banner')}</T>}
      {readOnly && <T style={{ backgroundColor: C.threadBg, color: C.thread, padding: 10, borderRadius: 8, marginBottom: 12 }}>{t('expired_banner')}</T>}
      <T style={s.h1}>{data.shop.name}</T>
      <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: 10, marginVertical: 14 }}>
        {stats.map(([v, l, alert]) => (
          <View key={l} style={{ width: '48%', flexGrow: 1, backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.line, padding: 12 }}>
            <T style={{ fontSize: 22, fontWeight: '800', color: alert && v !== '0' ? C.thread : C.text }}>{v}</T>
            <T style={{ color: C.muted, fontSize: 13 }}>{l}</T>
          </View>
        ))}
      </View>
      <Btn primary title={`+ ${t('new_order')}`} onPress={() => router.push('/new-order')} style={{ marginBottom: 14 }} />
      <Card title={t('dash_ready_notify')}>
        {ready.length ? ready.map((o) => {
          const c = data.customers.find((x) => x.id === o.customer_id);
          if (!c) return null;
          return (
            <View key={o.id} style={[s.row, { flexDirection: d.row }]}>
              <Pressable style={{ flex: 1 }} onPress={() => router.push(`/order/${o.id}`)}>
                <T style={{ fontWeight: '700' }}>{c.name} #{o.no}</T>
                <T style={{ color: C.muted, fontSize: 13 }} numberOfLines={1}>{itemsSummary(o, data.shop.settings.garments, lang)}</T>
              </Pressable>
              <Btn title={t('whatsapp')} color={C.wa} onPress={() => Linking.openURL(waLink(c.phone, buildWaMessage('ready', o, c, data.shop, data.payments, SITE_URL, lang, demo)))} />
            </View>
          );
        }) : <T style={s.empty}>{t('dash_none_ready')}</T>}
      </Card>
      <Card title={t('dash_schedule')}>
        {upcoming.length ? upcoming.map((o) => <OrderRow key={o.id} o={o} />) : <T style={s.empty}>{t('dash_none_pending')}</T>}
      </Card>
    </ScrollView>
  );
}
