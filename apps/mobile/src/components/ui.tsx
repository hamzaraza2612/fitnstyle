import { Pressable, Text, TextInput, View, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { STATUSES, type OrderStatus } from '@fitnstyle/core';
import { useLang } from '@/lib/lang';
import { C, s, statusColors } from '@/lib/theme';

/** Direction helpers so Urdu screens read right to left. */
export function useDir() {
  const { rtl } = useLang();
  return {
    rtl,
    row: (rtl ? 'row-reverse' : 'row') as ViewStyle['flexDirection'],
    align: (rtl ? 'right' : 'left') as TextStyle['textAlign'],
    font: rtl ? ({ writingDirection: 'rtl', lineHeight: 26 } as TextStyle) : ({} as TextStyle),
  };
}

export function T({ style, children, numberOfLines }: { style?: TextStyle | TextStyle[]; children: React.ReactNode; numberOfLines?: number }) {
  const d = useDir();
  return <Text numberOfLines={numberOfLines} style={[{ color: C.text, fontSize: 15, textAlign: d.align }, d.font, style as TextStyle]}>{children}</Text>;
}

export function Btn({ title, onPress, primary, color, disabled, style }: { title: string; onPress: () => void; primary?: boolean; color?: string; disabled?: boolean; style?: ViewStyle }) {
  const bg = color ? { backgroundColor: color, borderColor: color } : primary ? s.btnPrimary : null;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [s.btn, bg, { opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}>
      <Text style={[s.btnText, primary && !color && s.btnTextOn, !!color && { color: '#fff' }]}>{title}</Text>
    </Pressable>
  );
}

export function Pill({ st }: { st: OrderStatus }) {
  const { t } = useLang();
  const c = statusColors[st];
  return <View style={{ backgroundColor: c.bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2, alignSelf: 'flex-start' }}><Text style={{ color: c.fg, fontWeight: '700', fontSize: 12.5 }}>{t(`st_${st}`)}</Text></View>;
}

export function Field({ label, style, ...p }: TextInputProps & { label: string }) {
  const d = useDir();
  return (
    <View style={{ marginBottom: 12, flex: 1 }}>
      <Text style={[s.label, { textAlign: d.align }, d.font]}>{label}</Text>
      <TextInput placeholderTextColor="#6F7891" style={[s.input, { textAlign: p.keyboardType && p.keyboardType !== 'default' ? 'left' : d.align }, style]} {...p} />
    </View>
  );
}

export function Tape() {
  return (
    <View style={[s.tape, { flexDirection: 'row', overflow: 'hidden' }]}>
      {Array.from({ length: 60 }).map((_, i) => <View key={i} style={{ width: 8, height: i % 5 === 0 ? 10 : 4, borderLeftWidth: 1, borderColor: C.tapeInk }} />)}
    </View>
  );
}

export function StatusSteps({ value, onChange }: { value: OrderStatus; onChange: (s: OrderStatus) => void }) {
  const { t } = useLang();
  const d = useDir();
  const si = STATUSES.indexOf(value);
  return (
    <View style={{ marginVertical: 12 }}>
      <Tape />
      <View style={{ flexDirection: d.row, borderWidth: 1, borderTopWidth: 0, borderColor: C.line, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden' }}>
        {STATUSES.map((st, i) => (
          <Pressable key={st} onPress={() => onChange(st)} accessibilityRole="button" accessibilityState={{ selected: i === si }}
            style={{ flex: 1, paddingVertical: 11, alignItems: 'center', backgroundColor: i === si ? C.ink : i < si ? C.surface2 : C.surface }}>
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: i === si ? C.onInk : i < si ? C.text : C.muted }}>{t(`st_${st}`)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Card({ title, right, children }: { title?: string; right?: React.ReactNode; children: React.ReactNode }) {
  const d = useDir();
  return (
    <View style={s.card}>
      {title && <View style={[s.cardHead, { flexDirection: d.row }]}><T style={s.h2}>{title}</T>{right}</View>}
      {children}
    </View>
  );
}
