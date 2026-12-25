import React, { useState, type ReactNode } from 'react';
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
  panel: { padding: 8, gap: 5, justifyContent: 'center', backgroundColor: '#111D2B', borderRadius: 12, borderWidth: 1, borderColor: '#2A3A4B' },
  label: { color: '#A8BBD0', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  row: { flexDirection: 'row', gap: 4 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  option: { flex: 1, minHeight: 34, borderRadius: 6, backgroundColor: '#23364A', alignItems: 'center', justifyContent: 'center' },
  half: { flexBasis: '47%' }, selected: { backgroundColor: '#276253' }, disabled: { opacity: 0.4 },
  text: { color: '#EDF6FF', fontSize: 11, fontWeight: '700' },
  emergency: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#B42337', borderRadius: 8, minHeight: 46 },
  stop: { color: 'white', fontSize: 15, fontWeight: '900' },
});

type Move = (cmd: string, value?: number) => Promise<void>;
const gaits = [['STAND','In piedi'], ['TROT','Trotto'], ['WALK','Passo'], ['SIT','Seduto']];

export function DriveControls({ enabled, speed, setSpeed, move, children }: {
  enabled: boolean; speed: number; setSpeed: (v: number) => void; move: Move; children: ReactNode;
}) {
  return <View style={[s.panel, { width: 162 }]}>
    <Text style={s.label}>ANDATURA</Text>
    <View style={s.grid}>{gaits.map(([cmd, label]) => <Pressable key={cmd} disabled={!enabled}
      accessibilityRole="button" onPress={() => void move(`CMD:GAIT_${cmd}`)}
      style={[s.option, s.half, !enabled && s.disabled]}><Text style={s.text}>{label}</Text></Pressable>)}</View>
    <Text style={s.label}>LIMITE VELOCITÀ</Text>
    <View style={s.row}>{[25, 50, 75, 100].map(v => <Pressable key={v} onPress={() => setSpeed(v)}
      accessibilityRole="button" accessibilityState={{ selected: v === speed }}
      style={[s.option, v === speed && s.selected]}><Text style={s.text}>{v}%</Text></Pressable>)}</View>
    {children}
  </View>;
}

export function Steering({ size, enabled, move }: { size: number; enabled: boolean; move: Move }) {
  return <View style={[s.panel, { width: size + 22 }]}>
    <Text style={s.label}>DIREZIONE</Text>
    <Joystick key={String(enabled)} disabled={!enabled} size={size} onVectorChange={move} />
    <View style={s.row}>{(['L','R'] as const).map((side) => <Pressable key={side} disabled={!enabled}
      accessibilityRole="button" accessibilityLabel={side === 'L' ? 'Spostamento a sinistra' : 'Spostamento a destra'}
      onPress={() => void move(`CMD:STRAFE_${side}`)}
      style={[s.option, !enabled && s.disabled]}><Text style={s.text}>{side === 'L' ? '← SX' : 'DX →'}</Text></Pressable>)}</View>
  </View>;
}
