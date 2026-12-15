import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { addDaysISO, garmentOf, hasMeasurements, rs, todayISO, type OrderItem } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { C, s } from '@/lib/theme';
import { Btn, Field, T, useDir } from '@/components/ui';

type Draft = { garment: string; qty: string; rate: string; style: string };
const DAYS = [3, 5, 7, 10, 14, 21];

export default function NewOrder() {
  const { customer } = useLocalSearchParams<{ customer?: string }>();
  const st = useStore();
  const { t, lang } = useLang();
  const d = useDir();
  const router = useRouter();
  const data = st.data!;
  const G = data.shop.settings.garments.filter((g) => g.active);
  const mk = (g = G[0]?.key || 'sk'): Draft => ({ garment: g, qty: '1', rate: String(garmentOf(G, g).rate), style: '' });
  const [cid, setCid] = useState(customer || '');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Draft[]>([mk()]);
  const [days, setDays] = useState(7);
  const [advance, setAdvance] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const c = data.customers.find((x) => x.id === cid);
  const picks = useMemo(() => data.customers.filter((x) => !q || `${x.name} ${x.phone}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8), [data.customers, q]);
  const total = items.reduce((a, i) => a + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
  const upd = (i: number, p: Partial<Draft>) => setItems((x) => x.map((it, n) => (n === i ? { ...it, ...p } : it)));

  const save = async () => {
    if (!cid) return;
    const its: OrderItem[] = items.filter((i) => Number(i.qty) > 0).map((i) => ({ garment: i.garment, qty: Number(i.qty), rate: Number(i.rate) || 0, style: i.style.trim() }));
    if (!its.length) return;
    setBusy(true);
    const o = await st.createOrder({ customer_id: cid, items: its, booking_date: todayISO(), delivery_date: addDaysISO(days), status: 'booked', karigar_id: null, notes: notes.trim(), discount: 0, ready_at: null, delivered_at: null }, Math.round(Number(advance) || 0));
    setBusy(false);
    if (o) router.replace(`/order/${o.id}`);
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <T style={s.label}>{t('choose_customer')}</T>
      {c ? (
        <Pressable onPress={() => setCid('')} style={[s.input, { justifyContent: 'center' }]}><T style={{ fontWeight: '700' }}>{c.name} · {c.phone}</T></Pressable>
      ) : (
        <>
          <TextInput value={q} onChangeText={setQ} placeholder={t('cust_search')} placeholderTextColor="#6F7891" style={[s.input, { textAlign: d.align }]} />
          <View style={[s.card, { marginTop: 6 }]}>
            {picks.map((x) => <Pressable key={x.id} onPress={() => setCid(x.id)} style={[s.row, { flexDirection: d.row }]}><T style={{ flex: 1, fontWeight: '600' }}>{x.name}</T><T style={{ color: C.muted }}>{x.phone}</T></Pressable>)}
            <Pressable onPress={() => router.push('/customer/new?next=order')} style={s.row}><T style={{ color: C.ink, fontWeight: '700' }}>+ {t('new_customer')}</T></Pressable>
          </View>
        </>
      )}

      {items.map((it, i) => {
        const g = garmentOf(G, it.garment);
        return (
          <View key={i} style={[s.card, { padding: 12, marginTop: 14 }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, flexDirection: d.row }}>
              {G.map((x) => (
                <Pressable key={x.key} onPress={() => upd(i, { garment: x.key, rate: String(x.rate), style: '' })} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: it.garment === x.key ? C.ink : C.line, backgroundColor: it.garment === x.key ? C.ink : C.surface }}>
                  <Text style={{ color: it.garment === x.key ? C.onInk : C.text, fontWeight: '700' }}>{x[lang]}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={{ flexDirection: d.row, gap: 10, marginTop: 10 }}>
              <Field label={t('qty')} value={it.qty} onChangeText={(v) => upd(i, { qty: v.replace(/[^\d]/g, '') })} keyboardType="number-pad" />
              <Field label={t('rate_per')} value={it.rate} onChangeText={(v) => upd(i, { rate: v.replace(/[^\d]/g, '') })} keyboardType="number-pad" />
            </View>
            <Field label={t('design')} value={it.style} onChangeText={(v) => upd(i, { style: v })} placeholder={t('style_ph')} />
            <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: 6 }}>
              {g.chips.map((ch) => (
                <Pressable key={ch.en} onPress={() => upd(i, { style: it.style ? `${it.style}, ${ch[lang]}` : ch[lang] })} style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                  <Text style={{ color: C.muted, fontSize: 12.5 }}>+ {ch[lang]}</Text>
                </Pressable>
              ))}
            </View>
            {c && !hasMeasurements(c, it.garment) && <T style={{ color: C.amber, marginTop: 8, fontSize: 13 }}>{t('measure_missing', { name: c.name, garment: g[lang] })}</T>}
          </View>
        );
      })}
      <Btn title={t('add_item')} onPress={() => setItems([...items, mk()])} />

      <T style={[s.label, { marginTop: 16 }]}>{t('delivery_date')}</T>
      <View style={{ flexDirection: d.row, flexWrap: 'wrap', gap: 6 }}>
        {DAYS.map((n) => (
          <Pressable key={n} onPress={() => setDays(n)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: days === n ? C.ink : C.line, backgroundColor: days === n ? C.indigoBg : C.surface }}>
            <Text style={{ fontWeight: '700', color: C.text }}>{n} · {addDaysISO(n).slice(5)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ marginTop: 14 }}>
        <Field label={t('advance')} value={advance} onChangeText={(v) => setAdvance(v.replace(/[^\d]/g, ''))} keyboardType="number-pad" placeholder="0" />
        <Field label={t('notes')} value={notes} onChangeText={setNotes} placeholder={t('note_ph')} />
      </View>
      <View style={{ flexDirection: d.row, justifyContent: 'space-between', backgroundColor: C.indigoBg, padding: 14, borderRadius: 10, marginBottom: 12 }}>
        <T style={{ fontWeight: '800' }}>{t('total')}</T><T style={{ fontWeight: '800', fontSize: 18 }}>{rs(total)}</T>
      </View>
      <Btn primary title={busy ? t('loading') : t('book_order')} disabled={!cid || busy} onPress={save} />
    </ScrollView>
  );
}
