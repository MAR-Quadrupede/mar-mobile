import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ConsoleSheet } from '@/components/ConsoleSheet';
import { EmergencyButton } from '@/components/DriveControls';
import { SettingRow, SettingsGroup, settingsStyles as s } from '@/components/SettingsGroup';
import { LidarRadar } from '@/components/LidarRadar';
import { consoleColor as c } from '@/components/consoleTheme';
import { SECTOR_ORDER, type CoreSnapshot } from '@/types/mar';

type Props = {
  snapshot: CoreSnapshot;
  onClose: () => void;
  onEstop: () => Promise<void>;
};

export function FusionThoughtDrawer({ snapshot: q, onClose, onEstop }: Props) {
  const { width } = useWindowDimensions();
  const wide = width >= 660;
  const { telemetry: t, fusion, thought, rfMetrics: radio, ipMetrics: ip } = q;
  const live = q.link === 'live';

  const distance = (m: number) => (live && m > 0 ? `${m.toFixed(2)} m` : '—');
  const serial = q.hardware?.serial;
  const motionConnected =
    typeof serial?.motion_connected === 'boolean'
      ? serial.motion_connected
        ? 'Connesso'
        : 'Scollegato'
      : '—';

  const leftCol = (
    <View style={styles.col}>
      <SettingsGroup title="Mappa LiDAR">
        <View
          accessible
          accessibilityLabel="Mappa LiDAR. Le distanze sono riportate sotto."
          style={{ alignItems: 'center', paddingVertical: 4 }}
        >
          <LidarRadar
            points={live ? q.lidarPointsCloud : []}
            frontDistanceM={live ? t.frontDistanceMeters : 0}
            fusion={live ? fusion : null}
            size={172}
          />
        </View>
        {!live && <Text style={s.hint}>Telemetria in attesa di collegamento</Text>}
      </SettingsGroup>

      <SettingsGroup title="Misure istantanee">
        <SettingRow label="Distanza frontale" value={distance(t.frontDistanceMeters)} mono />
        <View style={s.divider} />
        <SettingRow label="Ultrasuoni" value={distance(t.ultrasonicMeters)} mono />
        <View style={s.divider} />
        <SettingRow
          label="Rollio / Beccheggio"
          value={live ? `${t.rollDegrees.toFixed(1)}° / ${t.pitchDegrees.toFixed(1)}°` : '—'}
          mono
        />
        <View style={s.divider} />
        <SettingRow label="Punti LiDAR" value={live && t.lidarPoints > 0 ? String(t.lidarPoints) : '—'} mono />
        <View style={s.divider} />
        <SettingRow
          label="Batteria"
          value={
            live && t.batteryVoltage > 0
              ? `${t.batteryVoltage.toFixed(1)} V (${t.batteryPercent}%)`
              : '—'
          }
          mono
        />
      </SettingsGroup>
    </View>
  );

  const rightCol = (
    <View style={styles.col}>
      <SettingsGroup title="Collegamento e stato">
        <SettingRow
          label="Trasporto attivo"
          value={q.activeTransport === 'DISCONNECTED' ? 'Offline' : q.activeTransport}
          tone={
            q.activeTransport === 'IP'
              ? 'ready'
              : q.activeTransport === 'LORA'
                ? 'warning'
                : 'default'
          }
        />
        <View style={s.divider} />
        <SettingRow
          label="Latenza IP"
          value={ip?.connected && ip.latencyMs != null ? `${Math.round(ip.latencyMs)} ms` : '—'}
          mono
        />
        <View style={s.divider} />
        <SettingRow
          label="Radio LoRa"
          value={
            live && radio?.linkAlive
              ? `${radio.rssiDbm ?? '—'} dBm / ${radio.snrDb ?? '—'} dB`
              : 'Non attiva'
          }
          mono
        />
        <View style={s.divider} />
        <SettingRow
          label="Pacchetti TX / RX"
          value={live && radio ? `${radio.txCount} / ${radio.rxCount}` : '—'}
          mono
        />
        <View style={s.divider} />
        <SettingRow label="Controller motori" value={motionConnected} />
        <View style={s.divider} />
        <SettingRow
          label="Stato FSM"
          value={live ? t.fsmState : '—'}
          tone={t.fsmState === 'EMERGENCY_STOP' ? 'danger' : 'default'}
        />
        {live && !!thought.currentDecision.justification && (
          <Text style={s.hint}>{thought.currentDecision.justification}</Text>
        )}
      </SettingsGroup>

      {live && (
        <>
          <SettingsGroup title="Settori fusione">
            {SECTOR_ORDER.map((name, idx) => {
              const sector = fusion?.sectors?.[name];
              const value =
                sector?.fused_dist_cm == null ? '—' : `${Math.round(sector.fused_dist_cm)} cm`;
              const text = sector?.level ? `${value} · ${sector.level}` : value;
              return (
                <React.Fragment key={name}>
                  {idx > 0 && <View style={s.divider} />}
                  <SettingRow
                    label={name}
                    value={text}
                    mono
                    tone={
                      sector?.level === 'CRITICAL'
                        ? 'danger'
                        : sector?.level === 'HIGH' || sector?.level === 'MODERATE'
                          ? 'warning'
                          : 'default'
                    }
                  />
                </React.Fragment>
              );
            })}
          </SettingsGroup>

          <SettingsGroup title="Decisioni recenti">
            {thought.recentThoughts.length ? (
              thought.recentThoughts.slice(0, 6).map((event, idx) => (
                <React.Fragment key={event.id}>
                  {idx > 0 && <View style={s.divider} />}
                  <View style={{ gap: 2 }}>
                    <SettingRow label={event.chosenAction} value={event.timestamp} mono />
                    <Text style={s.hint}>{event.reasoning}</Text>
                  </View>
                </React.Fragment>
              ))
            ) : (
              <Text style={s.hint}>Nessun evento recente.</Text>
            )}
          </SettingsGroup>
        </>
      )}
    </View>
  );

  return (
    <ConsoleSheet
      title="Sensori e diagnostica"
      onClose={onClose}
      emergency={<EmergencyButton onPress={onEstop} />}
    >
      <View style={[styles.grid, wide && styles.gridWide]}>
        {leftCol}
        {rightCol}
      </View>
    </ConsoleSheet>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 16 },
  gridWide: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { flex: 1, minWidth: 0, gap: 16 },
});
