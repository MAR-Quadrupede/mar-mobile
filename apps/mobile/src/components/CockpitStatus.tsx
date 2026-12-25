import React, { type ReactNode } from 'react';
import { consoleColor as c } from './consoleTheme';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, Settings } from 'lucide-react-native';
import type { CoreSnapshot } from '@/types/mar';

type Props = { snapshot: CoreSnapshot; reason: string | null; alert: string | null; onSensors: () => void; onSettings: () => void; emergency: ReactNode };
export function CockpitStatus({ snapshot, reason, alert, onSensors, onSettings, emergency }: Props) {
  const { activeTransport, ipMetrics, telemetry } = snapshot;
  const battery = snapshot.link === 'live' && telemetry.batteryVoltage > 0 ? `${telemetry.batteryPercent}%` : '—';
  const front = snapshot.link === 'live' && telemetry.frontDistanceMeters > 0 ? `${telemetry.frontDistanceMeters.toFixed(2)} m` : '—';
  const link = activeTransport === 'DISCONNECTED' ? 'Rover offline' : activeTransport === 'LORA' ? 'LoRa' : `IP${ipMetrics?.latencyMs != null ? ` · ${Math.round(ipMetrics.latencyMs)} ms` : ''}`;
  return <View style={s.header}>
    <View style={s.row}>
      <Text accessibilityRole="header" style={s.brand}>Cockpit</Text>
      <View style={s.actions}>
        <Pressable style={s.button} accessibilityRole="button" accessibilityLabel="Sensori" onPress={onSensors}><Activity size={20} color={c.accent} /></Pressable>
        <Pressable style={s.button} accessibilityRole="button" accessibilityLabel="Impostazioni" onPress={onSettings}><Settings size={20} color={c.accent} /></Pressable>
        {emergency}
      </View>
    </View>
    <Text style={s.muted}>{link}  ·  Batteria {battery}  ·  Fronte {front}</Text>
    <Text accessibilityLiveRegion="polite" style={[s.banner, !reason && !alert && s.ready]}>{[reason ? `Guida bloccata · ${reason}` : 'Guida pronta', alert].filter(Boolean).join(' — ')}</Text>
  </View>;
}
const s = StyleSheet.create({
  header: { gap: 5 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  brand: { color: c.label, fontSize: 24, fontWeight: '700', flexShrink: 1 },
  muted: { color: c.secondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  button: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, borderRadius: 22 },
  banner: { color: c.warning, backgroundColor: c.warningFill, padding: 6, paddingHorizontal: 10, borderRadius: 10, fontSize: 13, fontWeight: '600' },
  ready: { color: c.ready, backgroundColor: c.readyFill },
});
