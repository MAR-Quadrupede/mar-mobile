import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle, Line, Path, G, Polygon } from "react-native-svg";
import { SECTOR_ORDER, riskColor, type FusionState } from "@/types/mar";

type Props = {
  points: [number, number][];
  frontDistanceM: number;
  fusion: FusionState | null;
  size?: number;
  compact?: boolean;
};

export function LidarRadar({ points, frontDistanceM, fusion, size = 120, compact = true }: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.45;
  const maxMeters = 3.5;

  const sectorWedge = (index: number, riskCol: string) => {
    const startDeg = index * 45 - 22.5 - 90;
    const endDeg = startDeg + 45;
    const r1 = maxR * 0.22;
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
        strokeOpacity={0.28}
        strokeWidth={0.7}
      />
    );
  };

  return (
    <View style={[styles.wrap, compact ? styles.compactWrap : styles.fullWrap, { width: size + 12 }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G>
          <Circle cx={cx} cy={cy} r={maxR} fill="rgba(6, 10, 18, 0.65)" />
          {SECTOR_ORDER.map((name, idx) => {
            const sec = fusion?.sectors?.[name];
            return sectorWedge(idx, riskColor(sec?.level));
          })}

          {[0.33, 0.66, 1].map((f) => (
            <Circle
              key={f}
              cx={cx}
              cy={cy}
              r={maxR * f}
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth={0.8}
              fill="none"
            />
          ))}

          <Line
            x1={cx - maxR}
            y1={cy}
            x2={cx + maxR}
            y2={cy}
            stroke="rgba(148, 163, 184, 0.18)"
            strokeWidth={0.8}
          />
          <Line
            x1={cx}
            y1={cy - maxR}
            x2={cx}
            y2={cy + maxR}
            stroke="rgba(148, 163, 184, 0.18)"
            strokeWidth={0.8}
          />

          {points.slice(0, 180).map(([xM, yM], idx) => {
            const px = cx + (xM / maxMeters) * maxR;
            const py = cy - (yM / maxMeters) * maxR;
            if (Math.hypot(px - cx, py - cy) > maxR) return null;
            return <Circle key={idx} cx={px} cy={py} r={1.6} fill="#38bdf8" />;
          })}

          {/* Rover heading chevron */}
          <Polygon
            points={`${cx},${cy - 6} ${cx - 4.5},${cy + 4} ${cx},${cy + 2} ${cx + 4.5},${cy + 4}`}
            fill="#10b981"
          />
        </G>
      </Svg>
      <View style={styles.distPill}>
        <Text style={styles.distText}>
          {frontDistanceM > 0 ? `${frontDistanceM.toFixed(2)}m` : "—"}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    padding: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
  },
  compactWrap: {
    backgroundColor: "rgba(9, 13, 22, 0.72)",
  },
  fullWrap: {
    backgroundColor: "#0f172a",
  },
  distPill: {
    position: "absolute",
    bottom: 4,
    backgroundColor: "rgba(9, 13, 22, 0.88)",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
  },
  distText: {
    color: "#38bdf8",
    fontSize: 9,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
});
