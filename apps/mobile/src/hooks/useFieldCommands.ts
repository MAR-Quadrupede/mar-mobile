import { useEffect, useRef, useState } from "react";
import { marBridge } from "@/services/marBridge";
import type { TransportMode } from "@/types/mar";

export function useFieldCommands(canControl: boolean, connected: boolean, foreground: boolean) {
  const [commandAlert, setAlert] = useState<string | null>(null);
  const moving = useRef(false);
  const [emergency, setEmergency] = useState(false);
  const emergencyPressed = useRef(false);

  async function sendCommand(command: string, speed?: number) {
    const stop = command === "CMD:STOP";
    if (!connected || (!stop && (!foreground || !canControl || emergencyPressed.current))) return;
    moving.current = !stop;
    const sent = await marBridge.sendMotion(null, command, speed).catch(() => false);
    if (!sent) {
      setAlert(stop ? "STOP non inviato: usa l’arresto fisico." : "Comando non inviato. Verifica il collegamento.");
    } else if (!stop) {
      setAlert(null);
    }
  }

  useEffect(() => {
    if (connected && !canControl && moving.current) void sendCommand("CMD:STOP", 0);
  }, [canControl, connected, foreground]);

  useEffect(() => {
    if (!connected) {
      emergencyPressed.current = false;
      setEmergency(false);
      setAlert(null);
    }
  }, [connected]);

  async function sendEstop() {
    emergencyPressed.current = true;
    setEmergency(true);
    moving.current = false;
    const sent = await marBridge.sendEstop().catch(() => false);
    setAlert(sent ? "E‑STOP richiesto. Premi Riprendi per riarmare." : "E‑STOP non confermato: usa l’arresto fisico.");
  }

  async function sendResume() {
    const sent = await marBridge.sendResume().catch(() => false);
    if (sent) {
      emergencyPressed.current = false;
      setEmergency(false);
      setAlert(null);
    } else {
      setAlert("Ripristino non confermato. Riprova.");
    }
  }

  async function setTransportMode(mode: TransportMode) {
    if (moving.current) await sendCommand("CMD:STOP", 0);
    const sent = await marBridge.setTransportMode(mode).catch(() => false);
    if (!sent) setAlert("Cambio trasporto non confermato.");
  }

  return { sendCommand, sendEstop, sendResume, setTransportMode, commandAlert, emergency };
}
