pub mod api_client;
pub mod mjpeg_client;
pub mod models;
pub mod ws_client;

use crate::api_client::MarApiClient;
use crate::mjpeg_client::run_mjpeg_stream;
use crate::models::{
    AuthSession, ControlLockState, CoreSnapshot, LiveLinkState, MarError, SystemSettings,
};
use crate::ws_client::run_ws_gateway;
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use serde_json::json;
use std::sync::{Arc, Mutex, RwLock};
use tokio::runtime::Runtime;
use tokio::sync::{mpsc, watch};

uniffi::setup_scaffolding!();

#[uniffi::export(callback_interface)]
pub trait MarEventListener: Send + Sync {
    fn on_snapshot(&self, snapshot_json: String);
    fn on_link_state(&self, state: LiveLinkState);
    fn on_video_frame(&self, side: String, jpeg_base64: String);
}

#[derive(uniffi::Object)]
pub struct MarCoreEngine {
    rt: Runtime,
    state: Arc<RwLock<CoreSnapshot>>,
    api: RwLock<Option<MarApiClient>>,
    ws_stop: Mutex<Option<watch::Sender<bool>>>,
    ws_tx: RwLock<Option<mpsc::Sender<String>>>,
    video_stop_left: Mutex<Option<watch::Sender<bool>>>,
    video_stop_right: Mutex<Option<watch::Sender<bool>>>,
    lock_hb_stop: Mutex<Option<watch::Sender<bool>>>,
}

#[uniffi::export]
impl MarCoreEngine {
    #[uniffi::constructor]
    pub fn new() -> Result<Arc<Self>, MarError> {
        let rt = tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .map_err(|e| MarError::Network { msg: e.to_string() })?;

        Ok(Arc::new(Self {
            rt,
            state: Arc::new(RwLock::new(CoreSnapshot {
                link: "offline".to_string(),
                active_transport: "DISCONNECTED".to_string(),
                transport_mode: "AUTO".to_string(),
                hardware: json!({}),
                ..Default::default()
            })),
            api: RwLock::new(None),
            ws_stop: Mutex::new(None),
            ws_tx: RwLock::new(None),
            video_stop_left: Mutex::new(None),
            video_stop_right: Mutex::new(None),
            lock_hb_stop: Mutex::new(None),
        }))
    }

    pub fn configure_api(&self, base_url: String) -> Result<(), MarError> {
        let client = MarApiClient::new(&base_url)?;
        if let Ok(mut guard) = self.api.write() {
            *guard = Some(client);
        }
        Ok(())
    }

    pub fn login(&self, username: String, password: String) -> Result<AuthSession, MarError> {
        let client = self
            .api
            .read()
            .ok()
            .and_then(|g| g.clone())
            .ok_or_else(|| MarError::InvalidConfig {
                msg: "API not configured".to_string(),
            })?;
        self.rt.block_on(client.login(&username, &password))
    }

    pub fn get_control_lock(&self, token: String) -> Result<ControlLockState, MarError> {
        let client = self.get_api()?;
        self.rt.block_on(client.get_control_lock(&token))
    }

    pub fn acquire_control_lock(
        &self,
        token: String,
        force: bool,
    ) -> Result<ControlLockState, MarError> {
        let client = self.get_api()?;
        let state = self
            .rt
            .block_on(client.acquire_control_lock(&token, force))?;
        if state.is_held_by_caller {
            self.start_lock_heartbeat(token);
        }
        Ok(state)
    }

    pub fn release_control_lock(&self, token: String, force: bool) -> Result<bool, MarError> {
        self.stop_lock_heartbeat();
        let client = self.get_api()?;
        self.rt
            .block_on(client.release_control_lock(&token, force))
    }

    pub fn get_settings(&self, token: String) -> Result<SystemSettings, MarError> {
        let client = self.get_api()?;
        self.rt.block_on(client.get_settings(&token))
    }

    pub fn update_settings(
        &self,
        token: String,
        settings: SystemSettings,
    ) -> Result<SystemSettings, MarError> {
        let client = self.get_api()?;
        self.rt.block_on(client.update_settings(&token, &settings))
    }

    pub fn connect_gateway(&self, ws_url: String, listener: Box<dyn MarEventListener>) {
        self.disconnect_gateway();

        let (stop_tx, stop_rx) = watch::channel(false);
        let (out_tx, out_rx) = mpsc::channel::<String>(64);

        if let Ok(mut g) = self.ws_stop.lock() {
            *g = Some(stop_tx);
        }
        if let Ok(mut g) = self.ws_tx.write() {
            *g = Some(out_tx);
        }

        let listener = Arc::new(listener);
        let l1 = listener.clone();
        let l2 = listener;
        let state = self.state.clone();

        self.rt.spawn(run_ws_gateway(
            ws_url,
            state,
            out_rx,
            stop_rx,
            Arc::new(move |snap| l1.on_snapshot(snap)),
            Arc::new(move |link| l2.on_link_state(link)),
        ));
    }

    pub fn disconnect_gateway(&self) {
        if let Ok(mut g) = self.ws_stop.lock() {
            if let Some(tx) = g.take() {
                let _ = tx.send(true);
            }
        }
        if let Ok(mut g) = self.ws_tx.write() {
            *g = None;
        }
    }

    pub fn send_motion(
        &self,
        token: Option<String>,
        command: String,
        speed: Option<u32>,
    ) -> Result<bool, MarError> {
        let raw = command.trim_start_matches("CMD:").trim();
        let mut parts = raw.splitn(2, ',');
        let cmd = parts.next().unwrap_or("").trim().to_uppercase();
        let param = parts
            .next()
            .map(|p| p.trim().to_string())
            .or_else(|| speed.map(|s| s.to_string()))
            .unwrap_or_default();

        let payload = json!({
            "type": "MOTION_CMD",
            "data": {
                "cmd": cmd,
                "param": param,
                "reason": "MOBILE_MANUAL",
                "state": "MANUAL"
            }
        })
        .to_string();

        let ws_sent = if let Ok(g) = self.ws_tx.read() {
            g.as_ref().map(|tx| tx.try_send(payload).is_ok()).unwrap_or(false)
        } else {
            false
        };

        if let (Some(tok), Ok(client)) = (token, self.get_api()) {
            let cmd_clone = command.clone();
            self.rt.spawn(async move {
                let _ = client.send_command_audit(&tok, &cmd_clone, speed).await;
            });
        }

        Ok(ws_sent)
    }

    pub fn send_estop(&self) -> bool {
        let payload = json!({ "type": "ESTOP", "reason": "MOBILE_OPERATOR" }).to_string();
        let ws_sent = if let Ok(g) = self.ws_tx.read() {
            g.as_ref().map(|tx| tx.try_send(payload).is_ok()).unwrap_or(false)
        } else {
            false
        };
        if let Ok(client) = self.get_api() {
            self.rt.spawn(async move {
                let _ = client.gs_send_estop().await;
            });
        }
        ws_sent
    }

    pub fn send_resume(&self) -> bool {
        let payload = json!({ "type": "RESUME", "reason": "MOBILE_OPERATOR" }).to_string();
        if let Ok(g) = self.ws_tx.read() {
            g.as_ref().map(|tx| tx.try_send(payload).is_ok()).unwrap_or(false)
        } else {
            false
        }
    }

    pub fn set_transport_mode(&self, mode: String) -> bool {
        let payload = json!({ "type": "SET_TRANSPORT", "mode": mode }).to_string();
        let ws_sent = if let Ok(g) = self.ws_tx.read() {
            g.as_ref().map(|tx| tx.try_send(payload).is_ok()).unwrap_or(false)
        } else {
            false
        };
        if let Ok(client) = self.get_api() {
            self.rt.spawn(async move {
                let _ = client.gs_set_transport(&mode).await;
            });
        }
        ws_sent
    }

    pub fn start_video_stream(
        &self,
        side: String,
        stream_url: String,
        listener: Box<dyn MarEventListener>,
    ) -> Result<(), MarError> {
        self.stop_video_stream(side.clone());
        let client = self.get_api()?.http_client();
        let (stop_tx, stop_rx) = watch::channel(false);

        let slot = if side == "right" {
            &self.video_stop_right
        } else {
            &self.video_stop_left
        };
        if let Ok(mut g) = slot.lock() {
            *g = Some(stop_tx);
        }

        let listener = Arc::new(listener);
        let side_owned = side;
        self.rt.spawn(run_mjpeg_stream(
            client,
            stream_url,
            stop_rx,
            Arc::new(move |bytes| {
                let encoded = B64.encode(bytes);
                listener.on_video_frame(side_owned.clone(), encoded);
            }),
        ));
        Ok(())
    }

    pub fn stop_video_stream(&self, side: String) {
        let slot = if side == "right" {
            &self.video_stop_right
        } else {
            &self.video_stop_left
        };
        if let Ok(mut g) = slot.lock() {
            if let Some(tx) = g.take() {
                let _ = tx.send(true);
            }
        }
    }

    pub fn get_snapshot_json(&self) -> String {
        self.state
            .read()
            .ok()
            .and_then(|s| serde_json::to_string(&*s).ok())
            .unwrap_or_else(|| "{}".to_string())
    }
}

impl MarCoreEngine {
    fn get_api(&self) -> Result<MarApiClient, MarError> {
        self.api
            .read()
            .ok()
            .and_then(|g| g.clone())
            .ok_or_else(|| MarError::InvalidConfig {
                msg: "API not configured".to_string(),
            })
    }

    fn start_lock_heartbeat(&self, token: String) {
        self.stop_lock_heartbeat();
        let Ok(client) = self.get_api() else {
            return;
        };
        let (stop_tx, mut stop_rx) = watch::channel(false);
        if let Ok(mut g) = self.lock_hb_stop.lock() {
            *g = Some(stop_tx);
        }
        self.rt.spawn(async move {
            let mut interval = tokio::time::interval(std::time::Duration::from_secs(10));
            loop {
                tokio::select! {
                    _ = stop_rx.changed() => {
                        if *stop_rx.borrow() { break; }
                    }
                    _ = interval.tick() => {
                        let _ = client.heartbeat_control_lock(&token).await;
                    }
                }
            }
        });
    }

    fn stop_lock_heartbeat(&self) {
        if let Ok(mut g) = self.lock_hb_stop.lock() {
            if let Some(tx) = g.take() {
                let _ = tx.send(true);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::mjpeg_client::extract_jpeg_frames;
    use crate::models::RiskLevel;
    use crate::ws_client::apply_packet;
    use bytes::BytesMut;

    #[test]
    fn test_risk_level_thresholds() {
        assert_eq!(RiskLevel::from_value(0.10), RiskLevel::Low);
        assert_eq!(RiskLevel::from_value(0.30), RiskLevel::Moderate);
        assert_eq!(RiskLevel::from_value(0.55), RiskLevel::High);
        assert_eq!(RiskLevel::from_value(0.85), RiskLevel::Critical);
    }

    #[test]
    fn test_mjpeg_fragmented_extraction() {
        let mut buf = BytesMut::new();
        buf.extend_from_slice(b"--frame\r\nContent-Type: image/jpeg\r\n\r\n");
        buf.extend_from_slice(&[0xFF, 0xD8, 0x01, 0x02]);
        assert!(extract_jpeg_frames(&mut buf).is_empty());

        buf.extend_from_slice(&[0x03, 0xFF, 0xD9, 0x0D, 0x0A, 0xFF, 0xD8, 0xAA, 0xFF, 0xD9]);
        let frames = extract_jpeg_frames(&mut buf);
        assert_eq!(frames.len(), 2);
        assert_eq!(frames[0], vec![0xFF, 0xD8, 0x01, 0x02, 0x03, 0xFF, 0xD9]);
        assert_eq!(frames[1], vec![0xFF, 0xD8, 0xAA, 0xFF, 0xD9]);
    }

    #[test]
    fn test_apply_fsm_and_lidar_packets() {
        let mut snap = CoreSnapshot {
            hardware: json!({}),
            ..Default::default()
        };

        let fsm_payload = json!({
            "state": "AVOIDANCE",
            "active_command": "CMD:TURN_L",
            "reason": "Ostacolo rilevato",
            "risk_level": "HIGH",
            "risk_value": 0.62,
            "lidar_front_m": 0.58,
            "ultrasonic_cm": 54.0,
            "point_count": 180,
            "fusion": {
                "front_risk": 0.62,
                "front_level": "HIGH",
                "front_dist_cm": 58.0,
                "sectors": {
                    "Fronte": { "risk": 0.62, "level": "HIGH", "fused_dist_cm": 58.0 }
                }
            }
        });
        apply_packet(&mut snap, "mar/fsm/state", &fsm_payload);
        assert_eq!(snap.telemetry.fsm_state, "AVOIDANCE");
        assert!((snap.telemetry.front_distance_meters - 0.58).abs() < 1e-6);
        assert!((snap.telemetry.ultrasonic_meters - 0.54).abs() < 1e-6);
        assert_eq!(snap.telemetry.lidar_points, 180);
        assert_eq!(snap.thought.current_decision.command, "CMD:TURN_L");
        assert!(snap.fusion.is_some());

        let lidar_payload = json!({
            "front_distance_m": 0.45,
            "point_count": 120,
            "points": [[0.1, 0.45], [-0.2, 0.60]]
        });
        apply_packet(&mut snap, "mar/lidar/scan", &lidar_payload);
        assert_eq!(snap.lidar_points_cloud.len(), 2);
        assert_eq!(snap.telemetry.lidar_points, 120);
    }

    #[test]
    fn test_apply_groundstation_status_and_telemetry() {
        let mut snap = CoreSnapshot {
            hardware: json!({}),
            ..Default::default()
        };

        let status_pkt = json!({
            "topic": "mar/groundstation/status",
            "data": {
                "active_transport": "LORA",
                "transport_mode": "AUTO",
                "rf_metrics": {
                    "rssi_dbm": -68.0,
                    "snr_db": 10.0,
                    "tx_count": 5,
                    "rx_count": 30,
                    "link_alive": true,
                    "backend": "sx1262_uart"
                },
                "ip_metrics": {
                    "connected": true,
                    "endpoint": "ws://100.72.15.72:30765/",
                    "latency_ms": 20.1
                }
            }
        });
        apply_packet(&mut snap, "mar/groundstation/status", &status_pkt);
        assert_eq!(snap.active_transport, "LORA");
        assert_eq!(snap.transport_mode, "AUTO");
        assert_eq!(snap.rf_metrics.as_ref().unwrap().rssi_dbm, Some(-68.0));
        assert_eq!(snap.ip_metrics.as_ref().unwrap().latency_ms, Some(20.1));

        let telem_pkt = json!({
            "topic": "mar/groundstation/telemetry",
            "timestamp": 1796311626.23,
            "data": {
                "rover": {
                    "imu": {"roll": 1.2, "pitch": -0.5},
                    "lidar": {"front_distance_cm": 138, "front_distance_m": 1.38},
                    "ultrasonic": {"distance_cm": 14},
                    "battery": {"voltage": 16.2},
                    "fsm": {"state": "PATROL_FORWARD", "reason": "Clear path"}
                },
                "active_transport": "LORA",
                "rf": {"rssi_dbm": -65.0, "snr_db": 11.0, "tx_count": 6, "rx_count": 31, "link_alive": true, "backend": "sx1262_uart"},
                "ip": {"connected": true, "endpoint": "ws://100.72.15.72:30765/", "latency_ms": 18.4}
            }
        });
        apply_packet(&mut snap, "mar/groundstation/telemetry", &telem_pkt);
        assert!((snap.telemetry.roll_degrees - 1.2).abs() < 1e-6);
        assert!((snap.telemetry.pitch_degrees + 0.5).abs() < 1e-6);
        assert!((snap.telemetry.front_distance_meters - 1.38).abs() < 1e-6);
        assert!((snap.telemetry.ultrasonic_meters - 0.14).abs() < 1e-6);
        assert!((snap.telemetry.battery_voltage - 16.2).abs() < 1e-6);
        assert_eq!(snap.telemetry.fsm_state, "PATROL_FORWARD");
        assert_eq!(snap.rf_metrics.as_ref().unwrap().rssi_dbm, Some(-65.0));
    }
}
