use crate::models::{
    CoreSnapshot, FusionState, LiveLinkState, RiskLevel, SectorFusion, SectorInputs, ThoughtEvent,
    VisionFps, SECTOR_ORDER,
};
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::{Arc, RwLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::sync::{mpsc, watch};
use tokio_tungstenite::{connect_async, tungstenite::Message};

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn format_hhmmss(ts_secs: Option<f64>) -> String {
    let secs = ts_secs
        .map(|s| s as u64)
        .unwrap_or_else(|| now_ms() / 1000);
    let s = secs % 86400;
    let h = s / 3600;
    let m = (s % 3600) / 60;
    let sec = s % 60;
    format!("{:02}:{:02}:{:02}", h, m, sec)
}

fn to_f64(v: Option<&Value>) -> Option<f64> {
    v.and_then(|x| {
        if let Some(n) = x.as_f64() {
            Some(n)
        } else if let Some(s) = x.as_str() {
            s.parse::<f64>().ok()
        } else {
            None
        }
    })
    .filter(|n| n.is_finite())
}

fn stage_from_fsm(state: &str, has_vision_target: bool) -> String {
    match state.to_uppercase().as_str() {
        "INSPECTING_OBJECT" => {
            if has_vision_target {
                "YOLO_CLASSIFICATION".to_string()
            } else {
                "SACCADE_TARGETING".to_string()
            }
        }
        "AVOIDANCE" | "TERRAIN_HAZARD" | "EMERGENCY_STOP" | "MANUAL" => {
            "ACTION_DECISION".to_string()
        }
        _ => {
            if has_vision_target {
                "DEPTH_EVALUATION".to_string()
            } else {
                "SCANNING_PERIMETER".to_string()
            }
        }
    }
}

fn parse_fusion(payload: &Value) -> Option<FusionState> {
    let f = payload.get("fusion")?;
    if !f.is_object() {
        return None;
    }

    let mut sectors = HashMap::new();
    if let Some(raw_sectors) = f.get("sectors").and_then(|v| v.as_object()) {
        for name in SECTOR_ORDER {
            if let Some(s) = raw_sectors.get(name) {
                let risk = to_f64(s.get("risk")).unwrap_or(0.0);
                let level_str = s.get("level").and_then(|v| v.as_str()).unwrap_or("");
                let level = RiskLevel::from_str_lossy(level_str, RiskLevel::from_value(risk));
                let inputs = s.get("inputs");
                sectors.insert(
                    name.to_string(),
                    SectorFusion {
                        risk,
                        level,
                        proximity_risk: to_f64(s.get("proximity_risk")),
                        object_risk: to_f64(s.get("object_risk")),
                        fused_dist_cm: to_f64(s.get("fused_dist_cm")),
                        min_reliable_cm: to_f64(s.get("min_reliable_cm")),
                        inputs: SectorInputs {
                            lidar: inputs.and_then(|i| to_f64(i.get("lidar"))),
                            ultrasonic: inputs.and_then(|i| to_f64(i.get("ultrasonic"))),
                            stereo: inputs.and_then(|i| to_f64(i.get("stereo"))),
                        },
                        stereo_only_near: s
                            .get("stereo_only_near")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false),
                        note: s.get("note").and_then(|v| v.as_str()).map(String::from),
                    },
                );
            }
        }
    }

    let mut sensors = HashMap::new();
    if let Some(raw_sensors) = f.get("sensors").and_then(|v| v.as_object()) {
        for k in ["lidar", "ultrasonic", "stereo", "imu", "slam"] {
            sensors.insert(
                k.to_string(),
                raw_sensors.get(k).and_then(|v| v.as_bool()).unwrap_or(false),
            );
        }
    }

    let front_risk = to_f64(f.get("front_risk")).unwrap_or(0.0);
    let risk_value = to_f64(payload.get("risk_value")).unwrap_or(front_risk);

    Some(FusionState {
        updated_at: now_ms(),
        front_risk,
        front_level: RiskLevel::from_str_lossy(
            f.get("front_level").and_then(|v| v.as_str()).unwrap_or(""),
            RiskLevel::from_value(front_risk),
        ),
        front_dist_cm: to_f64(f.get("front_dist_cm")),
        gate_dist_cm: to_f64(f.get("gate_distance_cm")),
        degraded: f.get("degraded").and_then(|v| v.as_bool()).unwrap_or(false),
        sectors,
        sensors,
        inputs: f.get("inputs").cloned().unwrap_or_else(|| json!({})),
        weights: f.get("weights").cloned().unwrap_or_else(|| json!({})),
        objects: f
            .get("objects")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default(),
        ground_hazard: f
            .get("ground_hazard")
            .and_then(|v| v.as_bool())
            .unwrap_or(false),
        fov_blocked: f
            .get("fov_blocked")
            .and_then(|v| v.as_bool())
            .unwrap_or(false),
        vision_risk: f
            .get("vision_risk")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        autonomous: payload
            .get("autonomous")
            .and_then(|v| v.as_bool())
            .unwrap_or(true),
        manual_override: payload
            .get("manual_override")
            .and_then(|v| v.as_bool())
            .unwrap_or(false),
        risk_value,
        risk_level: RiskLevel::from_str_lossy(
            payload.get("risk_level").and_then(|v| v.as_str()).unwrap_or(""),
            RiskLevel::from_value(risk_value),
        ),
        state: payload
            .get("state")
            .and_then(|v| v.as_str())
            .unwrap_or("IDLE")
            .to_string(),
        navigation: payload.get("navigation").cloned().unwrap_or_else(|| json!({})),
    })
}

fn push_thought(snapshot: &mut CoreSnapshot, ev: ThoughtEvent) {
    snapshot.thought.recent_thoughts.retain(|t| t.id != ev.id);
    snapshot.thought.recent_thoughts.insert(0, ev);
    if snapshot.thought.recent_thoughts.len() > 12 {
        snapshot.thought.recent_thoughts.truncate(12);
    }
}

/// Applies a single MQTT-bridged packet `(topic, payload)` to `CoreSnapshot`.
pub fn apply_packet(snapshot: &mut CoreSnapshot, topic: &str, payload: &Value) {
    let ts_ms = now_ms();
    snapshot.last_topic_at = ts_ms;

    match topic {
        "mar/slam/pose" => {
            snapshot.slam_pose = Some(payload.clone());
        }
        "mar/fsm/state" => {
            let cmd = payload
                .get("active_command")
                .and_then(|v| v.as_str())
                .unwrap_or("—")
                .to_string();
            let state = payload
                .get("state")
                .and_then(|v| v.as_str())
                .unwrap_or("IDLE")
                .to_string();
            let reason = payload
                .get("reason")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();

            let lidar_front_m = to_f64(payload.get("lidar_front_m")).or_else(|| {
                to_f64(
                    payload
                        .get("fusion")
                        .and_then(|f| f.get("inputs"))
                        .and_then(|i| i.get("lidar")),
                )
                .map(|cm| cm / 100.0)
            });

            if let Some(front) = lidar_front_m.filter(|&v| v > 0.0) {
                snapshot.telemetry.front_distance_meters = front;
            }
            if let Some(us_cm) = to_f64(payload.get("ultrasonic_cm")).filter(|&v| v > 0.0) {
                snapshot.telemetry.ultrasonic_meters = us_cm / 100.0;
            }
            if let Some(pts) = to_f64(payload.get("point_count")).filter(|&v| v > 0.0) {
                snapshot.telemetry.lidar_points = pts as u32;
            }
            if let Some(pose) = payload.get("slam_pose") {
                snapshot.slam_pose = Some(pose.clone());
            }
            if let Some(fusion) = parse_fusion(payload) {
                snapshot.fusion = Some(fusion);
            }

            let risk_fallback = if cmd.contains("STOP") {
                RiskLevel::Critical
            } else if cmd.contains("TURN") {
                RiskLevel::Moderate
            } else {
                RiskLevel::Low
            };
            let risk = RiskLevel::from_str_lossy(
                payload.get("risk_level").and_then(|v| v.as_str()).unwrap_or(""),
                risk_fallback,
            );

            snapshot.telemetry.fsm_state = state.clone();
            snapshot.telemetry.connectivity = "online".to_string();
            snapshot.telemetry.updated_at = ts_ms.to_string();

            let has_target = snapshot.thought.active_target.confidence > 0.0;
            let stage = stage_from_fsm(&state, has_target);
            snapshot.thought.current_stage = stage.clone();
            snapshot.thought.current_decision.command = cmd.clone();
            if !reason.is_empty() {
                snapshot.thought.current_decision.justification = reason.clone();
            }
            snapshot.thought.current_decision.risk_level = risk;

            let ev_id = format!(
                "fsm-{}",
                to_f64(payload.get("timestamp"))
                    .map(|t| t.to_string())
                    .unwrap_or_else(|| ts_ms.to_string())
            );
            push_thought(
                snapshot,
                ThoughtEvent {
                    id: ev_id,
                    timestamp: format_hhmmss(to_f64(payload.get("timestamp"))),
                    stage: stage_from_fsm(&state, true),
                    target_object: state.clone(),
                    confidence: 1.0,
                    distance_meters: snapshot.telemetry.front_distance_meters,
                    azimuth_deg: 0.0,
                    reasoning: if reason.is_empty() {
                        format!("Stato FSM: {}", state)
                    } else {
                        reason
                    },
                    chosen_action: cmd,
                },
            );
        }
        "mar/lidar/scan" | "mar/lidar/alert" | "mar/lidar/telemetry" => {
            if let Some(front) = to_f64(payload.get("front_distance_m"))
                .or_else(|| {
                    to_f64(
                        payload
                            .get("sector_mins")
                            .and_then(|s| s.get("Fronte")),
                    )
                })
                .filter(|&v| v > 0.0)
            {
                snapshot.telemetry.front_distance_meters = front;
            }
            if let Some(pts) = to_f64(payload.get("point_count"))
                .or_else(|| to_f64(payload.get("cloud_count")))
                .filter(|&v| v > 0.0)
            {
                snapshot.telemetry.lidar_points = pts as u32;
            }
            if topic == "mar/lidar/scan" {
                if let Some(arr) = payload.get("points").and_then(|v| v.as_array()) {
                    let cloud: Vec<[f64; 2]> = arr
                        .iter()
                        .filter_map(|p| {
                            let pair = p.as_array()?;
                            if pair.len() >= 2 {
                                Some([pair[0].as_f64()?, pair[1].as_f64()?])
                            } else {
                                None
                            }
                        })
                        .collect();
                    if !cloud.is_empty() {
                        snapshot.lidar_points_cloud = cloud;
                    }
                }
            }
            snapshot.telemetry.connectivity = "online".to_string();
            snapshot.telemetry.updated_at = ts_ms.to_string();
        }
        "mar/vision/detections" | "mar/vision/status" => {
            let fps_cam = to_f64(payload.get("fps_camera"));
            let fps_depth = to_f64(payload.get("fps_depth"));
            let fps_stream = to_f64(payload.get("fps_stream"));
            let fps_yolo = to_f64(payload.get("fps_yolo"));
            if fps_cam.is_some() || fps_depth.is_some() || fps_stream.is_some() {
                snapshot.vision_fps = Some(VisionFps {
                    camera: fps_cam,
                    depth: fps_depth,
                    stream: fps_stream,
                    yolo: fps_yolo,
                });
            }
            if let Some(top) = payload
                .get("objects")
                .and_then(|v| v.as_array())
                .and_then(|a| a.first())
            {
                let label = top
                    .get("class")
                    .or_else(|| top.get("label"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("Oggetto")
                    .to_string();
                let conf = to_f64(top.get("confidence")).unwrap_or(0.8);
                let dist_m = to_f64(top.get("estimated_distance_cm"))
                    .map(|cm| cm / 100.0)
                    .unwrap_or(0.0);
                let bearing = to_f64(top.get("bearing_deg")).unwrap_or(0.0);

                snapshot.thought.current_stage = "YOLO_CLASSIFICATION".to_string();
                snapshot.thought.active_target.label = label.clone();
                snapshot.thought.active_target.confidence = conf;
                snapshot.thought.active_target.distance_meters = dist_m;
                snapshot.thought.active_target.azimuth_deg = bearing;

                push_thought(
                    snapshot,
                    ThoughtEvent {
                        id: format!("yolo-{}", ts_ms),
                        timestamp: format_hhmmss(to_f64(payload.get("timestamp"))),
                        stage: "YOLO_CLASSIFICATION".to_string(),
                        target_object: label.clone(),
                        confidence: conf,
                        distance_meters: dist_m,
                        azimuth_deg: bearing,
                        reasoning: format!("YOLO: {} ({:.0}%)", label, conf * 100.0),
                        chosen_action: "DETECT".to_string(),
                    },
                );
            }
        }
        "mar/imu/telemetry" => {
            if let Some(roll) = to_f64(payload.get("roll")) {
                snapshot.telemetry.roll_degrees = roll;
            }
            if let Some(pitch) = to_f64(payload.get("pitch")) {
                snapshot.telemetry.pitch_degrees = pitch;
            }
            snapshot.telemetry.connectivity = "online".to_string();
        }
        "mar/ultrasonic/range" | "mar/hardware/telemetry" => {
            if let Some(batt_v) = to_f64(payload.get("batt"))
                .or_else(|| to_f64(payload.get("battery_v")))
                .or_else(|| to_f64(payload.get("voltage")))
                .filter(|&v| v > 0.0)
            {
                snapshot.telemetry.battery_voltage = batt_v;
                let pct = (((batt_v - 12.8) / 4.0) * 100.0).round().clamp(0.0, 100.0) as u8;
                snapshot.telemetry.battery_percent = pct;
            }
            let simulated = payload
                .get("simulated")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            if !simulated {
                if let Some(us_cm) = to_f64(payload.get("us_cm"))
                    .or_else(|| to_f64(payload.get("ultrasonic_cm")))
                    .or_else(|| to_f64(payload.get("ultrasonic")))
                {
                    snapshot.telemetry.ultrasonic_meters =
                        if us_cm >= 390.0 || us_cm <= 0.0 {
                            0.0
                        } else {
                            us_cm / 100.0
                        };
                }
            }
            snapshot.telemetry.connectivity = "online".to_string();
        }
        "mar/lidar/status" => {
            if let Some(hw) = snapshot.hardware.as_object_mut() {
                hw.insert("lidar".to_string(), payload.clone());
            }
        }
        "mar/hardware/status" => {
            if let Some(hw) = snapshot.hardware.as_object_mut() {
                hw.insert("serial".to_string(), payload.clone());
            }
        }
        "mar/imu/status" => {
            if let Some(hw) = snapshot.hardware.as_object_mut() {
                hw.insert("imu".to_string(), payload.clone());
            }
        }
        "mar/decision/health" => {
            if let Some(hw) = snapshot.hardware.as_object_mut() {
                hw.insert("decision".to_string(), payload.clone());
            }
        }
        _ => {}
    }
}

/// Runs the WebSocket gateway loop with exponential backoff, 15s PING, and throttled UI callbacks.
pub async fn run_ws_gateway<F, L>(
    ws_url: String,
    state: Arc<RwLock<CoreSnapshot>>,
    mut outbound_rx: mpsc::Receiver<String>,
    mut stop_rx: watch::Receiver<bool>,
    on_snapshot: Arc<F>,
    on_link: Arc<L>,
) where
    F: Fn(String) + Send + Sync + 'static,
    L: Fn(LiveLinkState) + Send + Sync + 'static,
{
    let mut attempt: u32 = 0;

    while !*stop_rx.borrow() {
        let link_state = if attempt == 0 {
            LiveLinkState::Connecting
        } else {
            LiveLinkState::Reconnecting
        };
        if let Ok(mut s) = state.write() {
            s.link = match link_state {
                LiveLinkState::Connecting => "connecting",
                LiveLinkState::Reconnecting => "reconnecting",
                _ => "offline",
            }
            .to_string();
        }
        on_link(link_state);

        match connect_async(&ws_url).await {
            Ok((ws_stream, _)) => {
                attempt = 0;
                if let Ok(mut s) = state.write() {
                    s.link = "live".to_string();
                }
                on_link(LiveLinkState::Live);

                let (mut write, mut read) = ws_stream.split();
                let _ = write
                    .send(Message::Text(json!({ "type": "PING" }).to_string().into()))
                    .await;

                let mut ping_interval = tokio::time::interval(Duration::from_secs(15));
                let mut ui_flush = tokio::time::interval(Duration::from_millis(66));
                let mut dirty = false;

                loop {
                    tokio::select! {
                        _ = stop_rx.changed() => {
                            if *stop_rx.borrow() {
                                let _ = write.close().await;
                                return;
                            }
                        }
                        _ = ping_interval.tick() => {
                            let ping = json!({ "type": "PING" }).to_string();
                            if write.send(Message::Text(ping.into())).await.is_err() {
                                break;
                            }
                        }
                        _ = ui_flush.tick() => {
                            if dirty {
                                dirty = false;
                                if let Ok(s) = state.read() {
                                    if let Ok(serialized) = serde_json::to_string(&*s) {
                                        on_snapshot(serialized);
                                    }
                                }
                            }
                        }
                        out = outbound_rx.recv() => {
                            match out {
                                Some(txt) => {
                                    if write.send(Message::Text(txt.into())).await.is_err() {
                                        break;
                                    }
                                }
                                None => return,
                            }
                        }
                        msg = read.next() => {
                            match msg {
                                Some(Ok(Message::Text(txt))) => {
                                    if let Ok(pkt) = serde_json::from_str::<Value>(&txt) {
                                        let topic = pkt.get("topic").and_then(|v| v.as_str()).unwrap_or("");
                                        if topic == "mar/gateway/hello" || topic == "mar/gateway/pong" {
                                            on_link(LiveLinkState::Live);
                                        } else if !topic.is_empty() {
                                            if let Some(payload) = pkt.get("payload") {
                                                if let Ok(mut s) = state.write() {
                                                    apply_packet(&mut s, topic, payload);
                                                }
                                                dirty = true;
                                            }
                                        }
                                    }
                                }
                                Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                                _ => {}
                            }
                        }
                    }
                }
            }
            Err(_) => {}
        }

        if *stop_rx.borrow() {
            break;
        }
        attempt = attempt.saturating_add(1);
        let delay_ms = (600u64 * 2u64.saturating_pow(attempt.min(4))).min(8000);
        if let Ok(mut s) = state.write() {
            s.link = "reconnecting".to_string();
            s.telemetry.connectivity = "degraded".to_string();
        }
        on_link(LiveLinkState::Reconnecting);

        tokio::select! {
            _ = stop_rx.changed() => {
                if *stop_rx.borrow() {
                    break;
                }
            }
            _ = tokio::time::sleep(Duration::from_millis(delay_ms)) => {}
        }
    }

    on_link(LiveLinkState::Offline);
}
