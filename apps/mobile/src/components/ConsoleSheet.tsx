import React, { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { consoleColor as c } from './consoleTheme';

export function ConsoleSheet({ title, onClose, emergency, children }: {
  title: string; onClose: () => void; emergency: ReactNode; children: ReactNode;
}) {
  return <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={onClose} supportedOrientations={['landscape', 'portrait']}>
    <SafeAreaProvider><SafeAreaView style={s.root}>
      <View style={s.bar}><Text accessibilityRole="header" style={s.title}>{title}</Text>
        <View style={s.actions}>{emergency}<Pressable accessibilityRole="button" onPress={onClose} style={s.done}><Text style={s.action}>Fine</Text></Pressable></View>
      </View>
      <ScrollView contentContainerStyle={s.body}>{children}</ScrollView>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.separator },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: c.label, fontSize: 22, fontWeight: '700', flexShrink: 1 }, done: { minHeight: 44, minWidth: 48, justifyContent: 'center', alignItems: 'center' },
  action: { color: c.accent, fontSize: 17, fontWeight: '600' }, body: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 18, gap: 18 },
});