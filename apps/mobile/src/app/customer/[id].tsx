import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { fmtDate, hasMeasurements, uid, type Customer } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { C, s } from '@/lib/theme';
import { Btn, Card, Field, Pill, T, useDir } from '@/components/ui';

export default function CustomerScreen() {
  const { id, next } = useLocalSearchParams<{ id: string; next?: string }>();
  const st = useStore();
  const { t, lang } = useLang();
  const d = useDir();
  const router = useRouter();
  const data = st.data!;
  const existing = id !== 'new' ? data.customers.find((x) => x.id === id) : undefined;
  const [c, setC] = useState<Customer>(() => existing ? JSON.parse(JSON.stringify(existing)) : { id: uid(), name: '', phone: '', address: '', notes: '', measurements: {}, created_at: new Date().toISOString() });
  const G = data.shop.settings.garments.filter((g) => g.active);
  const [tab, setTab] = useState(G.find((g) => hasMeasurements(existing, g.key))?.key || G[0]?.key);
  const orders = existing ? data.orders.filter((o) => o.customer_id === c.id).sort((a, b) => b.no - a.no) : [];
  const g = G.find((x) => x.key === tab);

  const save = async () => {
    if (!c.name.trim()) return;
    const ok = await st.saveCustomer({ ...c, name: c.name.trim() });
    if (ok) { if (next === 'order') router.replace(`/new-order?customer=${c.id}`); else router.back(); }
  };
  const setM = (k: string, v: string) => setC({ ...c, measurements: { ...c.measurements, [tab!]: { ...(c.measurements[tab!] || {}), [k]: v.replace(/[^\d./]/g, '') } } });

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: existing ? existing.name : t('new_customer') }} />
      <Field label={t('cust_name')} value={c.name} onChangeText={(v) => setC({ ...c, name: v })} />
      <Field label={t('phone')} value={c.phone} onChangeText={(v) => setC({ ...c, phone: v })} keyboardType="phone-pad" placeholder="03xx-xxxxxxx" />
      <Field label={t('address')} value={c.address} onChangeText={(v) => setC({ ...c, address: v })} />
      <Field label={t('notes')} value={c.notes} onChangeText={(v) => setC({ ...c, notes: v })} placeholder={t('cust_notes_ph')} />
      <T style={[s.label, { marginTop: 6 }]}>{t('measurements_inch')}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10, flexDirection: d.row }}>
        {G.map((x) => (
          <Pressable key={x.key} onPress={() => setTab(x.key)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: tab === x.key ? C.ink : C.line, backgroundColor: tab === x.key ? C.ink : C.surface }}>
            <Text style={{ color: tab === x.key ? C.onInk : C.text, fontWeight: '700' }}>{x[lang]}{hasMeasurements(c, x.key) ? ' •' : ''}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {g && (
        <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: 10 }}>
          {g.fields.map((f) => (
            <View key={f.key} style={{ width: '30%', flexGrow: 1 }}>
              <Field label={f[lang]} value={c.measurements[g.key]?.[f.key] || ''} onChangeText={(v) => setM(f.key, v)} keyboardType="decimal-pad" />
            </View>
          ))}
        </View>
      )}
      <Btn primary title={t('save')} onPress={save} style={{ marginVertical: 12 }} />
      {existing && (
        <>
          <Btn title={t('new_order')} onPress={() => router.push(`/new-order?customer=${c.id}`)} style={{ marginBottom: 14 }} />
          <Card title={t('order_history')}>
            {orders.length ? orders.map((o) => (
              <Pressable key={o.id} onPress={() => router.push(`/order/${o.id}`)} style={[s.row, { flexDirection: d.row }]}>
                <T style={{ flex: 1 }}>#{o.no} · {fmtDate(o.booking_date, lang, true)}</T><Pill st={o.status} />
              </Pressable>
            )) : <T style={s.empty}>{t('no_orders')}</T>}
          </Card>
        </>
      )}
    </ScrollView>
  );
}
