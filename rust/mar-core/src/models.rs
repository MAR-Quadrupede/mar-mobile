use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use thiserror::Error;

pub const SECTOR_ORDER: [&str; 8] = [
    "Fronte",
    "Front-DX",
    "Destra",
    "Retro-DX",
    "Retro",
    "Retro-SX",
    "Sinistra",
    "Front-SX",
];

#[derive(Debug, Error, uniffi::Error)]
pub enum MarError {
    #[error("Network error: {msg}")]
    Network { msg: String },
    #[error("Authentication required or expired")]
    Unauthorized,
    #[error("Control lock denied: {msg}")]
    ControlLockDenied { msg: String },
    #[error("Invalid configuration: {msg}")]
    InvalidConfig { msg: String },
    #[error("Serialization error: {msg}")]
    Serialization { msg: String },
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, uniffi::Enum)]
pub enum LiveLinkState {
    Offline,
    Connecting,
    Live,
    Reconnecting,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "UPPERCASE")]
pub enum RiskLevel {
    #[default]
    Low,
    Moderate,
    High,
    Critical,
}

impl RiskLevel {
    pub fn from_value(v: f64) -> Self {
        if v >= 0.78 {
            RiskLevel::Critical
        } else if v >= 0.50 {
            RiskLevel::High
        } else if v >= 0.25 {
            RiskLevel::Moderate
        } else {
            RiskLevel::Low
        }
    }

    pub fn from_str_lossy(s: &str, fallback: Self) -> Self {
        match s.trim().to_uppercase().as_str() {
            "CRITICAL" => RiskLevel::Critical,
            "HIGH" => RiskLevel::High,
            "MODERATE" => RiskLevel::Moderate,
            "LOW" => RiskLevel::Low,
            _ => fallback,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RfMetrics {
    pub rssi_dbm: Option<f64>,
    pub snr_db: Option<f64>,
    pub tx_count: u64,
    pub rx_count: u64,
    pub link_alive: bool,
    pub backend: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct IpMetrics {
    pub connected: bool,
    pub endpoint: Option<String>,
    pub latency_ms: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, uniffi::Record)]
pub struct AuthUser {
    pub id: String,
    pub username: String,
    pub is_admin: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, uniffi::Record)]
pub struct AuthSession {
    pub token: String,
    pub user: AuthUser,
}

#[derive(Debug, Clone, Serialize, Deserialize, uniffi::Record)]
pub struct ControlLockState {
    pub is_held: bool,
    pub holder_user_id: Option<String>,
    pub holder_username: Option<String>,
    pub expires_in_seconds: i64,
    pub is_held_by_caller: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, uniffi::Record)]
#[serde(rename_all = "camelCase")]
pub struct SystemSettings {
    pub left_stream_url: String,
    pub right_stream_url: String,
    pub gateway_ws_url: String,
    pub lock_timeout_seconds: i64,
    pub critical_distance_meters: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoverTelemetry {
    pub battery_percent: u8,
    pub battery_voltage: f64,
    pub current_amps: f64,
    pub temperature_celsius: f64,
    pub front_distance_meters: f64,
    pub ultrasonic_meters: f64,
    pub lidar_points: u32,
    pub roll_degrees: f64,
    pub pitch_degrees: f64,
    pub latitude: f64,
    pub longitude: f64,
    pub connectivity: String,
    pub fsm_state: String,
    pub updated_at: String,
}

impl Default for RoverTelemetry {
    fn default() -> Self {
        Self {
            battery_percent: 0,
            battery_voltage: 0.0,
            current_amps: 0.0,
            temperature_celsius: 0.0,
            front_distance_meters: 0.0,
            ultrasonic_meters: 0.0,
            lidar_points: 0,
            roll_degrees: 0.0,
            pitch_degrees: 0.0,
            latitude: 0.0,
            longitude: 0.0,
            connectivity: "offline".to_string(),
            fsm_state: "IDLE".to_string(),
            updated_at: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct VisionFps {
    pub camera: Option<f64>,
    pub depth: Option<f64>,
    pub stream: Option<f64>,
    pub yolo: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ActiveTarget {
    pub label: String,
    pub confidence: f64,
    pub distance_meters: f64,
    pub azimuth_deg: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CurrentDecision {
    pub command: String,
    pub justification: String,
    pub risk_level: RiskLevel,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThoughtEvent {
    pub id: String,
    pub timestamp: String,
    pub stage: String,
    pub target_object: String,
    pub confidence: f64,
    pub distance_meters: f64,
    pub azimuth_deg: f64,
    pub reasoning: String,
    pub chosen_action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoverLineOfThought {
    pub current_stage: String,
    pub active_target: ActiveTarget,
    pub current_decision: CurrentDecision,
    pub recent_thoughts: Vec<ThoughtEvent>,
}

impl Default for RoverLineOfThought {
    fn default() -> Self {
        Self {
            current_stage: "SCANNING_PERIMETER".to_string(),
            active_target: ActiveTarget {
                label: "In attesa sensori…".to_string(),
                confidence: 0.0,
                distance_meters: 0.0,
                azimuth_deg: 0.0,
            },
            current_decision: CurrentDecision {
                command: "—".to_string(),
                justification: "Connessione Ground Station in corso".to_string(),
                risk_level: RiskLevel::Low,
            },
            recent_thoughts: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SectorInputs {
    pub lidar: Option<f64>,
    pub ultrasonic: Option<f64>,
    pub stereo: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SectorFusion {
    pub risk: f64,
    pub level: RiskLevel,
    pub proximity_risk: Option<f64>,
    pub object_risk: Option<f64>,
    pub fused_dist_cm: Option<f64>,
    pub min_reliable_cm: Option<f64>,
    pub inputs: SectorInputs,
    pub stereo_only_near: bool,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct FusionState {
    pub updated_at: u64,
    pub front_risk: f64,
    pub front_level: RiskLevel,
    pub front_dist_cm: Option<f64>,
    pub gate_dist_cm: Option<f64>,
    pub degraded: bool,
    pub sectors: HashMap<String, SectorFusion>,
    pub sensors: HashMap<String, bool>,
    pub inputs: serde_json::Value,
    pub weights: serde_json::Value,
    pub objects: Vec<serde_json::Value>,
    pub ground_hazard: bool,
    pub fov_blocked: bool,
    pub vision_risk: String,
    pub autonomous: bool,
    pub manual_override: bool,
    pub risk_value: f64,
    pub risk_level: RiskLevel,
    pub state: String,
    pub navigation: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CoreSnapshot {
    pub link: String,
    pub active_transport: String,
    pub transport_mode: String,
    pub rf_metrics: Option<RfMetrics>,
    pub ip_metrics: Option<IpMetrics>,
    pub telemetry: RoverTelemetry,
    pub thought: RoverLineOfThought,
    pub vision_fps: Option<VisionFps>,
    pub lidar_points_cloud: Vec<[f64; 2]>,
    pub fusion: Option<FusionState>,
    pub hardware: serde_json::Value,
    pub slam_pose: Option<serde_json::Value>,
    pub last_topic_at: u64,
}
