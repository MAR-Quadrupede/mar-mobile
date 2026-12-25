import React, { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CoreSnapshot } from '@/types/mar';
import { CockpitStatus } from '@/components/CockpitStatus';
import { CameraPanel } from '@/components/CameraPanel';
import { DriveControls, EmergencyButton, Steering } from '@/components/DriveControls';

type Props = {
  snapshot: CoreSnapshot;
  foreground: boolean;
  blockedReason: string | null;
  commandAlert: string | null;
  onSendCommand: (cmd: string, speed?: number) => Promise<void>;
  onEstop: () => Promise<void>;
  onOpenFusion: () => void;
  onOpenSettings: () => void;
};

export function CockpitScreen(p: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [speed, setSpeed] = useState(50);
  const enabled = !p.blockedReason;
  const move = (cmd: string, value = speed) => p.onSendCommand(cmd, Math.min(value, speed));
  return <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 6,
    paddingLeft: insets.left + 10, paddingRight: insets.right + 10 }]}>
    <CockpitStatus snapshot={p.snapshot} reason={p.blockedReason} alert={p.commandAlert}
      onSensors={p.onOpenFusion} onSettings={p.onOpenSettings} />
    <View style={styles.row}>
      <Steering enabled={enabled} size={height < 380 ? 92 : 120} move={move} />
      <CameraPanel foreground={p.foreground} />
      <DriveControls enabled={enabled} speed={speed} setSpeed={setSpeed} move={move}>
        <EmergencyButton onPress={p.onEstop} />
      </DriveControls>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A1019', gap: 8 },
  row: { flex: 1, minHeight: 0, flexDirection: 'row', gap: 8 },
});
