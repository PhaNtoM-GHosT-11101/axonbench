use std::sync::{atomic::Ordering, Arc};

use axum::{extract::State, response::IntoResponse, Json};
use chrono::Utc;
use serde::Serialize;

use crate::state::AppState;

#[derive(Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
    pub service: &'static str,
    pub version: &'static str,
    pub uptime_sec: i64,
    pub active_connections: usize,
    pub total_runs: u64,
    pub storage_mode: &'static str,
}

pub async fn health_check(State(state): State<Arc<AppState>>) -> Json<HealthResponse> {
    let uptime_sec = (Utc::now().timestamp_millis() - state.started_at_ms).max(0) / 1000;
    Json(HealthResponse {
        status: "ok",
        service: "axonbench-server",
        version: env!("CARGO_PKG_VERSION"),
        uptime_sec,
        active_connections: state.active_ws.load(Ordering::Relaxed),
        total_runs: state.total_runs.load(Ordering::Relaxed),
        storage_mode: "sqlite-wal-mmap",
    })
}

pub async fn metrics(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let uptime = (Utc::now().timestamp_millis() - state.started_at_ms).max(0) / 1000;
    let active = state.active_ws.load(Ordering::Relaxed);
    let runs = state.total_runs.load(Ordering::Relaxed);
    let nonces = state.used_nonces.len();

    format!(
        "# HELP axonbench_uptime_seconds Server uptime in seconds\n\
         # TYPE axonbench_uptime_seconds gauge\n\
         axonbench_uptime_seconds {uptime}\n\
         # HELP axonbench_active_ws Active WebSocket pulse subscribers\n\
         # TYPE axonbench_active_ws gauge\n\
         axonbench_active_ws {active}\n\
         # HELP axonbench_total_runs Total validated game runs recorded\n\
         # TYPE axonbench_total_runs counter\n\
         axonbench_total_runs {runs}\n\
         # HELP axonbench_active_challenge_nonces Tracked nonces in anti-replay cache\n\
         # TYPE axonbench_active_challenge_nonces gauge\n\
         axonbench_active_challenge_nonces {nonces}\n"
    )
}
