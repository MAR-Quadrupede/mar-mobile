import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ChevronDown, ChevronUp, CloudDownload, Eye, EyeOff, Radio } from 'lucide-react-native';
import type { ServerProfile } from '@/types/mar';
import { stationIdentity } from '@/services/stationProfile';
import { StationOptions, routeLabels } from '@/components/StationOptions';
import { loginStyles as s } from './loginStyles';
import { consoleColor as c } from '@/components/consoleTheme';

type Props = {
  profile: ServerProfile;
  detected: ServerProfile | null;
  loading: boolean;
  error: string | null;
  otaSummary: string;
  onConnect: (profile?: ServerProfile, key?: string) => Promise<void>;
  onEnterDemo?: () => void;
  onOpenOta: () => void;
};

export function LoginScreen(p: Props) {
  const [draft, setDraft] = useState({ route: '', key: '' });
  const [showKey, setShowKey] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [manual, setManual] = useState<ServerProfile | null>(null);

  const station = advanced && manual ? manual : p.detected;
  const route = station ? stationIdentity(station) : '';
  const key = draft.route === route ? draft.key : '';
  const setKey = (value: string) => setDraft({ route, key: value });
  const hasKey = key.trim().length > 0;

  const action = () =>
    station
      ? p.onConnect(
          {
            ...station,
            apiBaseUrl: station.apiBaseUrl.trim(),
            gatewayWsUrl: station.gatewayWsUrl.trim(),
          },
          key
        )
      : p.onConnect();

  const statusText = p.loading
    ? 'Ricerca…'
    : station && advanced && manual
      ? 'Manuale'
      : station
        ? routeLabels[station.id]
        : 'In attesa';

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>
      <View style={s.card}>
        <View style={s.headerRow}>
          <View style={s.brandRow}>
            <Radio size={16} color={c.accent} />
            <Text style={s.brand}>M.A.R. Console</Text>
          </View>
          <View style={s.statusPill}>
            <View
              style={[
                s.dot,
                {
                  backgroundColor: p.loading
                    ? c.warning
                    : station
                      ? c.ready
                      : c.muted,
                },
              ]}
            />
            <Text style={s.statusPillText}>{statusText}</Text>
          </View>
        </View>

        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={s.title}>
            Ground Station
          </Text>
          <Text accessibilityLiveRegion="polite" style={s.hint}>
            {p.loading
              ? 'Verifica del collegamento alla stazione…'
              : station
                ? `Stazione pronta su ${routeLabels[station.id]}. Inserisci la chiave operatore.`
                : 'Collegati al Wi‑Fi MAR-GROUND-STATION oppure attiva Tailscale. La ricerca continua in automatico.'}
          </Text>
        </View>

        {station && (
          <View style={s.inputWrap}>
            <TextInput
              style={s.inputField}
              value={key}
              onChangeText={setKey}
              editable={!p.loading}
              placeholder="Chiave operatore"
              placeholderTextColor={c.muted}
              accessibilityLabel="Chiave operatore"
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={() => {
                if (hasKey && !p.loading) void action();
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showKey ? 'Nascondi chiave' : 'Mostra chiave'}
              onPress={() => setShowKey((v) => !v)}
              style={s.eyeBtn}
            >
              {showKey ? (
                <EyeOff size={17} color={c.secondary} />
              ) : (
                <Eye size={17} color={c.secondary} />
              )}
            </Pressable>
          </View>
        )}

        {p.error && (
          <View style={s.errorBox}>
            <Text accessibilityLiveRegion="polite" style={s.error}>
              {p.error}
            </Text>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          disabled={p.loading || (!!station && !hasKey)}
          onPress={() => void action()}
          style={({ pressed }) => [
            s.primary,
            (p.loading || (!!station && !hasKey)) && s.disabled,
            pressed && { opacity: 0.85 },
          ]}
        >
          {p.loading ? (
            <ActivityIndicator color={c.white} />
          ) : (
            <Text style={s.primaryText}>
              {station ? 'Entra nella console' : 'Cerca Ground Station'}
            </Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: advanced }}
          onPress={() => setAdvanced(!advanced)}
          style={s.secondary}
        >
          <Text style={s.secondaryText}>Rete e opzioni avanzate</Text>
          {advanced ? (
            <ChevronUp size={15} color={c.secondary} />
          ) : (
            <ChevronDown size={15} color={c.secondary} />
          )}
        </Pressable>

        {advanced && (
          <StationOptions
            profile={manual ?? p.profile}
            selected={manual?.id}
            onChange={setManual}
            disabled={p.loading}
          />
        )}

        {p.onEnterDemo && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Avvia modalità demo simulata"
            onPress={p.onEnterDemo}
            style={s.secondary}
          >
            <Text style={s.secondaryText}>Modalità Demo (Simulazione)</Text>
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Apri aggiornamenti app OTA"
          onPress={p.onOpenOta}
          style={[s.secondary, { borderTopWidth: 1, borderColor: c.separator, paddingTop: 10, marginTop: 2 }]}
        >
          <CloudDownload size={14} color={c.secondary} />
          <Text style={s.secondaryText}>Aggiornamenti OTA · {p.otaSummary}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
