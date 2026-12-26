import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, CloudDownload, AlertTriangle, Info } from 'lucide-react-native';
import { SettingRow, SettingsGroup, settingsStyles as s } from '@/components/SettingsGroup';
import { consoleColor as c, consoleRadius as r } from '@/components/consoleTheme';
import {
  formatOtaDate,
  formatRelativeTime,
  type OtaStatus,
} from '@/hooks/useOtaUpdates';

type Props = {
  status: OtaStatus;
  onCheckAndApply: () => Promise<boolean>;
};

export function OtaUpdatesScreen({ status, onCheckAndApply }: Props) {
  const isOtaLaunch = !status.isDev && !status.isEmbeddedLaunch && Boolean(status.updateId);
  const formattedDate = status.createdAt
    ? formatOtaDate(status.createdAt)
    : status.isDev
      ? 'Non disponibile in Metro dev'
      : 'Data non presente nel bundle';
  const relative = status.createdAt ? formatRelativeTime(status.createdAt) : '';

  const bannerTone = status.isEmergencyLaunch
    ? { bg: c.dangerSoft, border: c.dangerBorder, text: c.danger, label: 'Avvio di emergenza (fallback)' }
    : status.isDev
      ? { bg: c.warningFill, border: c.warningBorder, text: c.warning, label: 'Modalità sviluppo Metro' }
      : isOtaLaunch
        ? { bg: c.readyFill, border: c.readyBorder, text: c.ready, label: 'Aggiornamento OTA attivo' }
        : { bg: c.raised, border: c.borderStrong, text: c.label, label: 'Build nativa integrata' };

  const originText = status.isDev
    ? 'Metro dev server (__DEV__)'
    : isOtaLaunch
      ? 'Pacchetto OTA scaricato'
      : 'Bundle integrato nella build';

  return (
    <>
      <View style={[styles.heroCard, { backgroundColor: bannerTone.bg, borderColor: bannerTone.border }]}>
        <View style={styles.heroHeader}>
          {status.isEmergencyLaunch ? (
            <AlertTriangle size={20} color={bannerTone.text} />
          ) : isOtaLaunch ? (
            <CheckCircle2 size={20} color={bannerTone.text} />
          ) : (
            <Info size={20} color={bannerTone.text} />
          )}
          <Text style={[styles.heroTitle, { color: bannerTone.text }]}>{bannerTone.label}</Text>
        </View>

        <View style={styles.dateBlock}>
          <Text style={styles.dateLabel}>Data ultimo aggiornamento</Text>
          <Text selectable style={styles.dateValue}>
            {formattedDate}
          </Text>
          {!!relative && <Text style={styles.dateRel}>Applicato {relative}</Text>}
        </View>
      </View>

      <SettingsGroup title="Dettagli versione attiva">
        <SettingRow label="Origine lancio" value={originText} tone={isOtaLaunch ? 'ready' : 'default'} />
        <View style={s.divider} />
        <SettingRow label="Canale" value={status.channel} mono />
        <View style={s.divider} />
        <SettingRow label="Versione app" value={`${status.appVersion} (runtime ${status.runtimeVersion})`} mono />
        <View style={s.divider} />
        <SettingRow label="ID aggiornamento" value={status.updateId} mono />
        {!!status.releaseMessage && (
          <>
            <View style={s.divider} />
            <SettingRow label="Nota release" value={status.releaseMessage} />
          </>
        )}
        {status.isEmergencyLaunch && !!status.emergencyReason && (
          <>
            <View style={s.divider} />
            <SettingRow label="Motivo fallback" value={status.emergencyReason} tone="danger" />
          </>
        )}
      </SettingsGroup>

      <SettingsGroup title="Verifica su Expo EAS">
        <SettingRow
          label="Ultimo controllo"
          value={status.lastCheckedAt ? formatOtaDate(status.lastCheckedAt) : 'Mai eseguito in questa sessione'}
          mono={Boolean(status.lastCheckedAt)}
        />

        {status.checkResult === 'up-to-date' && (
          <View style={styles.feedbackOk}>
            <Text style={styles.feedbackOkText}>
              Nessun nuovo aggiornamento: l’app è già alla versione più recente.
            </Text>
          </View>
        )}

        {status.lastError && (
          <View style={styles.feedbackErr}>
            <Text style={styles.feedbackErrText}>{status.lastError}</Text>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Controlla e installa aggiornamenti OTA"
          disabled={status.checking || status.downloading}
          onPress={() => void onCheckAndApply()}
          style={({ pressed }) => [
            styles.checkBtn,
            (status.checking || status.downloading) && { opacity: 0.65 },
            pressed && { opacity: 0.85 },
          ]}
        >
          {status.checking || status.downloading ? (
            <>
              <ActivityIndicator color={c.white} size="small" />
              <Text style={styles.checkBtnText}>
                {status.downloading ? 'Download e riavvio…' : 'Controllo in corso…'}
              </Text>
            </>
          ) : (
            <>
              <CloudDownload size={17} color={c.white} />
              <Text style={styles.checkBtnText}>Controlla e aggiorna</Text>
            </>
          )}
        </Pressable>

        <Text style={s.hint}>
          Gli aggiornamenti OTA richiedono Internet prima di collegarti all’hotspot isolato MAR-GROUND-STATION.
        </Text>
      </SettingsGroup>
    </>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: r.md,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  dateBlock: {
    gap: 2,
  },
  dateLabel: {
    color: c.secondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateValue: {
    color: c.label,
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dateRel: {
    color: c.secondary,
    fontSize: 13,
  },
  feedbackOk: {
    backgroundColor: c.readyFill,
    borderColor: c.readyBorder,
    borderWidth: 1,
    borderRadius: r.sm,
    padding: 10,
  },
  feedbackOkText: {
    color: c.ready,
    fontSize: 13,
    fontWeight: '600',
  },
  feedbackErr: {
    backgroundColor: c.dangerSoft,
    borderColor: c.dangerBorder,
    borderWidth: 1,
    borderRadius: r.sm,
    padding: 10,
  },
  feedbackErrText: {
    color: c.danger,
    fontSize: 13,
    fontWeight: '500',
  },
  checkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: r.sm,
    backgroundColor: c.action,
    paddingHorizontal: 14,
  },
  checkBtnText: {
    color: c.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
