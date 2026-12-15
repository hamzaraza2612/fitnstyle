import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { STATUSES, isLate, orderDue, type I18nKey, type Order } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { C, s } from '@/lib/theme';
import { OrderRow } from '@/components/OrderRow';
import { T, useDir } from '@/components/ui';

export default function Orders() {
  const { data } = useStore();
  const { t } = useLang();
  const d = useDir();
  const [f, setF] = useState('active');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    if (!data) return [];
    const F: Record<string, (o: Order) => boolean> = { active: (o) => o.status !== 'delivered', late: isLate, due: (o) => orderDue(o, data.payments) > 0, all: () => true };
    STATUSES.forEach((x) => (F[x] = (o) => o.status === x));
    const sq = q.trim().toLowerCase();
    return data.orders.filter(F[f]).filter((o) => {
      if (!sq) return true;
      const c = data.customers.find((x) => x.id === o.customer_id);
      return `${c?.name} ${c?.phone} ${o.no}`.toLowerCase().includes(sq);
    }).sort((a, b) => a.delivery_date.localeCompare(b.delivery_date));
  }, [data, f, q]);
  const tabs: [string, I18nKey][] = [['active', 'f_active'], ['late', 'f_late'], ['due', 'f_due'], ['ready', 'st_ready'], ['delivered', 'st_delivered'], ['all', 'f_all']];
  return (
    <View style={s.screen}>
      <View style={{ padding: 12, gap: 10 }}>
        <TextInput placeholder={t('orders_search')} placeholderTextColor="#6F7891" value={q} onChangeText={setQ} style={[s.input, { textAlign: d.align }]} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, flexDirection: d.row }}>
          {tabs.map(([k, l]) => (
            <Pressable key={k} onPress={() => setF(k)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: f === k ? C.ink : C.line, backgroundColor: f === k ? C.ink : C.surface }}>
              <Text style={{ color: f === k ? C.onInk : C.muted, fontWeight: '700', fontSize: 13 }}>{t(l)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <FlatList data={list} keyExtractor={(o) => o.id} renderItem={({ item }) => <OrderRow o={item} />} ListEmptyComponent={<T style={s.empty}>{t('orders_empty')}</T>} style={{ backgroundColor: C.surface }} />
    </View>
  );
}
