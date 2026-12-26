import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, Settings } from 'lucide-react-native';
import { consoleColor as c, consoleRadius as r } from './consoleTheme';
import type { CoreSnapshot } from '@/types/mar';

type Props = {
  snapshot: CoreSnapshot;
  reason: string | null;
  alert: string | null;
  onSensors: () => void;
  onSettings: () => void;
  emergency: ReactNode;
};

export function CockpitStatus({
  snapshot,
  reason,
  alert,
  onSensors,
  onSettings,
  emergency,
}: Props) {
  const { activeTransport, ipMetrics, rfMetrics, telemetry } = snapshot;
  const live = snapshot.link === 'live';

  const battery =
    live && telemetry.batteryVoltage > 0 ? `${telemetry.batteryPercent}%` : '—';
  const front =
    live && telemetry.frontDistanceMeters > 0
      ? `${telemetry.frontDistanceMeters.toFixed(2)} m`
      : '—';

  const linkText =
    activeTransport === 'DISCONNECTED'
      ? 'Offline'
      : activeTransport === 'LORA'
        ? rfMetrics?.rssiDbm != null && rfMetrics.rssiDbm > -900
          ? `LoRa ${Math.round(rfMetrics.rssiDbm)} dBm`
          : 'LoRa'
        : ipMetrics?.latencyMs != null
          ? `IP ${Math.round(ipMetrics.latencyMs)} ms`
          : 'IP';

  const dotColor =
    activeTransport === 'IP'
      ? c.ready
      : activeTransport === 'LORA'
        ? c.warning
        : c.muted;

  const isBlocked = Boolean(reason || alert);
  const statusText = [reason, alert].filter(Boolean).join(' · ') || 'Pronto';

  return (
    <View style={s.bar}>
      <View style={s.leftGroup}>
        <View style={s.pill}>
          <View style={[s.dot, { backgroundColor: dotColor }]} />
          <Text style={s.pillText}>{linkText}</Text>
        </View>

        <View style={s.metrics}>
          <Text style={s.metric}>
            Batt <Text style={s.metricVal}>{battery}</Text>
          </Text>
          <Text style={s.sep}>·</Text>
          <Text style={s.metric}>
            Fronte <Text style={s.metricVal}>{front}</Text>
          </Text>
          {live && (
            <>
              <Text style={s.sep}>·</Text>
              <Text style={s.metric}>{telemetry.fsmState}</Text>
            </>
          )}
        </View>
      </View>

      <View
        style={[
          s.statusBadge,
          isBlocked ? s.statusWarn : s.statusReady,
        ]}
      >
        <Text
          numberOfLines={1}
          accessibilityLiveRegion="polite"
          style={[s.statusText, { color: isBlocked ? c.warning : c.ready }]}
        >
          {statusText}
        </Text>
      </View>

      <View style={s.actions}>
        <Pressable
          style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
          accessibilityLabel="Sensori"
          onPress={onSensors}
        >
          <Activity size={17} color={c.label} />
        </Pressable>
        <Pressable
          style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
          accessibilityLabel="Impostazioni"
          onPress={onSettings}
        >
          <Settings size={17} color={c.label} />
        </Pressable>
        {emergency}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: c.surface,
    borderRadius: r.md,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 52,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.raised,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: r.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pillText: {
    color: c.label,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  metric: {
    color: c.secondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  metricVal: {
    color: c.label,
    fontWeight: '700',
  },
  sep: {
    color: c.muted,
    fontSize: 12,
  },
  statusBadge: {
    flexShrink: 1,
    maxWidth: 260,
    borderRadius: r.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusReady: {
    backgroundColor: c.readyFill,
    borderColor: c.readyBorder,
  },
  statusWarn: {
    backgroundColor: c.warningFill,
    borderColor: c.warningBorder,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    minWidth: 40,
    minHeight: 40,
    borderRadius: r.sm,
    backgroundColor: c.raised,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
