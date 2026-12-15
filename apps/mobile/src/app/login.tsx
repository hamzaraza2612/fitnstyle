import { useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLang } from '@/lib/lang';
import { useStore } from '@/lib/store';
import { SITE_URL, supabaseConfigured } from '@/lib/supabase';
import { C, s } from '@/lib/theme';
import { Btn, Field, T, Tape } from '@/components/ui';

export default function Login() {
  const { t, lang, setLang } = useLang();
  const st = useStore();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = supabaseConfigured();

  const go = async () => {
    setBusy(true); setErr('');
    const e = await st.login(email, pw);
    setBusy(false);
    if (e) setErr(e);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 20, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <Image source={require('../../assets/logo.png')} accessibilityLabel="FitNStyle" style={{ width: 150, height: 56 }} resizeMode="contain" />
            <Pressable onPress={() => setLang(lang === 'en' ? 'ur' : 'en')} style={{ backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 }}>
              <Text style={{ fontWeight: '700', color: C.tapeInk }}>{lang === 'en' ? 'اردو' : 'English'}</Text>
            </Pressable>
          </View>
          <View style={[s.card, { marginBottom: 0 }]}>
            <Tape />
            <View style={{ padding: 18 }}>
              <T style={[s.h1, { marginBottom: 16 }]}>{t('login_title')}</T>
              {!ok && <T style={{ backgroundColor: C.amberBg, color: C.amber, padding: 10, borderRadius: 8, marginBottom: 12 }}>{t('not_configured')}</T>}
              <Field label={t('email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
              <Field label={t('password')} value={pw} onChangeText={setPw} secureTextEntry autoComplete="password" />
              {!!err && <T style={{ color: C.thread, marginBottom: 10 }}>{err}</T>}
              <Btn primary title={busy ? t('loading') : t('login_btn')} disabled={!ok || busy} onPress={go} />
              <Pressable onPress={() => Linking.openURL(`${SITE_URL}/signup`)} style={{ marginTop: 14 }}><T style={{ color: C.ink, fontWeight: '700', textAlign: 'center' }}>{t('no_account')}</T></Pressable>
            </View>
          </View>
          <Btn title={t('demo_try')} color="#1B2849" onPress={st.startDemo} style={{ marginTop: 16 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
