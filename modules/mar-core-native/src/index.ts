import { requireOptionalNativeModule, EventEmitter } from "expo-modules-core";

export type MarSubscription = { remove: () => void };

export type LiveLinkState = "offline" | "connecting" | "live" | "reconnecting";

export type AuthSession = {
  token: string;
  user: {
    id: string;
    username: string;
    isAdmin: boolean;
  };
};

export type ControlLockState = {
  isHeld: boolean;
  holderUserId: string | null;
  holderUsername: string | null;
  expiresInSeconds: number;
  isHeldByCaller: boolean;
};

export type MarCoreNativeInterface = {
  configureApi(baseUrl: string): Promise<void>;
  login(username: string, password: string): Promise<AuthSession>;
  getControlLock(token: string): Promise<ControlLockState>;
  acquireControlLock(token: string, force: boolean): Promise<ControlLockState>;
  releaseControlLock(token: string, force: boolean): Promise<boolean>;
  connectGateway(wsUrl: string): Promise<void>;
  disconnectGateway(): Promise<void>;
  sendMotion(token: string | null, command: string, speed?: number | null): Promise<boolean>;
  sendEstop(): Promise<boolean>;
  setTransportMode(mode: "AUTO" | "FORCE_LORA" | "FORCE_IP"): Promise<boolean>;
  startVideoStream(side: "left" | "right", streamUrl: string): Promise<void>;
  stopVideoStream(side: "left" | "right"): Promise<void>;
  getSnapshotJson(): Promise<string>;
};

const NativeMod = requireOptionalNativeModule<MarCoreNativeInterface>("MarCoreNative");
const emitter = NativeMod ? new EventEmitter(NativeMod as any) : null;

export const isRustCoreAvailable = Boolean(NativeMod);

export function getMarCoreNative(): MarCoreNativeInterface | null {
  return NativeMod;
}

export function subscribeSnapshot(cb: (snapshotJson: string) => void): MarSubscription | null {
  if (!emitter) return null;
  return (emitter as any).addListener("onStateSnapshot", (ev: { snapshotJson: string }) => {
    cb(ev.snapshotJson);
  });
}

export function subscribeLinkState(cb: (state: LiveLinkState) => void): MarSubscription | null {
  if (!emitter) return null;
  return (emitter as any).addListener("onLinkState", (ev: { state: LiveLinkState }) => {
    cb(ev.state);
  });
}

export function subscribeVideoFrame(
  cb: (side: "left" | "right", jpegBase64: string) => void
): MarSubscription | null {
  if (!emitter) return null;
  return (emitter as any).addListener(
    "onVideoFrame",
    (ev: { side: "left" | "right"; jpegBase64: string }) => {
      cb(ev.side, ev.jpegBase64);
    }
  );
}
