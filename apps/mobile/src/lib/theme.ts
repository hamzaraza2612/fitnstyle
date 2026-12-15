import { StyleSheet } from 'react-native';

export const C = {
  bg: '#F2F3F6', surface: '#FFFFFF', surface2: '#F7F8FA', line: '#E1E4EB',
  text: '#1A1F2E', muted: '#5E6679', ink: '#1D2B53', tape: '#F2C12E', tapeInk: '#3A2E00',
  thread: '#B8322A', threadBg: '#FBEAE8', kora: '#23704F', koraBg: '#E3F2E9', amber: '#8A6400', amberBg: '#FFF3CC', indigoBg: '#E7EBF7',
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
  h1: { fontSize: 24, fontWeight: '800', color: C.text },
  h2: { fontSize: 17, fontWeight: '700', color: C.text },
  sub: { color: C.muted, fontSize: 14, marginTop: 2 },
  card: { backgroundColor: C.surface, borderRadius: 12, borderWidth: 1, borderColor: C.line, overflow: 'hidden', marginBottom: 14 },
  cardHead: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 13, fontWeight: '600', color: C.muted, marginBottom: 5 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 8, backgroundColor: C.surface, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.text, minHeight: 46 },
  btn: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, minHeight: 46, flexDirection: 'row', gap: 6 },
  btnPrimary: { backgroundColor: C.ink, borderColor: C.ink },
  btnText: { fontWeight: '700', fontSize: 15, color: C.text },
  btnTextOn: { color: '#fff' },
  empty: { padding: 24, textAlign: 'center', color: C.muted },
  tape: { height: 10, backgroundColor: C.tape },
});
