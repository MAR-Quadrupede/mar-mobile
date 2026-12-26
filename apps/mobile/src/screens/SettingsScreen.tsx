import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { ConsoleSheet } from '@/components/ConsoleSheet';
import { EmergencyButton } from '@/components/DriveControls';
import { SettingRow, SettingsGroup, settingsStyles as s } from '@/components/SettingsGroup';
import { consoleColor as c } from '@/components/consoleTheme';
import { formatOtaDate, useOtaUpdates } from '@/hooks/useOtaUpdates';
import { OtaUpdatesScreen } from '@/screens/OtaUpdatesScreen';
import type { CoreSnapshot, ServerProfile, TransportMode } from '@/types/mar';

type Props = {
  profile: ServerProfile;
  snapshot: CoreSnapshot;
  onSetTransportMode: (mode: TransportMode) => Promise<void>;
  onLogout: () => Promise<void>;
  onClose: () => void;
  onEstop: () => Promise<void>;
};

const modes = [
  ['AUTO', 'Automatico'],
  ['FORCE_IP', 'Solo IP'],
  ['FORCE_LORA', 'Solo LoRa'],
] as const;

export function SettingsModal(p: Props) {
  const { status, checkAndApplyOta } = useOtaUpdates();
  const [screen, setScreen] = useState<'main' | 'ota'>('main');
  const [details, setDetails] = useState(false);

  const otaPreviewDate = status.createdAt
    ? formatOtaDate(status.createdAt)
    : status.isDev
      ? 'Sviluppo Metro'
      : 'Bundle integrato';

  const otaBadgeText = status.isDev
    ? 'DEV'
    : !status.isEmbeddedLaunch
      ? 'OTA'
      : 'NATIVA';

  return (
    <ConsoleSheet
      title={screen === 'ota' ? 'Aggiornamenti OTA' : 'Impostazioni'}
      onBack={screen === 'ota' ? () => setScreen('main') : undefined}
      backLabel="Impostazioni"
      onClose={p.onClose}
      emergency={<EmergencyButton onPress={p.onEstop} />}
    >
      {screen === 'ota' ? (
        <OtaUpdatesScreen status={status} onCheckAndApply={checkAndApplyOta} />
      ) : (
        <>
          <SettingsGroup title="Ground Station">
            <SettingRow label="Profilo attivo" value={p.profile.label} />
            <View style={s.divider} />
            <SettingRow
              label="Collegamento rover"
              value={
                p.snapshot.activeTransport === 'DISCONNECTED'
                  ? 'Non disponibile'
                  : p.snapshot.activeTransport
              }
              tone={
                p.snapshot.activeTransport === 'IP'
                  ? 'ready'
                  : p.snapshot.activeTransport === 'LORA'
                    ? 'warning'
                    : 'default'
              }
            />
            <Pressable
              style={s.button}
              accessibilityRole="button"
              accessibilityState={{ expanded: details }}
              onPress={() => setDetails(!details)}
            >
              <Text style={s.action}>
                {details ? 'Nascondi indirizzi di rete' : 'Mostra indirizzi di rete'}
              </Text>
            </Pressable>
            {details && (
              <View style={{ gap: 6 }}>
                <SettingRow label="REST HTTPS" value={p.profile.apiBaseUrl} mono />
                <SettingRow label="Gateway WSS" value={p.profile.gatewayWsUrl} mono />
              </View>
            )}
          </SettingsGroup>

          <SettingsGroup title="Trasporto rover">
            <View style={s.segments}>
              {modes.map(([id, label]) => {
                const selected = p.snapshot.transportMode === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[s.button, s.segment, selected && s.selected]}
                    onPress={() => void p.onSetTransportMode(id)}
                  >
                    <Text style={[s.body, selected && { color: c.white, fontWeight: '700' }]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </SettingsGroup>

          <SettingsGroup title="Aggiornamenti app (OTA)">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Apri schermata aggiornamenti OTA"
              onPress={() => setScreen('ota')}
              style={({ pressed }) => [styles.otaRow, pressed && { opacity: 0.75 }]}
            >
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.otaTitleRow}>
                  <Text style={s.body}>Stato e cronologia OTA</Text>
                  <View style={styles.otaBadge}>
                    <Text style={styles.otaBadgeText}>{otaBadgeText}</Text>
                  </View>
                </View>
                <Text style={s.hint}>Ultimo aggiornamento: {otaPreviewDate}</Text>
              </View>
              <ChevronRight size={18} color={c.secondary} />
            </Pressable>
          </SettingsGroup>

          <SettingsGroup title="Sessione">
            <Pressable
              accessibilityRole="button"
              style={s.button}
              onPress={() =>
                Alert.alert(
                  'Disconnettersi?',
                  'Per accedere di nuovo dovrai inserire la chiave operatore.',
                  [
                    { text: 'Annulla', style: 'cancel' },
                    { text: 'Disconnetti', style: 'destructive', onPress: () => void p.onLogout() },
                  ]
                )
              }
            >
              <Text style={s.danger}>Disconnetti operatore</Text>
            </Pressable>
          </SettingsGroup>
        </>
      )}
    </ConsoleSheet>
  );
}

const styles = StyleSheet.create({
  otaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
  },
  otaTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  otaBadge: {
    backgroundColor: c.raised,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  otaBadgeText: {
    color: c.accent,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
});
