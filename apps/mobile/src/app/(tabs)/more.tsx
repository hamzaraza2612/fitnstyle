import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { accessState, fmtDate, karigarStats, monthRange, rs } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { SITE_URL } from '@/lib/supabase';
import { C, s } from '@/lib/theme';
import { Btn, Card, T, useDir } from '@/components/ui';

export default function More() {
  const st = useStore();
  const { t, lang, setLang } = useLang();
  const d = useDir();
  const data = st.data;
  if (!data) return null;
  const a = accessState(data.shop);
  const r = monthRange(0);
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Card title={t('language')}>
        <View style={{ flexDirection: d.row, gap: 8, padding: 14 }}>
          {(['en', 'ur'] as const).map((l) => (
            <Pressable key={l} onPress={() => setLang(l)} style={{ flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center', backgroundColor: lang === l ? C.ink : C.surface2, borderWidth: 1, borderColor: C.line }}>
              <Text style={{ fontWeight: '700', color: lang === l ? C.onInk : C.muted }}>{l === 'en' ? 'English' : 'اردو'}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
      <Card title={data.shop.name}>
        <View style={{ padding: 14, gap: 4 }}>
          <T style={{ color: C.muted }}>{data.shop.phone} · {data.shop.address}</T>
          <T>{t('plan_current')}: {t(`plan_${data.shop.plan}`)} · {a.mode === 'trial' ? t('trial_left', { n: a.daysLeft }) : a.mode === 'paid' ? t('paid_until', { d: fmtDate(data.shop.paid_until, lang, true) }) : t('expired_banner')}</T>
          {st.canManage && <Btn title={t('nav_billing')} onPress={() => Linking.openURL(`${SITE_URL}/app/billing`)} style={{ marginTop: 8 }} />}
        </View>
      </Card>
      <Card title={t('karigar_title')}>
        {data.karigars.map((k) => {
          const x = karigarStats(k.id, data.orders, k.rates, r);
          return (
            <View key={k.id} style={[s.row, { flexDirection: d.row }]}>
              <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{k.name}</T><T style={{ color: C.muted, fontSize: 13 }}>{t('in_hand')}: {t('pieces', { n: x.inHand })} · {t('done_month')}: {t('pieces', { n: x.done })}</T></View>
              {st.canManage && <T style={{ fontWeight: '700' }}>{rs(x.pay)}</T>}
            </View>
          );
        })}
        {!data.karigars.length && <T style={s.empty}>{t('karigar_empty')}</T>}
      </Card>
      <Btn title={t('nav_reports') + ' · ' + t('nav_settings')} onPress={() => Linking.openURL(`${SITE_URL}/app/reports`)} />
      <Btn title={st.demo ? t('back') : t('logout')} onPress={st.logout} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}
