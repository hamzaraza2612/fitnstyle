import { StyleSheet } from 'react-native';

export const C = {
  bg: '#0A1325', surface: '#101B33', surface2: '#15223F', line: '#26324F',
  text: '#FEFAF1', muted: '#A3ABBF', ink: '#F2C96E', onInk: '#1A1300', navy: '#070E1D', gold: '#E9B949',
  tape: '#E9B949', tapeInk: '#3A2A00',
  thread: '#F49A90', threadBg: '#3B1F26', kora: '#84D9AC', koraBg: '#14322A', amber: '#F2C969', amberBg: '#372E14', indigoBg: '#1B2849',
  wa: '#1F8F4E',
};

export const statusColors: Record<string, { bg: string; fg: string }> = {
  booked: { bg: C.indigoBg, fg: C.ink },
  cutting: { bg: C.amberBg, fg: C.amber },
  stitching: { bg: C.amberBg, fg: C.amber },
  ready: { bg: C.koraBg, fg: C.kora },
  delivered: { bg: C.surface2, fg: C.muted },
};

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 16, paddingBottom: 40 },
  h1: { fontSize: 26, fontWeight: '700', fontStyle: 'italic', fontFamily: 'serif', color: C.text },
  h2: { fontSize: 17, fontWeight: '700', color: C.text },
  sub: { color: C.muted, fontSize: 14, marginTop: 2 },
  card: { backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.line, overflow: 'hidden', marginBottom: 14 },
  cardHead: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 13, fontWeight: '600', color: C.muted, marginBottom: 5 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 8, backgroundColor: C.surface2, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.text, minHeight: 46 },
  btn: { borderRadius: 999, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, minHeight: 46, flexDirection: 'row', gap: 6 },
  btnPrimary: { backgroundColor: C.ink, borderColor: C.ink },
  btnText: { fontWeight: '700', fontSize: 15, color: C.text },
  btnTextOn: { color: C.onInk },
  empty: { padding: 24, textAlign: 'center', color: C.muted },
  tape: { height: 10, backgroundColor: C.tape },
});
