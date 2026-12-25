import React, { useRef, useState } from "react";
import { View, PanResponder, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";

type Props = {
  size?: number;
  disabled?: boolean;
  onVectorChange: (cmd: string, speedPercent: number) => void;
};

export function Joystick({ size = 132, disabled = false, onVectorChange }: Props) {
  const knobSize = 50;
  const maxDist = (size - knobSize) / 2;
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const lastCmdRef = useRef<string>("CMD:STOP");
  const lastSentAt = useRef<number>(0);

  const emitFromVector = (dx: number, dy: number) => {
    const dist = Math.hypot(dx, dy);
    const norm = Math.min(1, dist / maxDist);
    const speed = Math.max(15, Math.round(norm * 100));

    let cmd = "CMD:STOP";
    if (norm > 0.22) {
      if (Math.abs(dy) >= Math.abs(dx)) {
        cmd = dy < 0 ? "CMD:FORWARD" : "CMD:BACKWARD";
      } else {
        cmd = dx < 0 ? "CMD:TURN_L" : "CMD:TURN_R";
      }
    }

    const now = Date.now();
    if (cmd !== lastCmdRef.current || (cmd !== "CMD:STOP" && now - lastSentAt.current > 220)) {
      if (cmd !== lastCmdRef.current && cmd !== "CMD:STOP") {
        Haptics.selectionAsync().catch(() => {});
      }
      lastCmdRef.current = cmd;
      lastSentAt.current = now;
      current.current.onVectorChange(cmd, cmd === "CMD:STOP" ? 0 : speed);
    }
  };

  const armed = useRef(false);
  if (disabled) armed.current = false;
  const current = useRef({ disabled, onVectorChange });
  current.current = { disabled, onVectorChange };
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !current.current.disabled,
      onMoveShouldSetPanResponder: () => !current.current.disabled,
      onPanResponderGrant: () => {
        if (current.current.disabled) return;
        armed.current = true;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      },
      onPanResponderMove: (_, gesture) => {
        if (current.current.disabled || !armed.current) return;
        let dx = gesture.dx;
        let dy = gesture.dy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxDist) {
          dx = (dx / dist) * maxDist;
          dy = (dy / dist) * maxDist;
        }
        setPos({ x: dx, y: dy });
        emitFromVector(dx, dy);
      },
      onPanResponderRelease: () => {
        setPos({ x: 0, y: 0 });
        if (lastCmdRef.current !== "CMD:STOP") {
          lastCmdRef.current = "CMD:STOP";
          current.current.onVectorChange("CMD:STOP", 0);
        }
      },
      onPanResponderTerminate: () => {
        setPos({ x: 0, y: 0 });
        lastCmdRef.current = "CMD:STOP";
        current.current.onVectorChange("CMD:STOP", 0);
      },
    })
  ).current;

  return (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity: disabled ? 0.35 : 1,
        },
      ]}
      {...panResponder.panHandlers}
    >
      <View style={styles.innerRing} />
      <View
        style={[
          styles.knob,
          {
            width: knobSize,
            height: knobSize,
            borderRadius: knobSize / 2,
            transform: [{ translateX: pos.x }, { translateY: pos.y }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: "rgba(20, 22, 26, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  innerRing: {
    position: "absolute",
    width: "55%",
    height: "55%",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
  },
  knob: {
    backgroundColor: "#F4F4F5",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});
