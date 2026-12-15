use std::collections::HashMap;
use std::sync::{
    atomic::{AtomicU64, AtomicUsize, Ordering},
    Arc, RwLock,
};

use human_benchmark_v2_core::games::GameId;
use human_benchmark_v2_core::histogram::GameHistogram;
use chrono::Utc;
use dashmap::DashMap;
use serde::Serialize;
use tokio::sync::broadcast;

use crate::config::AppConfig;
use crate::db::{
    ensure_remote_schema, hydrate_local_from_turso, load_all_run_values, push_all_local_to_turso,
    DbPool,
};
use crate::error::AppError;
use crate::google::GoogleVerifier;
use crate::turso::{RemoteStmt, TursoClient};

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
    pub turso: Option<TursoClient>,
    pub google: GoogleVerifier,
    pub histograms: HashMap<GameId, RwLock<GameHistogram>>,
    pub used_nonces: DashMap<String, i64>,
    pub rate_limits: DashMap<String, RateBucket>,
    pub pulse_tx: broadcast::Sender<PulseEvent>,
    pub active_ws: AtomicUsize,
    pub total_runs: AtomicU64,
    pub started_at_ms: i64,
}

impl AppState {
    pub async fn build(config: AppConfig) -> Result<Arc<Self>, AppError> {
        let db = Arc::new(
            DbPool::open(&config.database_path)
                .map_err(|e| AppError::internal(format!("Failed opening database: {e}")))?,
        );

        let mut turso = match (&config.turso_url, &config.turso_token) {
            (Some(url), Some(tok)) => TursoClient::from_raw(url, tok),
            _ => None,
        };

        let mut seeded_or_hydrated = false;
        if let Some(ref client) = turso {
            match ensure_remote_schema(client).await {
                Ok(()) => match hydrate_local_from_turso(client, &db).await {
                    Ok(true) => {
                        tracing::info!("Hydrated local SQLite cache from persistent Turso database");
                        seeded_or_hydrated = true;
                    }
                    Ok(false) => {
                        tracing::info!("Persistent Turso database connected (currently empty)");
                    }
                    Err(e) => {
                        tracing::warn!("Turso hydration failed ({e}); using local SQLite only");
                        turso = None;
                    }
                },
                Err(e) => {
                    tracing::warn!("Turso initialization failed ({e}); continuing with local SQLite only");
                    turso = None;
                }
            }
        }

        if !seeded_or_hydrated && config.seed_demo {
            let secret = config.app_secret.clone();
            let seeded = db.with_writer(|conn| {
                let did_seed = crate::seed::seed_if_empty(conn, &secret)?;
                Ok(did_seed)
            })?;
            if seeded && let Some(ref client) = turso {
                if let Err(e) = push_all_local_to_turso(client, &db).await {
                    tracing::warn!("Failed pushing starter seed to Turso ({e})");
                } else {
                    tracing::info!("Pushed starter community seed to persistent Turso database");
                }
            }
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
            turso,
            google: GoogleVerifier::new(),
            histograms,
            used_nonces: DashMap::new(),
            rate_limits: DashMap::new(),
            pulse_tx,
            active_ws: AtomicUsize::new(0),
            total_runs: AtomicU64::new(total),
            started_at_ms: Utc::now().timestamp_millis(),
        }))
    }

    pub fn spawn_remote_sync(&self, stmts: Vec<RemoteStmt>) {
        if stmts.is_empty() {
            return;
        }
        let Some(client) = self.turso.clone() else {
            return;
        };
        tokio::spawn(async move {
            if let Err(e) = client.execute_batch(stmts).await {
                tracing::warn!("Turso background sync error: {e}");
            }
        });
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
