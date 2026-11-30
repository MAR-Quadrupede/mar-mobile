# M.A.R. Mobile Console (`mar-mobile`)

App mobile nativa per la teleoperazione, il controllo supervisionato e il monitoraggio in tempo reale del quadrupede **M.A.R.** (Modello Autonomo Robotico).

---

## Architettura

- **Rust Core (`rust/mar-core`)**: Core asincrono ad alte prestazioni basato su `tokio`, `reqwest`, `tokio-tungstenite` e `uniffi`. Gestisce networking WebSocket, streaming MJPEG ad alta velocità con zero buffer bloat, autenticazione JWT, heartbeat del lock di controllo e ingestion di tutti i topic MQTT (`mar/fsm/*`, `mar/lidar/*`, `mar/vision/*`, `mar/imu/*`, `mar/hardware/*`).
- **Ponte Nativo (`modules/mar-core-native`)**: Modulo Expo locale che espone le API Rust compilate in Swift e Kotlin tramite binding UniFFI stabili.
- **Expo App (`apps/mobile`)**: Applicazione React Native con Expo SDK 52, supporto OTA istantaneo tramite **EAS Update**, navigazione multi-tab (Cockpit, Sensor Fusion & AI, Impostazioni), radar LiDAR polare a 360°, controlli di andatura e E-STOP tattile con feedback aptico.

---

## Struttura della Repository

```
mar-mobile/
├── apps/
│   └── mobile/              # Applicazione Expo / React Native
│       ├── App.tsx          # Root container con tab bar
│       ├── app.json         # Configurazione Expo & EAS (ID: d81436bc-1ab7-40e9-9ee6-a2938b581e16)
│       ├── eas.json         # Profili di build (development, preview, production)
│       └── src/
│           ├── components/  # LidarRadar (SVG polare a 8 settori)
│           ├── hooks/       # useMarCore, useOtaUpdates
│           ├── screens/     # CockpitScreen, FusionThoughtScreen, LoginScreen, SettingsScreen
│           ├── services/    # marBridge (interfaccia nativa/fallback)
│           └── types/       # Modelli tipizzati per telemetria, FSM e profili server
├── modules/
│   └── mar-core-native/     # Local Expo Module (Swift + Kotlin via UniFFI)
├── rust/
│   └── mar-core/            # Rust Crate (cdylib/staticlib/lib)
└── scripts/
    ├── build-rust.sh        # Script di compilazione cross-target e generazione binding
    └── eas-prebuild-rust.sh # Hook EAS Build per la compilazione Rust in cloud
```

---

## Profili di Connessione Supportati

L'app include profili di connessione preconfigurati selezionabili in fase di login o dalle impostazioni:
- **Ground Station Field AP**: `http://192.168.42.1:8000` e `ws://192.168.42.1:8765` (connessione da campo diretta al Wi-Fi autonomo generato dal Raspberry Pi DietPi di [`mar-ground-station`](https://github.com/MAR-Quadrupede/mar-ground-station), con LoRa 868 MHz come Main Link).
- **Tailscale / LAN Direct**: `http://100.72.15.72:3000` e `ws://100.72.15.72:30765`.
- **Cloudflare Zero-Trust Ingress**: `https://mar-dashboard.gianlucamorello.it` e `wss://mar-gateway.gianlucamorello.it`.

---

## Sviluppo & Test

### Test Unitari Rust
```bash
cd rust/mar-core
cargo test
```

### Typecheck & Test Jest
```bash
cd apps/mobile
npm run typecheck
npm test
```

### Build EAS & OTA Update
```bash
cd apps/mobile

# Build Android (APK preview installabile)
eas build --profile preview --platform android

# Deploy aggiornamento OTA istantaneo
eas update --branch preview --message "Descrizione release"
```
