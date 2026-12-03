use crate::models::{AuthSession, AuthUser, ControlLockState, MarError, SystemSettings};
use reqwest::{Client, Method, StatusCode};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::time::Duration;

#[derive(Clone)]
pub struct MarApiClient {
    http: Client,
    base_url: String,
}

#[derive(Debug, Deserialize)]
struct LoginResponse {
    token: String,
    user: LoginUserPayload,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LoginUserPayload {
    id: String,
    username: String,
    is_admin: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LockResponse {
    is_held: bool,
    holder_user_id: Option<String>,
    holder_username: Option<String>,
    expires_in_seconds: i64,
    is_held_by_caller: bool,
}

#[derive(Debug, Deserialize)]
struct AcquireLockResponse {
    state: Option<LockResponse>,
}

impl From<LockResponse> for ControlLockState {
    fn from(r: LockResponse) -> Self {
        Self {
            is_held: r.is_held,
            holder_user_id: r.holder_user_id,
            holder_username: r.holder_username,
            expires_in_seconds: r.expires_in_seconds,
            is_held_by_caller: r.is_held_by_caller,
        }
    }
}

impl MarApiClient {
    pub fn new(base_url: &str) -> Result<Self, MarError> {
        let cleaned = base_url.trim().trim_end_matches('/').to_string();
        if !cleaned.starts_with("http://") && !cleaned.starts_with("https://") {
            return Err(MarError::InvalidConfig {
                msg: "API base URL must start with http:// or https://".to_string(),
            });
        }
        let http = Client::builder()
            .timeout(Duration::from_secs(12))
            .build()
            .map_err(|e| MarError::Network { msg: e.to_string() })?;

        Ok(Self {
            http,
            base_url: cleaned,
        })
    }

    pub fn http_client(&self) -> Client {
        self.http.clone()
    }

    async fn request<T: DeserializeOwned, B: Serialize>(
        &self,
        method: Method,
        path: &str,
        token: Option<&str>,
        body: Option<&B>,
    ) -> Result<T, MarError> {
        let url = format!("{}/api{}", self.base_url, path);
        let mut req = self.http.request(method, &url);
        if let Some(t) = token {
            req = req.bearer_auth(t);
        }
        if let Some(b) = body {
            req = req.json(b);
        }

        let resp = req
            .send()
            .await
            .map_err(|e| MarError::Network { msg: e.to_string() })?;

        let status = resp.status();
        if status == StatusCode::UNAUTHORIZED {
            return Err(MarError::Unauthorized);
        }

        let text = resp
            .text()
            .await
            .map_err(|e| MarError::Network { msg: e.to_string() })?;

        if !status.is_success() {
            let msg = serde_json::from_str::<serde_json::Value>(&text)
                .ok()
                .and_then(|v| {
                    v.get("message")
                        .or_else(|| v.get("error"))
                        .and_then(|s| s.as_str())
                        .map(String::from)
                })
                .unwrap_or_else(|| format!("HTTP {}", status.as_u16()));

            if status == StatusCode::FORBIDDEN {
                return Err(MarError::ControlLockDenied { msg });
            }
            return Err(MarError::Network { msg });
        }

        serde_json::from_str(&text).map_err(|e| MarError::Serialization {
            msg: format!("{}: {}", e, text),
        })
    }

    pub async fn login(&self, username: &str, password: &str) -> Result<AuthSession, MarError> {
        let body = json!({ "username": username, "password": password });
        let res: LoginResponse = self
            .request(Method::POST, "/auth/login", None, Some(&body))
            .await?;
        Ok(AuthSession {
            token: res.token,
            user: AuthUser {
                id: res.user.id,
                username: res.user.username,
                is_admin: res.user.is_admin,
            },
        })
    }

    pub async fn get_me(&self, token: &str) -> Result<AuthUser, MarError> {
        let res: LoginUserPayload = self
            .request::<LoginUserPayload, ()>(Method::GET, "/auth/me", Some(token), None)
            .await?;
        Ok(AuthUser {
            id: res.id,
            username: res.username,
            is_admin: res.is_admin,
        })
    }

    pub async fn get_control_lock(&self, token: &str) -> Result<ControlLockState, MarError> {
        let res: LockResponse = self
            .request::<LockResponse, ()>(Method::GET, "/control-lock", Some(token), None)
            .await?;
        Ok(res.into())
    }

    pub async fn acquire_control_lock(
        &self,
        token: &str,
        force: bool,
    ) -> Result<ControlLockState, MarError> {
        let body = json!({ "force": force });
        let res: AcquireLockResponse = self
            .request(Method::POST, "/control-lock", Some(token), Some(&body))
            .await?;
        match res.state {
            Some(s) => Ok(s.into()),
            None => self.get_control_lock(token).await,
        }
    }

    pub async fn heartbeat_control_lock(&self, token: &str) -> Result<bool, MarError> {
        let body = json!({ "action": "heartbeat" });
        let res: serde_json::Value = self
            .request(Method::POST, "/control-lock", Some(token), Some(&body))
            .await?;
        Ok(res.get("success").and_then(|v| v.as_bool()).unwrap_or(false))
    }

    pub async fn release_control_lock(&self, token: &str, force: bool) -> Result<bool, MarError> {
        let body = json!({ "force": force });
        let res: serde_json::Value = self
            .request(Method::DELETE, "/control-lock", Some(token), Some(&body))
            .await?;
        Ok(res.get("success").and_then(|v| v.as_bool()).unwrap_or(true))
    }

    pub async fn send_command_audit(
        &self,
        token: &str,
        command: &str,
        speed: Option<u32>,
    ) -> Result<(), MarError> {
        let body = json!({ "command": command, "speed": speed });
        let _: serde_json::Value = self
            .request(Method::POST, "/rover/command", Some(token), Some(&body))
            .await?;
        Ok(())
    }

    pub async fn get_settings(&self, token: &str) -> Result<SystemSettings, MarError> {
        self.request::<SystemSettings, ()>(Method::GET, "/settings", Some(token), None)
            .await
    }

    pub async fn update_settings(
        &self,
        token: &str,
        settings: &SystemSettings,
    ) -> Result<SystemSettings, MarError> {
        self.request(Method::POST, "/settings", Some(token), Some(settings))
            .await
    }

    pub async fn get_video_streams(&self, token: &str) -> Result<serde_json::Value, MarError> {
        self.request::<serde_json::Value, ()>(Method::GET, "/rover/video", Some(token), None)
            .await
    }

    // --- Ground Station REST API (port 8000, no JWT required) ---

    async fn gs_request<T: DeserializeOwned, B: Serialize>(
        &self,
        method: Method,
        full_path: &str,
        body: Option<&B>,
    ) -> Result<T, MarError> {
        let url = format!("{}{}", self.base_url, full_path);
        let mut req = self.http.request(method, &url);
        if let Some(b) = body {
            req = req.json(b);
        }
        let resp = req
            .send()
            .await
            .map_err(|e| MarError::Network { msg: e.to_string() })?;
        let status = resp.status();
        let text = resp
            .text()
            .await
            .map_err(|e| MarError::Network { msg: e.to_string() })?;
        if !status.is_success() {
            return Err(MarError::Network {
                msg: format!("HTTP {}: {}", status.as_u16(), text),
            });
        }
        serde_json::from_str(&text).map_err(|e| MarError::Serialization {
            msg: format!("{}: {}", e, text),
        })
    }

    pub async fn gs_health(&self) -> Result<serde_json::Value, MarError> {
        self.gs_request::<serde_json::Value, ()>(Method::GET, "/health", None)
            .await
    }

    pub async fn gs_status(&self) -> Result<serde_json::Value, MarError> {
        self.gs_request::<serde_json::Value, ()>(Method::GET, "/api/status", None)
            .await
    }

    pub async fn gs_send_command(&self, cmd: &str, param: &str) -> Result<(), MarError> {
        let body = json!({ "cmd": cmd, "param": param });
        let _: serde_json::Value = self
            .gs_request(Method::POST, "/api/command", Some(&body))
            .await?;
        Ok(())
    }

    pub async fn gs_send_estop(&self) -> Result<(), MarError> {
        let body = json!({ "reason": "MOBILE_OPERATOR" });
        let _: serde_json::Value = self
            .gs_request(Method::POST, "/api/estop", Some(&body))
            .await?;
        Ok(())
    }

    pub async fn gs_set_transport(&self, mode: &str) -> Result<(), MarError> {
        let body = json!({ "mode": mode });
        let _: serde_json::Value = self
            .gs_request(Method::POST, "/api/transport", Some(&body))
            .await?;
        Ok(())
    }
}
