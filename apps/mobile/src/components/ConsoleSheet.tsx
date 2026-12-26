import React, { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { consoleColor as c } from './consoleTheme';

export function ConsoleSheet({
  title,
  onClose,
  onBack,
  backLabel = 'Indietro',
  emergency,
  children,
}: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
  backLabel?: string;
  emergency: ReactNode;
  children: ReactNode;
}) {
  return (
    <Modal
      visible
      animationType="none"
      presentationStyle="fullScreen"
      onRequestClose={onBack ?? onClose}
      supportedOrientations={['landscape', 'portrait']}
    >
      <SafeAreaProvider>
        <SafeAreaView style={s.root}>
          <View style={s.bar}>
            <View style={s.left}>
              {onBack && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={backLabel}
                  onPress={onBack}
                  style={s.backBtn}
                >
                  <ChevronLeft size={18} color={c.accent} />
                  <Text style={s.backText}>{backLabel}</Text>
                </Pressable>
              )}
              <Text accessibilityRole="header" numberOfLines={1} style={s.title}>
                {title}
              </Text>
            </View>
            <View style={s.actions}>
              {emergency}
              <Pressable accessibilityRole="button" onPress={onClose} style={s.done}>
                <Text style={s.action}>Fine</Text>
              </Pressable>
            </View>
          </View>
          <ScrollView contentContainerStyle={s.body}>{children}</ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: c.surface,
    borderBottomWidth: 1,
    borderColor: c.border,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 40,
    paddingRight: 8,
  },
  backText: { color: c.accent, fontSize: 15, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: c.label, fontSize: 19, fontWeight: '700', flexShrink: 1, letterSpacing: -0.3 },
  done: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: c.raised,
    borderWidth: 1,
    borderColor: c.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  action: { color: c.label, fontSize: 14, fontWeight: '600' },
  body: {
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    padding: 16,
    gap: 16,
  },
});
