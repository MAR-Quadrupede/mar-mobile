import React from 'react';
import { consoleColor as c } from './consoleTheme';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { OctagonAlert } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Joystick } from './Joystick';

export function EmergencyButton({ onPress }: { onPress: () => Promise<void> }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="Arresto di emergenza" style={s.emergency} onPress={() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    void onPress();
  }}><OctagonAlert size={18} color="white" /><Text style={s.stop}>E-STOP</Text></Pressable>;
}

const s = StyleSheet.create({
  panel: { padding: 8, gap: 4, justifyContent: 'center', backgroundColor: c.surface, borderRadius: 16 },
  label: { color: c.secondary, fontSize: 12, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 4 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  option: { flex: 1, minWidth: 44, minHeight: 44, borderRadius: 9, backgroundColor: c.raised, alignItems: 'center', justifyContent: 'center' },
  half: { flexBasis: '47%' }, selected: { backgroundColor: c.action }, disabled: { opacity: 0.48 },
  text: { color: c.label, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  emergency: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.dangerFill, borderRadius: 12, minHeight: 48, paddingHorizontal: 12 },
  stop: { color: c.white, fontSize: 16, fontWeight: '800' },
});

type Move = (cmd: string, value?: number) => Promise<void>;
const gaits = [['STAND','In piedi'], ['TROT','Trotto'], ['WALK','Passo'], ['SIT','Seduto']];

export function DriveControls({ enabled, speed, setSpeed, move }: {
  enabled: boolean; speed: number; setSpeed: (v: number) => void; move: Move;
}) {
  return <View style={[s.panel, { flex: 1, minWidth: 0 }]}>
    <Text style={s.label}>Andatura</Text>
    <View style={s.grid}>{gaits.map(([cmd, label]) => <Pressable key={cmd} disabled={!enabled}
      accessibilityRole="button" onPress={() => void move(`CMD:GAIT_${cmd}`)}
      style={[s.option, s.half, !enabled && s.disabled]}><Text style={s.text}>{label}</Text></Pressable>)}</View>
    <Text style={s.label}>Limite velocità</Text>
    <View style={s.grid}>{[25, 50, 75, 100].map(v => <Pressable key={v} onPress={() => setSpeed(v)}
      accessibilityRole="button" accessibilityState={{ selected: v === speed }}
      style={[s.option, v === speed && s.selected]}><Text style={s.text}>{v}%</Text></Pressable>)}</View>
  </View>;
}

export function Steering({ size, enabled, move }: { size: number; enabled: boolean; move: Move }) {
  return <View style={[s.panel, { width: size + 22 }]}>
    <Text style={s.label}>Direzione</Text>
    <View accessible accessibilityLabel="Joystick direzionale" accessibilityState={{ disabled: !enabled }}>
      <Joystick key={String(enabled)} disabled={!enabled} size={size} onVectorChange={move} />
    </View>
    <View style={s.row}>{(['L','R'] as const).map((side) => <Pressable key={side} disabled={!enabled}
      accessibilityRole="button" accessibilityLabel={side === 'L' ? 'Spostamento a sinistra' : 'Spostamento a destra'}
      onPress={() => void move(`CMD:STRAFE_${side}`)}
      style={[s.option, !enabled && s.disabled]}><Text style={s.text}>{side === 'L' ? '← SX' : 'DX →'}</Text></Pressable>)}</View>
  </View>;
}
