import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Radio } from 'lucide-react-native';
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
  onConnect: (profile?: ServerProfile, key?: string) => Promise<void>;
};

export function LoginScreen(p: Props) {
  const [draft, setDraft] = useState({ route: '', key: '' });
  const [advanced, setAdvanced] = useState(false);
  const [manual, setManual] = useState<ServerProfile | null>(null);
  const station = advanced && manual ? manual : p.detected;
  const route = station ? stationIdentity(station) : '';
  const key = draft.route === route ? draft.key : '';
  const setKey = (value: string) => setDraft({ route, key: value });
  const hasKey = key.trim().length > 0;
  const action = () => station ? p.onConnect({ ...station,
    apiBaseUrl: station.apiBaseUrl.trim(), gatewayWsUrl: station.gatewayWsUrl.trim(),
  }, key) : p.onConnect();
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>
    <View style={s.card}>
      <View style={s.brandRow}><Radio size={20} color={c.accent} /><Text style={s.brand}>M.A.R. Console</Text></View>
      <Text accessibilityRole="header" style={s.title}>Ground Station</Text>
      <Text accessibilityLiveRegion="polite" style={s.caption}>{p.loading ? 'Verifica della connessione…' : station && advanced && manual ? 'Collegamento manuale' : station ? `Stazione rilevata · ${routeLabels[station.id]}` : 'Nessuna stazione rilevata. La ricerca continua in automatico.'}</Text>
      {!station && !p.loading && <Text style={s.hint}>Collegati al Wi‑Fi MAR-GROUND-STATION oppure attiva Tailscale. In campo non serve Internet.</Text>}
      {station && <TextInput style={s.input} value={key} onChangeText={setKey} editable={!p.loading} placeholder="Chiave operatore" placeholderTextColor={c.secondary} accessibilityLabel="Chiave operatore" secureTextEntry autoCapitalize="none" autoCorrect={false} />}
      {p.error && <Text accessibilityLiveRegion="polite" style={s.error}>{p.error}</Text>}
      <Pressable accessibilityRole="button" disabled={p.loading || (!!station && !hasKey)} onPress={() => void action()} style={[s.primary, (p.loading || (!!station && !hasKey)) && s.disabled]}>
        {p.loading ? <ActivityIndicator color="#DFFBF4" /> : <Text style={s.primaryText}>{station ? 'Entra nella console' : 'Cerca ora'}</Text>}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: advanced }} onPress={() => setAdvanced(!advanced)} style={s.secondary}><Text style={s.caption}>{advanced ? 'Nascondi opzioni avanzate' : 'Opzioni avanzate'}</Text></Pressable>
      {advanced && <StationOptions profile={manual ?? p.profile} selected={manual?.id} onChange={setManual} disabled={p.loading} />}
    </View>
  </ScrollView>;
}
