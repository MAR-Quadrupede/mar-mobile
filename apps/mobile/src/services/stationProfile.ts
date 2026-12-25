import { DEFAULT_SERVER_PROFILES, type ServerProfile } from '@/types/mar';

export const stationIdentity = (profile: ServerProfile) => [profile.apiBaseUrl, profile.gatewayWsUrl].join('|');

export function storedStationProfile(value: string | null): ServerProfile {
  try {
    const stored = value ? JSON.parse(value) as ServerProfile : null;
    if (stored?.id === 'custom' && typeof stored.apiBaseUrl === 'string' &&
        typeof stored.gatewayWsUrl === 'string') return stored;
    if (stored && Object.prototype.hasOwnProperty.call(DEFAULT_SERVER_PROFILES, stored.id)) {
      return DEFAULT_SERVER_PROFILES[stored.id];
    }
  } catch {}
  return DEFAULT_SERVER_PROFILES.field;
}
