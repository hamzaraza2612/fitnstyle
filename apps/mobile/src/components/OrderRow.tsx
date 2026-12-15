import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { fmtDate, itemsSummary, orderDue, rs, urgency, type Order } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { C, s } from '@/lib/theme';
import { Pill, T, useDir } from './ui';

export function OrderRow({ o }: { o: Order }) {
  const { data } = useStore();
  const { lang, t } = useLang();
  const d = useDir();
  const router = useRouter();
  if (!data) return null;
  const c = data.customers.find((x) => x.id === o.customer_id);
  const u = urgency(o);
  const due = orderDue(o, data.payments);
  const ul = u.kind === 'late' ? t('u_late', { n: u.days }) : u.kind === 'today' ? t('u_today') : u.kind === 'tomorrow' ? t('u_tomorrow') : u.kind === 'days' ? t('u_days', { n: u.days }) : t('u_delivered');
  return (
    <Pressable onPress={() => router.push(`/order/${o.id}`)} style={({ pressed }) => [s.row, { flexDirection: d.row, backgroundColor: pressed ? C.surface2 : C.surface }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontWeight: '700' }} numberOfLines={1}>{c?.name || '—'} <T style={{ color: C.muted, fontSize: 13 }}>#{o.no}</T></T>
        <T style={{ color: C.muted, fontSize: 13 }} numberOfLines={1}>{itemsSummary(o, data.shop.settings.garments, lang)}</T>
        <T style={{ fontSize: 13, color: u.kind === 'late' && o.status !== 'ready' ? C.thread : C.muted }}>{fmtDate(o.delivery_date, lang)} · {ul}</T>
      </View>
      <View style={{ alignItems: d.rtl ? 'flex-start' : 'flex-end', gap: 6 }}>
        <T style={{ fontWeight: '700', color: due > 0 ? C.text : C.kora }}>{due > 0 ? rs(due) : t('paid')}</T>
        <Pill st={o.status} />
      </View>
    </Pressable>
  );
}
