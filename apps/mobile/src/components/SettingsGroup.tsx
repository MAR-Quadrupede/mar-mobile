import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { consoleColor as c, consoleRadius as r } from './consoleTheme';

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={s.group}>
      <Text accessibilityRole="header" style={s.caption}>
        {title}
      </Text>
      <View style={s.card}>{children}</View>
    </View>
  );
}

export function SettingRow({
  label,
  value,
  mono = false,
  tone = 'default',
}: {
  label: string;
  value: string;
  mono?: boolean;
  tone?: 'default' | 'ready' | 'warning' | 'danger';
}) {
  const valueColor =
    tone === 'ready'
      ? c.ready
      : tone === 'warning'
        ? c.warning
        : tone === 'danger'
          ? c.danger
          : c.secondary;
  return (
    <View style={s.kvRow}>
      <Text style={s.kvLabel}>{label}</Text>
      <Text
        selectable
        style={[
          s.kvValue,
          { color: valueColor },
          mono && { fontVariant: ['tabular-nums'], fontSize: 13 },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  group: { gap: 7 },
  caption: {
    color: c.secondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: r.md,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    padding: 14,
    gap: 10,
  },
  body: { color: c.label, fontSize: 15, fontWeight: '500' },
  hint: { color: c.secondary, fontSize: 13, lineHeight: 18 },
  action: { color: c.accent, fontSize: 15, fontWeight: '600' },
  danger: { color: c.danger, fontSize: 15, fontWeight: '600' },
  button: { minHeight: 42, minWidth: 44, justifyContent: 'center' },
  segments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    padding: 4,
    backgroundColor: c.background,
    borderRadius: r.sm,
    borderWidth: 1,
    borderColor: c.border,
  },
  segment: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  selected: {
    backgroundColor: c.selected,
  },
  kvRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  kvLabel: { color: c.label, fontSize: 14, fontWeight: '500' },
  kvValue: { fontSize: 14, fontWeight: '500', textAlign: 'right', flexShrink: 1 },
  divider: { height: 1, backgroundColor: c.separator },
});

export const settingsStyles = s;
