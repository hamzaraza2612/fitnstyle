import { useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { hasMeasurements, orderDue, rs } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { C, s } from '@/lib/theme';
import { Btn, T, useDir } from '@/components/ui';

export default function Customers() {
  const { data } = useStore();
  const { t, lang } = useLang();
  const d = useDir();
  const router = useRouter();
  const [q, setQ] = useState('');
  const list = useMemo(() => (data?.customers || []).filter((c) => !q || `${c.name} ${c.phone}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)), [data, q]);
  if (!data) return null;
  return (
    <View style={s.screen}>
      <View style={{ padding: 12, gap: 10, flexDirection: d.row }}>
        <TextInput placeholder={t('cust_search')} placeholderTextColor="#9AA1B2" value={q} onChangeText={setQ} style={[s.input, { flex: 1, textAlign: d.align }]} />
        <Btn primary title="+" onPress={() => router.push('/customer/new')} style={{ width: 52 }} />
      </View>
      <FlatList data={list} keyExtractor={(c) => c.id} style={{ backgroundColor: C.surface }} ListEmptyComponent={<T style={s.empty}>{t('cust_empty')}</T>}
        renderItem={({ item: c }) => {
          const due = data.orders.filter((o) => o.customer_id === c.id).reduce((a, o) => a + orderDue(o, data.payments), 0);
          const types = data.shop.settings.garments.filter((g) => hasMeasurements(c, g.key)).map((g) => g[lang]);
          return (
            <Pressable onPress={() => router.push(`/customer/${c.id}`)} style={[s.row, { flexDirection: d.row }]}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700' }}>{c.name}</T>
                <T style={{ color: C.muted, fontSize: 13 }}>{c.phone} · {types.length ? types.join('، ') : t('measure_none')}</T>
              </View>
              {due > 0 && <T style={{ color: C.thread, fontWeight: '700' }}>{rs(due)}</T>}
            </Pressable>
          );
        }} />
    </View>
  );
}
