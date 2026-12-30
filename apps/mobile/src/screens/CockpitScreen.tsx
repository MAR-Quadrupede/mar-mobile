import React, { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { consoleColor as c } from '@/components/consoleTheme';
import { CockpitStatus } from '@/components/CockpitStatus';
import { CameraPanel } from '@/components/CameraPanel';
import { DriveControls, EmergencyButton, Steering } from '@/components/DriveControls';
import type { CoreSnapshot } from '@/types/mar';

type Props = {
  snapshot: CoreSnapshot;
  foreground: boolean;
  blockedReason: string | null;
  commandAlert: string | null;
  isEmergencyStop: boolean;
  emergency: boolean;
  demoMode?: boolean;
  onSendCommand: (cmd: string, speed?: number) => Promise<void>;
  onEstop: () => Promise<void>;
  onResume: () => Promise<void>;
  onOpenFusion: () => void;
  onOpenSettings: () => void;
};

const CMD_LABEL: Record<string, string> = {
  'CMD:FORWARD': 'Avanti',
  'CMD:BACKWARD': 'Indietro',
  'CMD:TURN_L': 'Sinistra',
  'CMD:TURN_R': 'Destra',
  'CMD:STOP': 'Fermo',
};

export function CockpitScreen(p: Props) {
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const usableW = width - insets.left - insets.right;
  const usableH = height - insets.top - insets.bottom;
  const narrow = usableW < 540;
  const scroll = fontScale > 1.3 || usableH < 300;

  const [speed, setSpeed] = useState(50);
  const [vector, setVector] = useState('Fermo');

  const enabled = !p.blockedReason;
  const showResume = p.isEmergencyStop || p.emergency;
  const joySize = Math.max(96, Math.min(132, Math.round((usableH - 90) * 0.48)));

  const move = async (cmd: string, value = speed) => {
    const base = CMD_LABEL[cmd] ?? cmd;
    setVector(cmd === 'CMD:STOP' ? 'Fermo' : `${base} ${Math.min(value, speed)}%`);
    await p.onSendCommand(cmd, Math.min(value, speed));
  };

  const stopNow = async () => {
    setVector('Fermo');
    await p.onSendCommand('CMD:STOP', 0);
  };

  const panels = narrow ? (
    <View style={[styles.stacked, scroll && { minHeight: 440 }]}>
      <CameraPanel
        foreground={p.foreground}
        activeTransport={p.snapshot.activeTransport}
        demoMode={p.demoMode}
      />
      <View style={styles.bottomRow}>
        <View style={styles.halfCol}>
          <Steering size={108} enabled={enabled} activeLabel={vector} move={move} />
        </View>
        <View style={styles.halfCol}>
          <DriveControls
            enabled={enabled}
            canStop={p.snapshot.link === 'live'}
            showResume={showResume}
            speed={speed}
            setSpeed={setSpeed}
            onStop={stopNow}
            onResume={p.onResume}
          />
        </View>
      </View>
    </View>
  ) : (
    <View style={[styles.row, scroll && { minHeight: 280 }]}>
      <View style={[styles.sideRail, { width: Math.max(152, joySize + 28) }]}>
        <Steering size={joySize} enabled={enabled} activeLabel={vector} move={move} />
      </View>
      <CameraPanel
        foreground={p.foreground}
        activeTransport={p.snapshot.activeTransport}
        demoMode={p.demoMode}
      />
      <View style={styles.sideRail}>
        <DriveControls
          enabled={enabled}
          canStop={p.snapshot.link === 'live'}
          showResume={showResume}
          speed={speed}
          setSpeed={setSpeed}
          onStop={stopNow}
          onResume={p.onResume}
        />
      </View>
    </View>
  );

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom + 8,
          paddingLeft: insets.left + 10,
          paddingRight: insets.right + 10,
        },
      ]}
    >
      <CockpitStatus
        snapshot={p.snapshot}
        reason={p.blockedReason}
        alert={p.commandAlert}
        onSensors={p.onOpenFusion}
        onSettings={p.onOpenSettings}
        emergency={<EmergencyButton onPress={p.onEstop} />}
      />
      {scroll ? <ScrollView contentContainerStyle={{ flexGrow: 1 }}>{panels}</ScrollView> : panels}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: c.background,
    gap: 8,
  },
  row: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    gap: 8,
  },
  stacked: {
    flex: 1,
    gap: 8,
  },
  sideRail: {
    width: 174,
  },
  bottomRow: {
    flexDirection: 'row',
    gap: 8,
    minHeight: 180,
  },
  halfCol: {
    flex: 1,
  },
});
