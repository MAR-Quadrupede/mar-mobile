import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Radio, RefreshCw, VideoOff } from 'lucide-react-native';
import { marBridge } from '@/services/marBridge';
import type { ActiveTransport } from '@/types/mar';
import { consoleColor as c, consoleRadius as r } from './consoleTheme';

type Side = 'left' | 'right';

export function CameraPanel({
  foreground,
  activeTransport,
  demoMode = false,
}: {
  foreground: boolean;
  activeTransport: ActiveTransport;
  demoMode?: boolean;
}) {
  const [side, setSide] = useState<Side>('left');
  const [nonce, setNonce] = useState(0);
  const [sample, setSample] = useState<{ side: Side; uri: string | null }>();
  const loraStandby = activeTransport === 'LORA';
  const frame = foreground && !loraStandby && !demoMode && sample?.side === side ? sample.uri : undefined;

  useEffect(() => {
    setSample(undefined);
    if (foreground && !loraStandby && !demoMode) {
      return marBridge.watchStationCamera(side, (uri) => setSample({ side, uri }));
    }
  }, [side, foreground, loraStandby, demoMode, nonce]);

  return (
    <View style={styles.panel}>
      <View style={styles.feed}>
        {loraStandby ? (
          <View style={styles.emptyState}>
            <Radio size={26} color={c.warning} />
            <Text style={styles.emptyTitle}>Video in standby su LoRa</Text>
            <Text style={styles.emptyCaption}>
              Il link radio trasporta telemetria e comandi a bassa banda.
            </Text>
          </View>
        ) : demoMode ? (
          <View style={styles.emptyState}>
            <Radio size={24} color={c.accent} />
            <Text style={styles.emptyTitle}>
              Simulazione Stereo ({side === 'left' ? 'SX' : 'DX'})
            </Text>
            <Text style={styles.emptyCaption}>
              Modalità Demo attiva · Telemetria simulata senza rover fisico
            </Text>
          </View>
        ) : frame ? (
          <Image
            accessibilityLabel="Camera rover"
            source={{ uri: frame }}
            style={StyleSheet.absoluteFill}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.emptyState}>
            <VideoOff size={24} color={c.secondary} />
            <Text style={styles.emptyTitle}>
              {frame === null ? 'Camera non raggiungibile' : 'Connessione camera…'}
            </Text>
            <Text style={styles.emptyCaption}>Stream stereo via Ground Station</Text>
          </View>
        )}

        <View style={styles.overlayBar}>
          <View style={styles.segmented}>
            {(['left', 'right'] as const).map((s) => (
              <Pressable
                key={s}
                onPress={() => setSide(s)}
                accessibilityRole="button"
                accessibilityLabel={s === 'left' ? 'Camera sinistra' : 'Camera destra'}
                accessibilityState={{ selected: s === side }}
                style={[styles.tab, s === side && styles.selected]}
              >
                <Text style={[styles.tabText, s === side && styles.selectedText]}>
                  {s === 'left' ? 'SX' : 'DX'}
                </Text>
              </Pressable>
            ))}
          </View>

          {!loraStandby && (
            <Pressable
              onPress={() => setNonce((n) => n + 1)}
              accessibilityRole="button"
              accessibilityLabel="Ricarica camera"
              style={({ pressed }) => [styles.refreshBtn, pressed && { opacity: 0.75 }]}
            >
              <RefreshCw size={14} color={c.label} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flex: 1,
    minWidth: 0,
    minHeight: 160,
    borderRadius: r.md,
    overflow: 'hidden',
    backgroundColor: c.camera,
    borderWidth: 1,
    borderColor: c.border,
  },
  feed: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: c.camera,
  },
  emptyState: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    color: c.label,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyCaption: {
    color: c.secondary,
    fontSize: 12,
    textAlign: 'center',
  },
  overlayBar: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    pointerEvents: 'box-none',
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: 'rgba(17, 18, 20, 0.82)',
    borderRadius: r.sm,
    borderWidth: 1,
    borderColor: c.border,
    padding: 2,
    gap: 2,
  },
  tab: {
    minWidth: 42,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: c.selected,
  },
  tabText: {
    color: c.secondary,
    fontSize: 12,
    fontWeight: '700',
  },
  selectedText: {
    color: c.white,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: r.sm,
    backgroundColor: 'rgba(17, 18, 20, 0.82)',
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
