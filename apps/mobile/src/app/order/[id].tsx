import { useState } from 'react';
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  buildWaMessage, fmtDate, garmentOf, hasMeasurements, orderDue, orderPaid, orderTotal, rs, waKindFor, waLink, type Payment,
} from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { SITE_URL } from '@/lib/supabase';
import { printOrShare, receiptHtml } from '@/lib/slip';
import { C, s } from '@/lib/theme';
import { Btn, Card, StatusSteps, T, useDir } from '@/components/ui';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const st = useStore();
  const { t, lang } = useLang();
  const d = useDir();
  const router = useRouter();
  const [amt, setAmt] = useState('');
  const [method, setMethod] = useState<Payment['method']>('cash');
  const data = st.data;
  const o = data?.orders.find((x) => x.id === id);
  if (!data || !o) return <T style={s.empty}>{t('orders_empty')}</T>;
  const c = data.customers.find((x) => x.id === o.customer_id)!;
  const G = data.shop.settings.garments;
  const due = orderDue(o, data.payments);
  const types = [...new Set(o.items.map((i) => i.garment))];

  const pay = async () => {
    const a = Math.round(Number(amt || due));
    if (a > 0) { await st.addPayment(o.id, a, method); setAmt(''); }
  };
  const slip = async (share: boolean) => printOrShare(await receiptHtml(data, o, lang, st.demo), share);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Stack.Screen options={{ title: t('order_no', { n: o.no }) }} />
      <Pressable onPress={() => router.push(`/customer/${c.id}`)}><T style={s.h1}>{c.name}</T></Pressable>
      <T style={s.sub}>{c.phone} · {t('delivery')} {fmtDate(o.delivery_date, lang, true)}</T>
      <StatusSteps value={o.status} onChange={(x) => st.setStatus(o.id, x)} />

      <Card title={t('items_label')}>
        {o.items.map((i, n) => (
          <View key={n} style={[s.row, { flexDirection: d.row }]}>
            <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{i.qty} × {garmentOf(G, i.garment)[lang]}</T><T style={{ color: C.muted, fontSize: 13 }}>{i.style || t('no_style')}</T></View>
            <T style={{ fontWeight: '700' }}>{rs(i.qty * i.rate)}</T>
          </View>
        ))}
        {!!o.notes && <T style={{ padding: 14, backgroundColor: C.amberBg }}>{o.notes}</T>}
      </Card>

      {types.map((g) => {
        const gt = garmentOf(G, g);
        return (
          <Card key={g} title={`${gt[lang]} · ${t('measurements_inch')}`}>
            {hasMeasurements(c, g) ? (
              <View style={{ flexDirection: d.row, flexWrap: 'wrap', padding: 10, gap: 6 }}>
                {gt.fields.map((f) => (
                  <View key={f.key} style={{ width: '31%', flexGrow: 1, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 6 }}>
                    <T style={{ fontSize: 11.5, color: C.muted }}>{f[lang]}</T><T style={{ fontWeight: '800', fontSize: 16 }}>{c.measurements[g]?.[f.key] || '-'}</T>
                  </View>
                ))}
              </View>
            ) : <T style={{ padding: 14, color: C.amber }}>{t('measure_missing', { name: c.name, garment: gt[lang] })}</T>}
          </Card>
        );
      })}

      <Card title={t('balance')}>
        <View style={{ padding: 14, gap: 4 }}>
          <View style={{ flexDirection: d.row, justifyContent: 'space-between' }}><T>{t('total')}</T><T style={{ fontWeight: '700' }}>{rs(orderTotal(o))}</T></View>
          <View style={{ flexDirection: d.row, justifyContent: 'space-between' }}><T>{t('received')}</T><T>{rs(orderPaid(o, data.payments))}</T></View>
          <View style={{ flexDirection: d.row, justifyContent: 'space-between' }}><T style={{ fontWeight: '800', fontSize: 17 }}>{t('balance')}</T><T style={{ fontWeight: '800', fontSize: 17, color: due > 0 ? C.thread : C.kora }}>{rs(due)}</T></View>
          {due > 0 && (
            <>
              <View style={{ flexDirection: d.row, gap: 6, marginTop: 10 }}>
                {(['cash', 'jazzcash', 'easypaisa', 'bank'] as const).map((m) => (
                  <Pressable key={m} onPress={() => setMethod(m)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: method === m ? C.ink : C.line, backgroundColor: method === m ? C.indigoBg : C.surface }}>
                    <T style={{ fontSize: 12.5, fontWeight: '700' }}>{t(`m_${m}`)}</T>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: d.row, gap: 8, marginTop: 8 }}>
                <TextInput value={amt} onChangeText={(v) => setAmt(v.replace(/[^\d]/g, ''))} placeholder={String(due)} keyboardType="number-pad" style={[s.input, { flex: 1, minWidth: 0 }]} />
                <Btn primary title={t('take_payment')} onPress={pay} style={{ flexShrink: 0, paddingHorizontal: 12 }} />
              </View>
              <Pressable onPress={() => Linking.openURL(waLink(c.phone, buildWaMessage('due', o, c, data.shop, data.payments, SITE_URL, lang, st.demo)))} style={{ marginTop: 8 }}>
                <T style={{ color: C.ink, fontWeight: '700' }}>{t('send_reminder')}</T>
              </Pressable>
            </>
          )}
        </View>
      </Card>

      <Card title={t('karigar')}>
        <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: 6, padding: 12 }}>
          {[{ id: '', name: t('karigar_none') }, ...data.karigars.filter((k) => k.active)].map((k) => (
            <Pressable key={k.id || 'none'} onPress={() => st.updateOrder(o.id, { karigar_id: k.id || null })} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: (o.karigar_id || '') === k.id ? C.ink : C.line, backgroundColor: (o.karigar_id || '') === k.id ? C.ink : C.surface }}>
              <T style={{ color: (o.karigar_id || '') === k.id ? C.onInk : C.text, fontWeight: '600' }}>{k.name}</T>
            </Pressable>
          ))}
        </View>
      </Card>

      <View style={{ gap: 10 }}>
        <Btn color={C.wa} title={t('whatsapp')} onPress={() => Linking.openURL(waLink(c.phone, buildWaMessage(waKindFor(o), o, c, data.shop, data.payments, SITE_URL, lang, st.demo)))} />
        <View style={{ flexDirection: d.row, gap: 10 }}>
          <Btn title={t('print')} onPress={() => slip(false)} style={{ flex: 1 }} />
          <Btn title={t('receipt_slip') + ' PDF'} onPress={() => slip(true)} style={{ flex: 1 }} />
        </View>
      </View>
    </ScrollView>
  );
}
