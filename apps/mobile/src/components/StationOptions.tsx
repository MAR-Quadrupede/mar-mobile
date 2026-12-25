import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { DEFAULT_SERVER_PROFILES, type ServerProfile, type ServerProfileId } from '@/types/mar';
import { loginStyles as s } from '@/screens/loginStyles';

export const routeLabels: Record<ServerProfileId, string> = {
  field: 'Wi‑Fi campo', lab: 'LAN laboratorio', tailscale: 'Tailscale', custom: 'Indirizzo manuale',
};
const presets = ['field', 'lab', 'tailscale', 'custom'] as const;
type Props = {
  profile: ServerProfile;
  selected?: ServerProfileId;
  onChange: (profile: ServerProfile | null) => void;
  disabled: boolean;
};

export function StationOptions(p: Props) {
  const [custom, setCustom] = useState(p.profile);
  const select = (id?: ServerProfileId) => p.onChange(id === 'custom'
    ? { ...custom, id, label: routeLabels.custom } : id ? DEFAULT_SERVER_PROFILES[id] : null);
  return <View style={{ gap: 8 }}>
    <Text style={s.hint}>Scegli una rete solo se vuoi ignorare la ricerca automatica.</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {([undefined, ...presets] as const).map(id => <Pressable key={id ?? 'auto'} disabled={p.disabled}
        accessibilityRole="button" accessibilityState={{ selected: id === p.selected }} onPress={() => select(id)}
        style={[s.option, id === p.selected && s.optionSelected]}>
        <Text style={s.caption}>{id ? routeLabels[id] : 'Automatica'}</Text>
      </Pressable>)}
    </View>
    {p.selected === 'custom' && (['apiBaseUrl', 'gatewayWsUrl'] as const).map(field => <TextInput key={field}
      style={s.input} value={custom[field]} editable={!p.disabled} autoCapitalize="none" autoCorrect={false}
      accessibilityLabel={field === 'apiBaseUrl' ? 'Indirizzo HTTPS' : 'Indirizzo WSS'} keyboardType="url"
      placeholder={field === 'apiBaseUrl' ? 'https://stazione:8000' : 'wss://stazione:8765'} placeholderTextColor="#9CB0C4"
      onChangeText={value => {
        setCustom({ ...custom, [field]: value });
        p.onChange({ ...custom, [field]: value, id: 'custom', label: routeLabels.custom });
      }} />)}
  </View>;
}
