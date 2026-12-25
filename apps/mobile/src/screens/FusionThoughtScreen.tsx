import React from 'react';
import { Text, View } from 'react-native';
import { ConsoleSheet } from '@/components/ConsoleSheet';
import { EmergencyButton } from '@/components/DriveControls';
import { SettingsGroup, settingsStyles as s } from '@/components/SettingsGroup';
import { LidarRadar } from '@/components/LidarRadar';
import { SECTOR_ORDER, type CoreSnapshot } from '@/types/mar';

function Metric({ name, value }: { name: string; value: string }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
    <Text style={s.body}>{name}</Text><Text style={s.caption}>{value}</Text></View>;
}

function SensorDetails({ snapshot: q }: { snapshot: CoreSnapshot }) {
  if (q.link !== 'live') return null;
  return <>
    <SettingsGroup title="Distanza per settore">{SECTOR_ORDER.map(name => {
      const sector = q.fusion?.sectors?.[name];
      const value = sector?.fused_dist_cm == null ? '—' : `${Math.round(sector.fused_dist_cm)} cm`;
      return <Metric key={name} name={name} value={sector?.level ? `${value} · ${sector.level}` : value} />;
    })}</SettingsGroup>
    <SettingsGroup title="Decisioni recenti">{q.thought.recentThoughts.slice(0, 8).map(event =>
      <View key={event.id}><Metric name={event.chosenAction} value={event.timestamp} /><Text style={s.caption}>{event.reasoning}</Text></View>)}
      {!q.thought.recentThoughts.length && <Text style={s.caption}>Nessun evento recente.</Text>}
    </SettingsGroup>
  </>;
}

type Props = { snapshot: CoreSnapshot; onClose: () => void; onEstop: () => Promise<void> };
export function FusionThoughtDrawer(p: Props) {
  const { snapshot: q } = p;
  const { telemetry: t, fusion, thought, rfMetrics: radio } = q;
  const live = q.link === 'live';
  const distance = (m: number) => live && m > 0 ? `${m.toFixed(2)} m` : '—';
  return <ConsoleSheet title="Sensori" onClose={p.onClose} emergency={<EmergencyButton onPress={p.onEstop} />}>
    <SettingsGroup title="Mappa LiDAR"><View accessible accessibilityLabel="Mappa LiDAR. Le distanze sono riportate sotto." style={{ alignItems: 'center' }}>
      <LidarRadar points={live ? q.lidarPointsCloud : []} frontDistanceM={live ? t.frontDistanceMeters : 0} fusion={live ? fusion : null} size={160} />
    </View>{!live && <Text style={s.caption}>Telemetria non disponibile</Text>}</SettingsGroup>
    <SettingsGroup title="Misure"><Metric name="Distanza frontale" value={distance(t.frontDistanceMeters)} /><Metric name="Ultrasuoni" value={distance(t.ultrasonicMeters)} />
      <Metric name="Rollio / beccheggio" value={live ? `${t.rollDegrees.toFixed(1)}° / ${t.pitchDegrees.toFixed(1)}°` : '—'} />
      <Metric name="Punti LiDAR" value={live ? String(t.lidarPoints) : '—'} /></SettingsGroup>
    <SettingsGroup title="Collegamento e stato"><Metric name="Trasporto" value={q.activeTransport === 'DISCONNECTED' ? 'Non disponibile' : q.activeTransport} />
      <Metric name="Radio LoRa" value={live && radio?.linkAlive ? `${radio.rssiDbm ?? '—'} dBm / ${radio.snrDb ?? '—'} dB` : 'Non disponibile'} />
      <Metric name="Pacchetti TX / RX" value={live && radio ? `${radio.txCount} / ${radio.rxCount}` : '—'} />
      <Metric name="Stato rover" value={live ? t.fsmState : '—'} />
      {live && !!thought.currentDecision.justification && <Text style={s.caption}>{thought.currentDecision.justification}</Text>}</SettingsGroup>
    <SensorDetails snapshot={q} />
  </ConsoleSheet>;
}