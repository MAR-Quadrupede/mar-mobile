import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, Settings } from 'lucide-react-native';
import type { CoreSnapshot } from '@/types/mar';

type Props = { snapshot: CoreSnapshot; reason: string | null; alert: string | null; onSensors: () => void; onSettings: () => void };
export function CockpitStatus({ snapshot, reason, alert, onSensors, onSettings }: Props) {
  const { activeTransport, ipMetrics, telemetry } = snapshot;
  const battery = snapshot.link === 'live' && telemetry.batteryVoltage > 0 ? `${telemetry.batteryPercent}%` : '—';
  const front = snapshot.link === 'live' && telemetry.frontDistanceMeters > 0 ? `${telemetry.frontDistanceMeters.toFixed(2)} m` : '—';
  const link = activeTransport === 'DISCONNECTED' ? 'Rover offline' : activeTransport === 'LORA' ? 'LoRa' : `IP${ipMetrics?.latencyMs != null ? ` · ${Math.round(ipMetrics.latencyMs)} ms` : ''}`;
  return <View style={s.header}>
    <View style={s.row}>
      <Text style={s.brand}>M.A.R. <Text style={s.muted}>CONSOLE</Text></Text>
      <Text style={s.muted}>{link}   ·   Batt. {battery}   ·   Fronte {front}</Text>
      <Pressable style={s.button} accessibilityRole="button" onPress={onSensors}><Activity size={16} color="#BEE6DD" /><Text style={s.muted}>Sensori</Text></Pressable>
      <Pressable style={s.button} accessibilityRole="button" accessibilityLabel="Impostazioni" onPress={onSettings}><Settings size={19} color="#BEE6DD" /></Pressable>
    </View>
    <Text accessibilityLiveRegion="polite" style={[s.banner, !reason && !alert && s.ready]}>{[reason ? `Guida bloccata · ${reason}` : 'Guida pronta', alert].filter(Boolean).join(' — ')}</Text>
  </View>;
}
const s = StyleSheet.create({
  header: { gap: 5 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  brand: { color: '#EDF6FF', fontSize: 17, fontWeight: '800' },
  muted: { color: '#B1C4D8', fontSize: 12, fontWeight: '600' },
  button: { minHeight: 40, paddingHorizontal: 10, flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: '#182736', borderRadius: 8 },
  banner: { color: '#FFDC9D', backgroundColor: '#302619', padding: 6, paddingHorizontal: 10, borderRadius: 7, fontSize: 12, fontWeight: '700' },
  ready: { color: '#B5FFE4', backgroundColor: '#163B35' },
});
