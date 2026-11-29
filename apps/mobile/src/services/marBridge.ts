import {
  getMarCoreNative,
  isRustCoreAvailable,
  subscribeLinkState,
  subscribeSnapshot,
  subscribeVideoFrame,
  type LiveLinkState,
} from "mar-core-native";
import type { AuthUser, ControlLockState, CoreSnapshot, SystemSettings } from "@/types/mar";

export type BridgeSession = {
  token: string;
  user: AuthUser;
};

class MarBridgeService {
  private apiBaseUrl = "https://mar-dashboard.gianlucamorello.it";
  private wsFallback: WebSocket | null = null;
  private lockHbTimer: ReturnType<typeof setInterval> | null = null;

  get isNativeRust(): boolean {
    return isRustCoreAvailable;
  }

  async configureApi(baseUrl: string): Promise<void> {
    this.apiBaseUrl = baseUrl.replace(/\/+$/, "");
    const native = getMarCoreNative();
    if (native) {
      await native.configureApi(this.apiBaseUrl);
    }
  }

  async login(username: string, password: string): Promise<BridgeSession> {
    const native = getMarCoreNative();
    if (native) {
      return native.login(username, password);
    }
    const res = await fetch(`${this.apiBaseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || `Login failed (${res.status})`);
    }
    return res.json();
  }

  async getControlLock(token: string): Promise<ControlLockState> {
    const native = getMarCoreNative();
    if (native) return native.getControlLock(token);

    const res = await fetch(`${this.apiBaseUrl}/api/control-lock`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Control lock fetch failed (${res.status})`);
    return res.json();
  }

  async acquireControlLock(token: string, force: boolean): Promise<ControlLockState> {
    const native = getMarCoreNative();
    if (native) return native.acquireControlLock(token, force);

    const res = await fetch(`${this.apiBaseUrl}/api/control-lock`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ force }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || `Acquire lock failed (${res.status})`);
    }
    const data = await res.json();
    this.startFallbackHeartbeat(token);
    return data.state ?? data;
  }

  async releaseControlLock(token: string, force: boolean): Promise<boolean> {
    const native = getMarCoreNative();
    if (native) return native.releaseControlLock(token, force);

    this.stopFallbackHeartbeat();
    const res = await fetch(`${this.apiBaseUrl}/api/control-lock`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ force }),
    });
    return res.ok;
  }

  async getSettings(token: string): Promise<SystemSettings> {
    const res = await fetch(`${this.apiBaseUrl}/api/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Settings failed (${res.status})`);
    return res.json();
  }

  async updateSettings(token: string, data: Partial<SystemSettings>): Promise<SystemSettings> {
    const res = await fetch(`${this.apiBaseUrl}/api/settings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`Settings update failed (${res.status})`);
    return res.json();
  }

  async connectGateway(wsUrl: string): Promise<void> {
    const native = getMarCoreNative();
    if (native) {
      await native.connectGateway(wsUrl);
      return;
    }
    this.disconnectGateway();
    this.wsFallback = new WebSocket(wsUrl);
  }

  async disconnectGateway(): Promise<void> {
    const native = getMarCoreNative();
    if (native) {
      await native.disconnectGateway();
      return;
    }
    if (this.wsFallback) {
      this.wsFallback.close();
      this.wsFallback = null;
    }
  }

  async sendMotion(token: string | null, command: string, speed?: number): Promise<boolean> {
    const native = getMarCoreNative();
    if (native) {
      return native.sendMotion(token, command, speed ?? null);
    }
    const raw = command.replace(/^CMD:/i, "").trim();
    const [cmd, paramFromCmd] = raw.split(",", 2);
    const param = paramFromCmd ?? (speed !== undefined ? String(speed) : "");

    let wsSent = false;
    if (this.wsFallback && this.wsFallback.readyState === WebSocket.OPEN) {
      this.wsFallback.send(
        JSON.stringify({
          type: "MOTION_CMD",
          data: {
            cmd: cmd.toUpperCase(),
            param,
            reason: "MOBILE_MANUAL",
            state: "MANUAL",
          },
        })
      );
      wsSent = true;
    }
    if (token) {
      fetch(`${this.apiBaseUrl}/api/rover/command`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ command, speed }),
      }).catch(() => {});
    }
    return wsSent;
  }

  async sendEstop(): Promise<boolean> {
    const native = getMarCoreNative();
    if (native) return native.sendEstop();
    if (this.wsFallback && this.wsFallback.readyState === WebSocket.OPEN) {
      this.wsFallback.send(JSON.stringify({ type: "ESTOP" }));
      return true;
    }
    return false;
  }

  async startVideoStream(side: "left" | "right", streamUrl: string): Promise<void> {
    const native = getMarCoreNative();
    if (native) {
      await native.startVideoStream(side, streamUrl);
    }
  }

  async stopVideoStream(side: "left" | "right"): Promise<void> {
    const native = getMarCoreNative();
    if (native) {
      await native.stopVideoStream(side);
    }
  }

  onSnapshot(cb: (snapshot: CoreSnapshot) => void): () => void {
    const sub = subscribeSnapshot((json) => {
      try {
        cb(JSON.parse(json));
      } catch {
        // ignore malformed snapshot
      }
    });
    return () => sub?.remove();
  }

  onLinkState(cb: (state: LiveLinkState) => void): () => void {
    const sub = subscribeLinkState(cb);
    return () => sub?.remove();
  }

  onVideoFrame(cb: (side: "left" | "right", jpegBase64: string) => void): () => void {
    const sub = subscribeVideoFrame(cb);
    return () => sub?.remove();
  }

  private startFallbackHeartbeat(token: string) {
    this.stopFallbackHeartbeat();
    this.lockHbTimer = setInterval(() => {
      fetch(`${this.apiBaseUrl}/api/control-lock`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "heartbeat" }),
      }).catch(() => {});
    }, 10000);
  }

  private stopFallbackHeartbeat() {
    if (this.lockHbTimer) {
      clearInterval(this.lockHbTimer);
      this.lockHbTimer = null;
    }
  }
}

export const marBridge = new MarBridgeService();
