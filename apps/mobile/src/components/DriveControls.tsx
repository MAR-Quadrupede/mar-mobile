import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { OctagonAlert, Play, Square } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { consoleColor as c, consoleRadius as r } from './consoleTheme';
import { Joystick } from './Joystick';

type Move = (cmd: string, value?: number) => Promise<void>;

export function EmergencyButton({ onPress }: { onPress: () => Promise<void> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Arresto di emergenza"
      style={({ pressed }) => [s.emergency, pressed && { opacity: 0.85 }]}
      onPress={() => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        void onPress();
      }}
    >
      <OctagonAlert size={16} color={c.white} />
      <Text style={s.stop}>E‑STOP</Text>
    </Pressable>
  );
}

export function Steering({
  size,
  enabled,
  activeLabel,
  move,
}: {
  size: number;
  enabled: boolean;
  activeLabel: string;
  move: Move;
}) {
  return (
    <View style={s.panel}>
      <View style={s.panelHead}>
        <Text style={s.label}>Direzione</Text>
        <Text numberOfLines={1} style={[s.vector, enabled && activeLabel !== 'Fermo' && { color: c.accent }]}>
          {activeLabel}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel="Joystick direzionale"
        accessibilityState={{ disabled: !enabled }}
        style={s.joyWrap}
      >
        <Joystick key={String(enabled)} disabled={!enabled} size={size} onVectorChange={move} />
      </View>
    </View>
  );
}

export function DriveControls({
  enabled,
  canStop,
  showResume,
  speed,
  setSpeed,
  onStop,
  onResume,
}: {
  enabled: boolean;
  canStop: boolean;
  showResume: boolean;
  speed: number;
  setSpeed: (v: number) => void;
  onStop: () => Promise<void>;
  onResume: () => Promise<void>;
}) {
  return (
    <View style={s.panel}>
      <View style={s.panelHead}>
        <Text style={s.label}>Velocità</Text>
        <Text style={s.speedValue}>{speed}%</Text>
      </View>

      <View style={s.grid}>
        {[25, 50, 75, 100].map((v) => (
          <Pressable
            key={v}
            onPress={() => setSpeed(v)}
            accessibilityRole="button"
            accessibilityState={{ selected: v === speed }}
            style={[s.option, s.half, v === speed && s.selected]}
          >
            <Text style={[s.optionText, v === speed && s.selectedText]}>{v}%</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.actions}>
        <Pressable
          disabled={!canStop}
          accessibilityRole="button"
          accessibilityLabel="Ferma rover"
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            void onStop();
          }}
          style={({ pressed }) => [
            s.stopBtn,
            !canStop && s.disabled,
            pressed && canStop && { opacity: 0.8 },
          ]}
        >
          <Square size={14} color={c.warning} fill={c.warning} />
          <Text style={s.stopBtnText}>STOP</Text>
        </Pressable>

        {showResume && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Riprendi dopo arresto di emergenza"
            onPress={() => {
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              void onResume();
            }}
            style={({ pressed }) => [s.resumeBtn, pressed && { opacity: 0.85 }]}
          >
            <Play size={14} color={c.ready} />
            <Text style={s.resumeBtnText}>Riprendi</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: r.md,
    borderWidth: 1,
    borderColor: c.border,
    padding: 10,
    gap: 8,
    justifyContent: 'space-between',
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  label: {
    color: c.secondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  vector: {
    color: c.muted,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  speedValue: {
    color: c.label,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  joyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 110,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  option: {
    minHeight: 42,
    borderRadius: r.sm,
    backgroundColor: c.raised,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  half: {
    flexBasis: '47%',
    flexGrow: 1,
  },
  selected: {
    backgroundColor: c.selected,
    borderColor: c.borderStrong,
  },
  optionText: {
    color: c.secondary,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  selectedText: {
    color: c.white,
    fontWeight: '700',
  },
  actions: {
    gap: 6,
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 42,
    borderRadius: r.sm,
    backgroundColor: c.warningFill,
    borderWidth: 1,
    borderColor: c.warningBorder,
  },
  stopBtnText: {
    color: c.warning,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  resumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 42,
    borderRadius: r.sm,
    backgroundColor: c.readyFill,
    borderWidth: 1,
    borderColor: c.readyBorder,
  },
  resumeBtnText: {
    color: c.ready,
    fontSize: 13,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
  emergency: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.dangerFill,
    borderRadius: r.sm,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  stop: {
    color: c.white,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
