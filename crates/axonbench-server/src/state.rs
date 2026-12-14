use std::collections::HashMap;
use std::sync::{
    atomic::{AtomicU64, AtomicUsize, Ordering},
    Arc, RwLock,
};

use axonbench_core::games::GameId;
use axonbench_core::histogram::GameHistogram;
use chrono::Utc;
use dashmap::DashMap;
use serde::Serialize;
use tokio::sync::broadcast;

use crate::config::AppConfig;
use crate::db::{load_all_run_values, DbPool};
use crate::error::AppError;

#[derive(Debug, Clone, Serialize)]
pub struct PulseEvent {
    pub kind: String,
    pub player: String,
    pub game_id: String,
    pub game_name: String,
    pub headline: String,
    pub badge: String,
    pub timestamp_ms: i64,
}

#[derive(Debug, Clone)]
pub struct RateBucket {
    pub tokens: f64,
    pub last_refill_ms: i64,
}

pub struct AppState {
    pub config: AppConfig,
    pub db: Arc<DbPool>,
    pub histograms: HashMap<GameId, RwLock<GameHistogram>>,
    pub used_nonces: DashMap<String, i64>,
    pub rate_limits: DashMap<String, RateBucket>,
    pub pulse_tx: broadcast::Sender<PulseEvent>,
    pub active_ws: AtomicUsize,
    pub total_runs: AtomicU64,
    pub started_at_ms: i64,
}

impl AppState {
    pub fn build(config: AppConfig) -> Result<Arc<Self>, AppError> {
        let db = Arc::new(
            DbPool::open(&config.database_path)
                .map_err(|e| AppError::internal(format!("Failed opening database: {e}")))?,
        );

        if config.seed_demo {
            let secret = config.app_secret.clone();
            db.with_writer(|conn| {
                let _ = crate::seed::seed_if_empty(conn, &secret)?;
                Ok(())
            })?;
        }

        let mut histograms = HashMap::new();
        for g in GameId::ALL {
            histograms.insert(g, RwLock::new(GameHistogram::new(g)));
        }

        let existing = db.with_reader(load_all_run_values)?;
        let total = existing.len() as u64;
        for (gid, val) in existing {
            if let Some(lock) = histograms.get(&gid)
                && let Ok(mut hist) = lock.write()
            {
                hist.record(val);
            }
        }

        let (pulse_tx, _) = broadcast::channel(256);

        Ok(Arc::new(Self {
            config,
            db,
            histograms,
            used_nonces: DashMap::new(),
            rate_limits: DashMap::new(),
            pulse_tx,
            active_ws: AtomicUsize::new(0),
            total_runs: AtomicU64::new(total),
            started_at_ms: Utc::now().timestamp_millis(),
        }))
    }

    pub fn record_histogram(&self, game_id: GameId, raw_value: f64) -> f64 {
        self.total_runs.fetch_add(1, Ordering::Relaxed);
        if let Some(lock) = self.histograms.get(&game_id)
            && let Ok(mut hist) = lock.write()
        {
            hist.record(raw_value);
            return hist.percentile(raw_value);
        }
        50.0
    }

    pub fn emit_pulse(&self, event: PulseEvent) {
        let _ = self.pulse_tx.send(event);
    }

    pub fn check_rate_limit(&self, key: &str, capacity: f64, refill_per_sec: f64) -> bool {
        let now = Utc::now().timestamp_millis();
        let mut entry = self
            .rate_limits
            .entry(key.to_string())
            .or_insert(RateBucket {
                tokens: capacity,
                last_refill_ms: now,
            });

        let elapsed_sec = ((now - entry.last_refill_ms).max(0) as f64) / 1000.0;
        entry.tokens = (entry.tokens + elapsed_sec * refill_per_sec).min(capacity);
        entry.last_refill_ms = now;

        if entry.tokens >= 1.0 {
            entry.tokens -= 1.0;
            true
        } else {
            false
        }
    }
}
