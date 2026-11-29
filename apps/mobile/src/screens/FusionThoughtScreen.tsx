import React from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { SECTOR_ORDER, riskColor, type CoreSnapshot } from "@/types/mar";

type Props = {
  snapshot: CoreSnapshot;
};

export function FusionThoughtScreen({ snapshot }: Props) {
  const { telemetry, thought, fusion } = snapshot;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Telemetry Grid */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>TELEMETRIA SENSORI</Text>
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
      </View>

      {/* 8-Sector Sensor Fusion */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>SENSOR FUSION (8 SETTORI)</Text>
        <View style={styles.sectorList}>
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
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>LINE OF THOUGHT ({thought.currentStage})</Text>
        <Text style={styles.targetText}>
          Target: {thought.activeTarget.label} ({Math.round(thought.activeTarget.confidence * 100)}%)
        </Text>
        <View style={{ gap: 8, marginTop: 8 }}>
          {thought.recentThoughts.map((ev) => (
            <View key={ev.id} style={styles.thoughtItem}>
              <Text style={styles.thoughtMeta}>
                [{ev.timestamp}] {ev.stage} → {ev.chosenAction}
              </Text>
              <Text style={styles.thoughtReason}>{ev.reasoning}</Text>
            </View>
          ))}
          {thought.recentThoughts.length === 0 && (
            <Text style={styles.emptyText}>Nessun evento di ragionamento recente.</Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 12, gap: 12, backgroundColor: "#090d16" },
  card: {
    backgroundColor: "#111827",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1f2937",
  },
  sectionTitle: { color: "#9ca3af", fontSize: 11, fontWeight: "700", letterSpacing: 0.8, marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: {
    width: "48%",
    backgroundColor: "#090d16",
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#1f2937",
  },
  metricLabel: { color: "#6b7280", fontSize: 10, fontWeight: "600" },
  metricVal: { color: "#f9fafb", fontSize: 15, fontWeight: "700", marginTop: 2 },
  sectorList: { gap: 6 },
  sectorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#090d16",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    borderLeftWidth: 3,
  },
  sectorName: { color: "#e5e7eb", fontSize: 12, fontWeight: "600", width: 90 },
  sectorDist: { color: "#9ca3af", fontSize: 12 },
  sectorRisk: { fontSize: 11, fontWeight: "800" },
  targetText: { color: "#38bdf8", fontSize: 13, fontWeight: "600" },
  thoughtItem: { backgroundColor: "#090d16", padding: 8, borderRadius: 6 },
  thoughtMeta: { color: "#34d399", fontSize: 11, fontWeight: "700" },
  thoughtReason: { color: "#d1d5db", fontSize: 12, marginTop: 2 },
  emptyText: { color: "#6b7280", fontSize: 12 },
});
