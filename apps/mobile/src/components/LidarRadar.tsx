import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle, Line, Path, G, Polygon } from "react-native-svg";
import { SECTOR_ORDER, riskColor, type FusionState } from "@/types/mar";
import { consoleColor as c } from "./consoleTheme";

type Props = {
  points: [number, number][];
  frontDistanceM: number;
  fusion: FusionState | null;
  size?: number;
};

export function LidarRadar({ points, frontDistanceM, fusion, size = 104 }: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.46;
  const maxMeters = 3.5;

  const sectorWedge = (index: number, level?: string) => {
    const upper = (level || "").toUpperCase();
    if (upper !== "MODERATE" && upper !== "HIGH" && upper !== "CRITICAL") {
      return null;
    }
    const riskCol = riskColor(upper);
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
        fillOpacity={0.16}
      />
    );
  };

  return (
    <View style={[styles.wrap, { width: size + 8 }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G>
          <Circle cx={cx} cy={cy} r={maxR} fill={c.background} />
          {SECTOR_ORDER.map((name, idx) => sectorWedge(idx, fusion?.sectors?.[name]?.level))}

          {[0.35, 0.7, 1].map((f) => (
            <Circle
              key={f}
              cx={cx}
              cy={cy}
              r={maxR * f}
              stroke="rgba(255, 255, 255, 0.1)"
              strokeWidth={0.8}
              fill="none"
            />
          ))}

          <Line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="rgba(255,255,255,0.07)" strokeWidth={0.8} />
          <Line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="rgba(255,255,255,0.07)" strokeWidth={0.8} />

          {points.slice(0, 180).map(([xM, yM], idx) => {
            const px = cx + (xM / maxMeters) * maxR;
            const py = cy - (yM / maxMeters) * maxR;
            if (Math.hypot(px - cx, py - cy) > maxR) return null;
            return <Circle key={idx} cx={px} cy={py} r={1.4} fill={c.label} />;
          })}

          <Polygon
            points={`${cx},${cy - 5} ${cx - 4},${cy + 4} ${cx},${cy + 2} ${cx + 4},${cy + 4}`}
            fill="#22C55E"
          />
        </G>
      </Svg>
      <Text style={styles.distText}>
        {frontDistanceM > 0 ? `${frontDistanceM.toFixed(2)}m` : "—"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    padding: 4,
    backgroundColor: c.background,
    borderWidth: 1,
    borderColor: c.border,
  },
  distText: {
    position: "absolute",
    bottom: 6,
    color: c.secondary,
    fontSize: 10,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
