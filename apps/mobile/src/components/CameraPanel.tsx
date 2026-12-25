import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { VideoOff } from 'lucide-react-native';
import { marBridge } from '@/services/marBridge';

type Side = 'left' | 'right';
export function CameraPanel({ foreground }: { foreground: boolean }) {
  const [side, setSide] = useState<Side>('left');
  const [frame, setFrame] = useState<string | null>();
  useEffect(() => {
    setFrame(undefined);
    if (foreground) return marBridge.watchStationCamera(side, setFrame);
  }, [side, foreground]);
  return <View style={styles.panel}>
    <View style={styles.header}><Text style={styles.title}>CAMERA</Text>
      {(['left', 'right'] as const).map(s => <Pressable key={s} onPress={() => setSide(s)}
        accessibilityRole="button" accessibilityState={{ selected: s === side }} style={[styles.tab, s === side && styles.selected]}>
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
  panel: { flex: 1, minWidth: 0, borderRadius: 12, overflow: 'hidden', backgroundColor: '#111D2B', borderColor: '#2A3A4B', borderWidth: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4 },
  title: { color: '#EDF6FF', fontSize: 12, fontWeight: '700' },
  tab: { paddingHorizontal: 12, minHeight: 34, justifyContent: 'center', borderRadius: 6 },
  selected: { backgroundColor: '#264A51' },
  feed: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 5, backgroundColor: '#050910' },
  caption: { color: '#91A9C0', fontSize: 11 },
});
