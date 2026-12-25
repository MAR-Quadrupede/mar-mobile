import React, { useState } from 'react';
import { ScrollView, View, StyleSheet, useWindowDimensions } from 'react-native';
import { consoleColor as c } from '@/components/consoleTheme';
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
  const { height, width, fontScale } = useWindowDimensions();
  const narrow = width - insets.left - insets.right < 490;
  const [speed, setSpeed] = useState(50);
  const enabled = !p.blockedReason;
  const move = (cmd: string, value = speed) => p.onSendCommand(cmd, Math.min(value, speed));
  const scroll = fontScale > 1.3 || height - insets.top - insets.bottom < 310;
  const panels = <View style={[styles.row, narrow && styles.stacked, scroll && { minHeight: narrow ? 420 : 290 }]}>

      {!narrow && <Steering enabled={enabled} size={height < 380 ? 92 : 120} move={move} />}
      <CameraPanel foreground={p.foreground} />
      <View style={narrow ? styles.sideBySide : styles.rail}>
        {narrow && <Steering enabled={enabled} size={92} move={move} />}
        <DriveControls enabled={enabled} speed={speed} setSpeed={setSpeed} move={move} />
      </View>
    </View>;
  return <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 6,
    paddingLeft: insets.left + 10, paddingRight: insets.right + 10 }]}>
    <CockpitStatus snapshot={p.snapshot} reason={p.blockedReason} alert={p.commandAlert}
      onSensors={p.onOpenFusion} onSettings={p.onOpenSettings} emergency={<EmergencyButton onPress={p.onEstop} />} />
    {scroll ? <ScrollView contentContainerStyle={{ flexGrow: 1 }}>{panels}</ScrollView> : panels}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background, gap: 8 },
  row: { flex: 1, minHeight: 0, flexDirection: 'row', gap: 8 },
  stacked: { flexDirection: 'column' },
  rail: { width: 212 },
  sideBySide: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
});
