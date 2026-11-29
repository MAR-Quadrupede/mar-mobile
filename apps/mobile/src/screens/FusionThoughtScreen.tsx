import React from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { X, Brain, Activity } from "lucide-react-native";
import { SECTOR_ORDER, riskColor, type CoreSnapshot } from "@/types/mar";

type Props = {
  snapshot: CoreSnapshot;
  onClose: () => void;
};

export function FusionThoughtDrawer({ snapshot, onClose }: Props) {
  const { telemetry, thought, fusion } = snapshot;

  return (
    <View style={styles.backdrop}>
      <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={onClose} />
      <View style={styles.drawer}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Brain size={15} color="#38bdf8" />
            <Text style={styles.headerTitle}>SENSOR FUSION & AI</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={16} color="#e2e8f0" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Telemetry Grid */}
          <View style={styles.grid}>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>LiDAR Fronte</Text>
              <Text style={styles.metricVal}>{telemetry.frontDistanceMeters.toFixed(2)} m</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Ultrasuoni</Text>
              <Text style={styles.metricVal}>{telemetry.ultrasonicMeters.toFixed(2)} m</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Roll / Pitch</Text>
              <Text style={styles.metricVal}>
                {telemetry.rollDegrees.toFixed(1)}° / {telemetry.pitchDegrees.toFixed(1)}°
              </Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Punti LiDAR</Text>
              <Text style={styles.metricVal}>{telemetry.lidarPoints}</Text>
            </View>
          </View>

          {/* 8-Sector Sensor Fusion */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Activity size={12} color="#94a3b8" />
              <Text style={styles.sectionTitle}>FUSION 8 SETTORI</Text>
            </View>
            <View style={styles.sectorGrid}>
              {SECTOR_ORDER.map((name) => {
                const sec = fusion?.sectors?.[name];
                const col = riskColor(sec?.level);
                return (
                  <View key={name} style={[styles.sectorRow, { borderLeftColor: col }]}>
                    <Text style={styles.sectorName}>{name}</Text>
                    <Text style={styles.sectorDist}>
                      {sec?.fused_dist_cm != null ? `${sec.fused_dist_cm.toFixed(0)} cm` : "—"}
                    </Text>
                    <Text style={[styles.sectorRisk, { color: col }]}>{sec?.level || "LOW"}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Line of Thought */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>LINE OF THOUGHT ({thought.currentStage})</Text>
            <Text style={styles.targetText}>
              Target: {thought.activeTarget.label} ({Math.round(thought.activeTarget.confidence * 100)}%)
            </Text>
            <View style={{ gap: 6, marginTop: 6 }}>
              {thought.recentThoughts.map((ev) => (
                <View key={ev.id} style={styles.thoughtItem}>
                  <Text style={styles.thoughtMeta}>
                    [{ev.timestamp}] {ev.chosenAction}
                  </Text>
                  <Text style={styles.thoughtReason}>{ev.reasoning}</Text>
                </View>
              ))}
              {thought.recentThoughts.length === 0 && (
                <Text style={styles.emptyText}>Nessun evento recente.</Text>
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    backgroundColor: "rgba(2, 6, 14, 0.55)",
    zIndex: 50,
  },
  dismissArea: { flex: 1 },
  drawer: {
    width: 340,
    maxWidth: "85%",
    backgroundColor: "rgba(15, 23, 42, 0.96)",
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255, 255, 255, 0.14)",
    paddingTop: 12,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerTitle: { color: "#f8fafc", fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  closeBtn: {
    padding: 5,
    borderRadius: 6,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  scroll: { padding: 14, gap: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: {
    width: "48%",
    backgroundColor: "rgba(6, 9, 17, 0.8)",
    padding: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  metricLabel: { color: "#64748b", fontSize: 10, fontWeight: "700" },
  metricVal: { color: "#f8fafc", fontSize: 14, fontWeight: "800", marginTop: 2 },
  section: { gap: 6 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 5 },
  sectionTitle: { color: "#94a3b8", fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  sectorGrid: { gap: 5 },
  sectorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(6, 9, 17, 0.8)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderLeftWidth: 3,
  },
  sectorName: { color: "#e2e8f0", fontSize: 11, fontWeight: "600", width: 85 },
  sectorDist: { color: "#94a3b8", fontSize: 11 },
  sectorRisk: { fontSize: 10, fontWeight: "800" },
  targetText: { color: "#38bdf8", fontSize: 12, fontWeight: "700" },
  thoughtItem: { backgroundColor: "rgba(6, 9, 17, 0.8)", padding: 8, borderRadius: 6 },
  thoughtMeta: { color: "#34d399", fontSize: 10, fontWeight: "800" },
  thoughtReason: { color: "#cbd5e1", fontSize: 11, marginTop: 2 },
  emptyText: { color: "#64748b", fontSize: 11 },
});
