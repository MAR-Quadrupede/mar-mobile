import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { VideoOff } from 'lucide-react-native';
import { marBridge } from '@/services/marBridge';
import { consoleColor as c } from './consoleTheme';

type Side = 'left' | 'right';
export function CameraPanel({ foreground }: { foreground: boolean }) {
  const [side, setSide] = useState<Side>('left');
  const [sample, setSample] = useState<{ side: Side; uri: string | null }>();
  const frame = foreground && sample?.side === side ? sample.uri : undefined;
  useEffect(() => {
    setSample(undefined);
    if (foreground) return marBridge.watchStationCamera(side, uri => setSample({ side, uri }));
  }, [side, foreground]);
  return <View style={styles.panel}>
    <View style={styles.header}><Text accessibilityRole="header" style={styles.title}>Camera</Text>
      {(['left', 'right'] as const).map(s => <Pressable key={s} onPress={() => setSide(s)}
        accessibilityRole="button" accessibilityLabel={s === 'left' ? 'Camera sinistra' : 'Camera destra'}
        accessibilityState={{ selected: s === side }} style={[styles.tab, s === side && styles.selected]}>
        <Text style={styles.title}>{s === 'left' ? 'SX' : 'DX'}</Text>
      </Pressable>)}
    </View>
    <View style={styles.feed}>{frame ? <Image accessibilityLabel="Camera rover" source={{ uri: frame }}
      style={StyleSheet.absoluteFill} resizeMode="contain" /> : <>
      <VideoOff size={24} color="#91A9C0" />
      <Text style={styles.title}>{frame === null ? 'Camera non raggiungibile' : 'Connessione camera…'}</Text>
      <Text style={styles.caption}>Video via Ground Station</Text>
    </>}</View>
  </View>;
}

const styles = StyleSheet.create({
  panel: { flex: 1, minWidth: 0, borderRadius: 16, overflow: 'hidden', backgroundColor: c.surface },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4 },
  title: { color: c.label, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  tab: { paddingHorizontal: 10, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  selected: { backgroundColor: c.selected },
  feed: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 5, paddingHorizontal: 8, backgroundColor: c.camera },
  caption: { color: c.secondary, fontSize: 12, textAlign: 'center' },
});
