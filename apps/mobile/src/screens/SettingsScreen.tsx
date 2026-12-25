import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { ConsoleSheet } from '@/components/ConsoleSheet';
import { EmergencyButton } from '@/components/DriveControls';
import { SettingsGroup, settingsStyles as s } from '@/components/SettingsGroup';
import { consoleColor as c } from '@/components/consoleTheme';
import { useOtaUpdates } from '@/hooks/useOtaUpdates';
import type { CoreSnapshot, ServerProfile, TransportMode } from '@/types/mar';

type Props = {
  profile: ServerProfile;
  snapshot: CoreSnapshot;
  onSetTransportMode: (mode: TransportMode) => Promise<void>;
  onLogout: () => Promise<void>;
  onClose: () => void;
  onEstop: () => Promise<void>;
};

const modes = [['AUTO', 'Automatico'], ['FORCE_IP', 'IP'], ['FORCE_LORA', 'LoRa']] as const;
function TransportSettings({ snapshot, onChange }: { snapshot: CoreSnapshot; onChange: Props['onSetTransportMode'] }) {
  return <SettingsGroup title="Trasporto rover"><View style={s.segments}>
    {modes.map(([id, label]) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: snapshot.transportMode === id }}
      style={[s.button, s.segment, snapshot.transportMode === id && s.selected]} onPress={() => void onChange(id)}>
      <Text style={s.body}>{label}</Text></Pressable>)}
  </View></SettingsGroup>;
}
function LogoutGroup({ onLogout }: { onLogout: Props['onLogout'] }) {
  return <SettingsGroup title="Sessione"><Pressable accessibilityRole="button" style={s.button}
    onPress={() => Alert.alert('Disconnettersi?', 'Per accedere di nuovo dovrai inserire la chiave operatore.', [
      { text: 'Annulla', style: 'cancel' }, { text: 'Disconnetti', style: 'destructive', onPress: () => void onLogout() },
    ])}><Text style={s.danger}>Disconnetti</Text></Pressable></SettingsGroup>;
}

export function SettingsModal(p: Props) {
  const { status, checkAndApplyOta } = useOtaUpdates();
  const [details, setDetails] = useState(false);
  return <ConsoleSheet title="Impostazioni" onClose={p.onClose} emergency={<EmergencyButton onPress={p.onEstop} />}>
    <SettingsGroup title="Ground Station">
      <Text style={s.body}>{p.profile.label}</Text>
      <Text style={s.caption}>Collegamento al rover: {p.snapshot.activeTransport === 'DISCONNECTED' ? 'non disponibile' : p.snapshot.activeTransport}</Text>
      <Pressable style={s.button} accessibilityRole="button" accessibilityState={{ expanded: details }} onPress={() => setDetails(!details)}>
        <Text style={s.action}>{details ? 'Nascondi dettagli di rete' : 'Dettagli di rete'}</Text>
      </Pressable>
      {details && <><Text style={s.caption}>{p.profile.apiBaseUrl}</Text><Text style={s.caption}>{p.profile.gatewayWsUrl}</Text></>}
    </SettingsGroup>
    <TransportSettings snapshot={p.snapshot} onChange={p.onSetTransportMode} />
    <SettingsGroup title="Aggiornamenti app">
      <Text style={s.caption}>{status.channel} · {status.runtimeVersion}</Text>
      {status.lastError && <Text style={s.danger}>{status.lastError}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel="Verifica aggiornamenti" style={s.button} onPress={checkAndApplyOta} disabled={status.checking || status.downloading}>
        {status.checking || status.downloading ? <ActivityIndicator color={c.accent} /> : <Text style={s.action}>Verifica aggiornamenti</Text>}
      </Pressable>
    </SettingsGroup>
    <LogoutGroup onLogout={p.onLogout} />
  </ConsoleSheet>;
}