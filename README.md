# M.A.R. Mobile Console (`mar-mobile`)

App nativa iOS/Android per teleoperazione e telemetria del rover. Architettura ibrida **Rust core + Expo (EAS Update)**.

Parità funzionale con `mar-dashboard` sui canali principali (auth/API, control lock, WebSocket MQTT-bridge, video MJPEG, motion/ESTOP).  
Sistema: [`../ARCHITECTURE.md`](../ARCHITECTURE.md) §5.11 §11.  
Campo LoRa/GS: [`../LORA_GROUND_LINK.md`](../LORA_GROUND_LINK.md).

---

## Architettura

| Layer | Path | Ruolo |
| :--- | :--- | :--- |
| Rust `mar-core` | `rust/mar-core` | WS gateway, REST JWT/lock/settings, MJPEG, snapshot telemetria throttled (~15 Hz), UniFFI |
| Expo module | `modules/mar-core-native` | Binding Swift/Kotlin |
| App | `apps/mobile` | UI Cockpit / Fusion / Settings; EAS Update (solo JS/asset) |

`eas update` aggiorna solo bundle JS. Modifiche a Rust → nuova native build (`runtimeVersion`).  
Non gira in Expo Go: serve **development build** / EAS Build.

### API Rust esportate (`MarCoreEngine`)

`configure_api`, `login`, `get_control_lock`, `acquire_control_lock`, `release_control_lock`, `get_settings`, `update_settings`, `connect_gateway`, `disconnect_gateway`, `send_motion`, `send_estop`, `set_transport_mode`, `start_video_stream` / `stop_video_stream`, `get_snapshot_json`.

Il client WS applica i topic `mar/*` (FSM, LiDAR, vision, IMU, hardware, SLAM, …) nello snapshot UI.

---

## Struttura

```text
mar-mobile/
├── apps/mobile/
│   ├── App.tsx
│   ├── app.json / eas.json
│   └── src/
│       ├── components/     # LidarRadar, …
│       ├── hooks/          # useMarCore, useOtaUpdates
│       ├── screens/        # Login, Cockpit, FusionThought, Settings
│       ├── services/       # marBridge
│       └── types/mar.ts    # profili e modelli
├── modules/mar-core-native/
├── rust/mar-core/
└── scripts/build-rust.sh
```

Schermate: Login, Cockpit (video, D-pad/gait, E-STOP, radar), Fusion/Thought, Settings (URL, OTA, utenti se admin).

---

## Profili di connessione (codice)

Definiti in `apps/mobile/src/types/mar.ts`:

| ID | Uso | API / WS |
| :--- | :--- | :--- |
| `field` | Hotspot Ground Station | `http://192.168.42.1:8000` · `ws://192.168.42.1:8765` |
| `lab` | LAN laboratorio | host `192.168.188.167` porte 8000/8765 |
| `tailscale` | Mesh Tailscale | host `100.123.101.11` porte 8000/8765 |
| `custom` | Endpoint editabili | default come field |

`visionBaseUrl` di default punta al NodePort vision Tailscale (`:30080`).  
Canale EAS `production` ≠ profilo server: è solo profilo di build/OTA.

Sul profilo `field` la login può usare sessione semplificata verso la GS headless (REST locale).

---

## Sviluppo

```bash
# Rust
cd rust/mar-core && cargo test
cd ../.. && ./scripts/build-rust.sh

# App
cd apps/mobile
npm install
npm run typecheck
npm test

# Build / OTA
eas build --profile preview --platform android
eas update --branch preview --message "UI update"
```

Prerequisiti native: Rust toolchain + target iOS/Android, Xcode e/o Android NDK, `eas-cli`.

### Verifica funzionale

1. Login sul profilo scelto.
2. Connect gateway → telemetria FSM/LiDAR.
3. Acquire lock (se richiesto dal backend) → motion / ESTOP.
4. Stream video left/right senza accumulo buffer.
5. Su GS: `set_transport_mode` e verifica transport in `/api/status`.
