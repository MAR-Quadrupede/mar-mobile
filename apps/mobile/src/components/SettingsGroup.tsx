import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { consoleColor as c } from './consoleTheme';

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return <View style={s.group}><Text accessibilityRole="header" style={s.caption}>{title}</Text>
    <View style={s.card}>{children}</View></View>;
}
const s = StyleSheet.create({
  group: { gap: 8 }, caption: { color: c.secondary, fontSize: 15 },
  card: { borderRadius: 16, backgroundColor: c.surface, padding: 14, gap: 8 },
  body: { color: c.label, fontSize: 17 }, action: { color: c.accent, fontSize: 16, fontWeight: '600' },
  danger: { color: c.danger, fontSize: 16, fontWeight: '600' },
  button: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4, backgroundColor: c.background, borderRadius: 12 },
  segment: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 10, borderRadius: 9 },
  selected: { backgroundColor: c.selected },
});
export const settingsStyles = s;