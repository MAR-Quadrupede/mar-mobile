import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle, Line, Path, G } from "react-native-svg";
import { SECTOR_ORDER, riskColor, type FusionState } from "@/types/mar";

type Props = {
  points: [number, number][];
  frontDistanceM: number;
  fusion: FusionState | null;
  size?: number;
};

export function LidarRadar({ points, frontDistanceM, fusion, size = 220 }: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.44;
  const maxMeters = 4.0;

  const sectorWedge = (index: number, riskCol: string) => {
    const startDeg = index * 45 - 22.5 - 90;
    const endDeg = startDeg + 45;
    const r1 = maxR * 0.25;
    const r2 = maxR;
    const rad = (d: number) => (d * Math.PI) / 180;
    const x1 = cx + r1 * Math.cos(rad(startDeg));
    const y1 = cy + r1 * Math.sin(rad(startDeg));
    const x2 = cx + r2 * Math.cos(rad(startDeg));
    const y2 = cy + r2 * Math.sin(rad(startDeg));
    const x3 = cx + r2 * Math.cos(rad(endDeg));
    const y3 = cy + r2 * Math.sin(rad(endDeg));
    const x4 = cx + r1 * Math.cos(rad(endDeg));
    const y4 = cy + r1 * Math.sin(rad(endDeg));
    return (
      <Path
        key={index}
        d={`M ${x1} ${y1} L ${x2} ${y2} A ${r2} ${r2} 0 0 1 ${x3} ${y3} L ${x4} ${y4} A ${r1} ${r1} 0 0 0 ${x1} ${y1} Z`}
        fill={riskCol}
        fillOpacity={0.14}
        stroke={riskCol}
        strokeOpacity={0.3}
        strokeWidth={0.8}
      />
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>RADAR LIDAR 360°</Text>
        <Text style={styles.badge}>
          FRONTE: {frontDistanceM > 0 ? `${frontDistanceM.toFixed(2)} m` : "—"}
        </Text>
      </View>

      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G>
          {SECTOR_ORDER.map((name, idx) => {
            const sec = fusion?.sectors?.[name];
            return sectorWedge(idx, riskColor(sec?.level));
          })}

          {[0.25, 0.5, 0.75, 1].map((f) => (
            <Circle
              key={f}
              cx={cx}
              cy={cy}
              r={maxR * f}
              stroke="#1f2937"
              strokeWidth={1}
              fill="none"
            />
          ))}

          <Line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="#1f2937" strokeWidth={1} />
          <Line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="#1f2937" strokeWidth={1} />

          {points.slice(0, 180).map(([xM, yM], idx) => {
            const px = cx + (xM / maxMeters) * maxR;
            const py = cy - (yM / maxMeters) * maxR;
            if (Math.hypot(px - cx, py - cy) > maxR) return null;
            return <Circle key={idx} cx={px} cy={py} r={1.8} fill="#38bdf8" />;
          })}

          <Circle cx={cx} cy={cy} r={5} fill="#10b981" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#111827",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1f2937",
    alignItems: "center",
  },
  header: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  title: { color: "#9ca3af", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  badge: { color: "#38bdf8", fontSize: 11, fontWeight: "700" },
});
