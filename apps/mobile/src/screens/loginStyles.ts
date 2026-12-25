import { StyleSheet } from 'react-native';
import { consoleColor as c } from '@/components/consoleTheme';

export const loginStyles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', backgroundColor: c.background, padding: 18 },
  card: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: 20, borderRadius: 24, backgroundColor: c.surface, gap: 10 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { color: c.accent, fontSize: 13, fontWeight: '700' },
  title: { color: c.label, fontSize: 32, fontWeight: '700', letterSpacing: -0.8 },
  caption: { color: c.label, fontSize: 16, fontWeight: '600' },
  hint: { color: c.secondary, fontSize: 15 },
  input: { minHeight: 48, backgroundColor: c.background, borderColor: c.separator, borderWidth: 1, borderRadius: 12, padding: 12, color: c.label, fontSize: 17 },
  error: { color: c.danger, fontSize: 15 },
  primary: { minHeight: 48, backgroundColor: c.action, borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 8 },
  primaryText: { color: c.white, fontWeight: '700', fontSize: 17 },
  disabled: { opacity: 0.6 },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 10, backgroundColor: c.raised },
  optionSelected: { backgroundColor: c.action },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});