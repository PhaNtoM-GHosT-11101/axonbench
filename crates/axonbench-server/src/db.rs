use std::collections::HashMap;
use std::sync::{
    atomic::{AtomicUsize, Ordering},
    Mutex,
};

use axonbench_core::games::GameId;
use axonbench_core::scoring::{compute_neuro_profile, NeuroProfile};
use chrono::{NaiveDate, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::error::AppError;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserRecord {
    pub id: String,
    pub username: Option<String>,
    pub display_name: String,
    pub avatar_hue: i64,
    pub is_guest: bool,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BestScoreRow {
    pub game_id: GameId,
    pub best_raw_value: f64,
    pub best_normalized_score: f64,
    pub run_count: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecentRunRow {
    pub id: String,
    pub game_id: GameId,
    pub mode: String,
    pub raw_value: f64,
    pub normalized_score: f64,
    pub percentile: f64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyAttemptRow {
    pub id: String,
    pub day_utc: String,
    pub total_score: f64,
    pub rank_grade: String,
    pub round_scores_json: String,
    pub emoji_grid: String,
    pub duration_ms: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyLeaderboardEntry {
    pub rank: usize,
    pub display_name: String,
    pub username: Option<String>,
    pub avatar_hue: i64,
    pub total_score: f64,
    pub rank_grade: String,
    pub emoji_grid: String,
    pub duration_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GlobalLeaderboardEntry {
    pub rank: usize,
    pub display_name: String,
    pub username: Option<String>,
    pub avatar_hue: i64,
    pub score: f64,
    pub raw_value: f64,
    pub tier: String,
    pub runs: i64,
}

pub struct DbPool {
    writer: Mutex<Connection>,
    readers: Vec<Mutex<Connection>>,
    rr: AtomicUsize,
}

impl DbPool {
    pub fn open(path: &str) -> Result<Self, rusqlite::Error> {
        let is_memory = path == ":memory:" || path.starts_with("file::memory:");
        let writer = Connection::open(path)?;
        configure_conn(&writer, is_memory)?;
        run_migrations(&writer)?;

        let mut readers = Vec::new();
        if !is_memory {
            for _ in 0..4 {
                let conn = Connection::open(path)?;
                configure_conn(&conn, false)?;
                readers.push(Mutex::new(conn));
            }
        }

        Ok(Self {
            writer: Mutex::new(writer),
            readers,
            rr: AtomicUsize::new(0),
        })
    }

    pub fn with_writer<F, T>(&self, f: F) -> Result<T, AppError>
    where
        F: FnOnce(&mut Connection) -> Result<T, AppError>,
    {
        let mut guard = self
            .writer
            .lock()
            .map_err(|_| AppError::internal("Database writer mutex poisoned"))?;
        f(&mut guard)
    }

    pub fn with_reader<F, T>(&self, f: F) -> Result<T, AppError>
    where
        F: FnOnce(&Connection) -> Result<T, AppError>,
    {
        if self.readers.is_empty() {
            let guard = self
                .writer
                .lock()
                .map_err(|_| AppError::internal("Database mutex poisoned"))?;
            return f(&guard);
        }
        let idx = self.rr.fetch_add(1, Ordering::Relaxed) % self.readers.len();
        let guard = self.readers[idx]
            .lock()
            .map_err(|_| AppError::internal("Database reader mutex poisoned"))?;
        f(&guard)
    }
}

fn configure_conn(conn: &Connection, is_memory: bool) -> Result<(), rusqlite::Error> {
    conn.busy_timeout(std::time::Duration::from_millis(5000))?;
    if !is_memory {
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        conn.pragma_update(None, "mmap_size", 268_435_456_i64)?;
        conn.pragma_update(None, "cache_size", -32_000_i64)?;
    }
    conn.pragma_update(None, "foreign_keys", "ON")?;
    Ok(())
}

fn run_migrations(conn: &Connection) -> Result<(), rusqlite::Error> {
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE COLLATE NOCASE,
            display_name TEXT NOT NULL,
            password_hash TEXT,
            avatar_hue INTEGER NOT NULL,
            is_guest INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL,
            last_seen_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

        CREATE TABLE IF NOT EXISTS game_runs (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            game_id TEXT NOT NULL,
            mode TEXT NOT NULL,
            raw_value REAL NOT NULL,
            normalized_score REAL NOT NULL,
            percentile REAL NOT NULL,
            metadata_json TEXT NOT NULL,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_runs_game_norm ON game_runs(game_id, normalized_score DESC);
        CREATE INDEX IF NOT EXISTS idx_runs_user_game ON game_runs(user_id, game_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_runs_created ON game_runs(created_at DESC);

        CREATE TABLE IF NOT EXISTS user_best_scores (
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            game_id TEXT NOT NULL,
            best_raw_value REAL NOT NULL,
            best_normalized_score REAL NOT NULL,
            run_count INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY (user_id, game_id)
        );
        CREATE INDEX IF NOT EXISTS idx_best_game_score ON user_best_scores(game_id, best_normalized_score DESC);

        CREATE TABLE IF NOT EXISTS daily_attempts (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            day_utc TEXT NOT NULL,
            total_score REAL NOT NULL,
            rank_grade TEXT NOT NULL,
            round_scores_json TEXT NOT NULL,
            emoji_grid TEXT NOT NULL,
            duration_ms INTEGER NOT NULL,
            created_at INTEGER NOT NULL,
            UNIQUE(user_id, day_utc)
        );
        CREATE INDEX IF NOT EXISTS idx_daily_day_score ON daily_attempts(day_utc, total_score DESC);
        "#,
    )
}

pub fn load_all_run_values(conn: &Connection) -> Result<Vec<(GameId, f64)>, AppError> {
    let mut stmt = conn.prepare("SELECT game_id, raw_value FROM game_runs")?;
    let rows = stmt.query_map([], |r| {
        let slug: String = r.get(0)?;
        let val: f64 = r.get(1)?;
        Ok((slug, val))
    })?;
    let mut out = Vec::new();
    for item in rows {
        let (slug, val) = item?;
        if let Some(g) = GameId::parse(&slug) {
            out.push((g, val));
        }
    }
    Ok(out)
}

pub fn create_guest_user(conn: &mut Connection) -> Result<UserRecord, AppError> {
    let id = Uuid::new_v4().to_string();
    let short = &id[..6].to_uppercase();
    let display_name = format!("Guest-{short}");
    let avatar_hue = (rand::random::<u16>() % 360) as i64;
    let now = Utc::now().timestamp_millis();

    conn.execute(
        "INSERT INTO users (id, username, display_name, password_hash, avatar_hue, is_guest, created_at, last_seen_at)
         VALUES (?1, NULL, ?2, NULL, ?3, 1, ?4, ?4)",
        params![id, display_name, avatar_hue, now],
    )?;

    Ok(UserRecord {
        id,
        username: None,
        display_name,
        avatar_hue,
        is_guest: true,
        created_at: now,
    })
}

pub fn create_session(conn: &mut Connection, user_id: &str, token_hash: &str) -> Result<(), AppError> {
    let now = Utc::now().timestamp_millis();
    let expires_at = now + 90 * 24 * 60 * 60 * 1000;
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)",
        params![token_hash, user_id, expires_at, now],
    )?;
    Ok(())
}

pub fn find_user_by_token_hash(
    conn: &Connection,
    token_hash: &str,
) -> Result<Option<UserRecord>, AppError> {
    let now = Utc::now().timestamp_millis();
    conn.query_row(
        "SELECT u.id, u.username, u.display_name, u.avatar_hue, u.is_guest, u.created_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?1 AND s.expires_at > ?2",
        params![token_hash, now],
        |row| {
            Ok(UserRecord {
                id: row.get(0)?,
                username: row.get(1)?,
                display_name: row.get(2)?,
                avatar_hue: row.get(3)?,
                is_guest: row.get::<_, i64>(4)? == 1,
                created_at: row.get(5)?,
            })
        },
    )
    .optional()
    .map_err(AppError::from)
}

pub fn find_user_by_username(
    conn: &Connection,
    username: &str,
) -> Result<Option<(UserRecord, Option<String>)>, AppError> {
    conn.query_row(
        "SELECT id, username, display_name, avatar_hue, is_guest, created_at, password_hash
         FROM users WHERE username = ?1",
        params![username],
        |row| {
            let user = UserRecord {
                id: row.get(0)?,
                username: row.get(1)?,
                display_name: row.get(2)?,
                avatar_hue: row.get(3)?,
                is_guest: row.get::<_, i64>(4)? == 1,
                created_at: row.get(5)?,
            };
            let pass_hash: Option<String> = row.get(6)?;
            Ok((user, pass_hash))
        },
    )
    .optional()
    .map_err(AppError::from)
}

pub struct NewRunParams<'a> {
    pub user_id: &'a str,
    pub game_id: GameId,
    pub mode: &'a str,
    pub raw_value: f64,
    pub normalized_score: f64,
    pub percentile: f64,
    pub metadata_json: &'a str,
}

pub fn record_game_run(
    conn: &mut Connection,
    input: &NewRunParams<'_>,
) -> Result<(String, bool, Option<f64>), AppError> {
    let user_id = input.user_id;
    let game_id = input.game_id;
    let mode = input.mode;
    let raw_value = input.raw_value;
    let normalized_score = input.normalized_score;
    let percentile = input.percentile;
    let metadata_json = input.metadata_json;
    let run_id = Uuid::new_v4().to_string();
    let now = Utc::now().timestamp_millis();
    let slug = game_id.as_str();
    let higher_is_better = game_id.spec().higher_is_better;

    let tx = conn.transaction()?;

    tx.execute(
        "INSERT INTO game_runs (id, user_id, game_id, mode, raw_value, normalized_score, percentile, metadata_json, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![run_id, user_id, slug, mode, raw_value, normalized_score, percentile, metadata_json, now],
    )?;

    let existing: Option<(f64, f64, i64)> = tx
        .query_row(
            "SELECT best_raw_value, best_normalized_score, run_count FROM user_best_scores
             WHERE user_id = ?1 AND game_id = ?2",
            params![user_id, slug],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()?;

    let (is_pb, prev_best) = match existing {
        None => {
            tx.execute(
                "INSERT INTO user_best_scores (user_id, game_id, best_raw_value, best_normalized_score, run_count, updated_at)
                 VALUES (?1, ?2, ?3, ?4, 1, ?5)",
                params![user_id, slug, raw_value, normalized_score, now],
            )?;
            (true, None)
        }
        Some((prev_raw, prev_norm, count)) => {
            let beat = if higher_is_better {
                raw_value > prev_raw
            } else {
                raw_value < prev_raw
            };
            let new_raw = if beat { raw_value } else { prev_raw };
            let new_norm = if beat { normalized_score } else { prev_norm.max(normalized_score) };
            tx.execute(
                "UPDATE user_best_scores
                 SET best_raw_value = ?1, best_normalized_score = ?2, run_count = ?3, updated_at = ?4
                 WHERE user_id = ?5 AND game_id = ?6",
                params![new_raw, new_norm, count + 1, now, user_id, slug],
            )?;
            (beat, Some(prev_raw))
        }
    };

    tx.execute(
        "UPDATE users SET last_seen_at = ?1 WHERE id = ?2",
        params![now, user_id],
    )?;

    tx.commit()?;
    Ok((run_id, is_pb, prev_best))
}

pub fn load_user_bests(conn: &Connection, user_id: &str) -> Result<Vec<BestScoreRow>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT game_id, best_raw_value, best_normalized_score, run_count, updated_at
         FROM user_best_scores WHERE user_id = ?1",
    )?;
    let rows = stmt.query_map(params![user_id], |r| {
        let slug: String = r.get(0)?;
        Ok((
            slug,
            r.get::<_, f64>(1)?,
            r.get::<_, f64>(2)?,
            r.get::<_, i64>(3)?,
            r.get::<_, i64>(4)?,
        ))
    })?;

    let mut out = Vec::new();
    for item in rows {
        let (slug, raw, norm, count, updated) = item?;
        if let Some(game_id) = GameId::parse(&slug) {
            out.push(BestScoreRow {
                game_id,
                best_raw_value: raw,
                best_normalized_score: norm,
                run_count: count,
                updated_at: updated,
            });
        }
    }
    Ok(out)
}

pub fn load_user_neuro_profile(conn: &Connection, user_id: &str) -> Result<NeuroProfile, AppError> {
    let bests = load_user_bests(conn, user_id)?;
    let mut map = HashMap::new();
    for b in bests {
        map.insert(b.game_id, b.best_normalized_score);
    }
    Ok(compute_neuro_profile(&map))
}

pub fn load_recent_runs(
    conn: &Connection,
    user_id: &str,
    limit: i64,
) -> Result<Vec<RecentRunRow>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT id, game_id, mode, raw_value, normalized_score, percentile, created_at
         FROM game_runs WHERE user_id = ?1 ORDER BY created_at DESC LIMIT ?2",
    )?;
    let rows = stmt.query_map(params![user_id, limit], |r| {
        let slug: String = r.get(1)?;
        Ok((
            r.get::<_, String>(0)?,
            slug,
            r.get::<_, String>(2)?,
            r.get::<_, f64>(3)?,
            r.get::<_, f64>(4)?,
            r.get::<_, f64>(5)?,
            r.get::<_, i64>(6)?,
        ))
    })?;
    let mut out = Vec::new();
    for item in rows {
        let (id, slug, mode, raw_value, normalized_score, percentile, created_at) = item?;
        if let Some(game_id) = GameId::parse(&slug) {
            out.push(RecentRunRow {
                id,
                game_id,
                mode,
                raw_value,
                normalized_score,
                percentile,
                created_at,
            });
        }
    }
    Ok(out)
}

pub struct NewDailyAttemptParams<'a> {
    pub user_id: &'a str,
    pub day_utc: &'a str,
    pub total_score: f64,
    pub rank_grade: &'a str,
    pub round_scores_json: &'a str,
    pub emoji_grid: &'a str,
    pub duration_ms: i64,
}

pub fn save_daily_attempt(
    conn: &mut Connection,
    input: &NewDailyAttemptParams<'_>,
) -> Result<DailyAttemptRow, AppError> {
    let user_id = input.user_id;
    let day_utc = input.day_utc;
    let total_score = input.total_score;
    let rank_grade = input.rank_grade;
    let round_scores_json = input.round_scores_json;
    let emoji_grid = input.emoji_grid;
    let duration_ms = input.duration_ms;
    let existing: Option<String> = conn
        .query_row(
            "SELECT id FROM daily_attempts WHERE user_id = ?1 AND day_utc = ?2",
            params![user_id, day_utc],
            |r| r.get(0),
        )
        .optional()?;
    if existing.is_some() {
        return Err(AppError::conflict(
            "daily_already_completed",
            format!("You have already completed Daily Calibration for {day_utc}."),
        ));
    }

    let id = Uuid::new_v4().to_string();
    let now = Utc::now().timestamp_millis();
    conn.execute(
        "INSERT INTO daily_attempts (id, user_id, day_utc, total_score, rank_grade, round_scores_json, emoji_grid, duration_ms, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            id,
            user_id,
            day_utc,
            total_score,
            rank_grade,
            round_scores_json,
            emoji_grid,
            duration_ms,
            now
        ],
    )?;

    Ok(DailyAttemptRow {
        id,
        day_utc: day_utc.to_string(),
        total_score,
        rank_grade: rank_grade.to_string(),
        round_scores_json: round_scores_json.to_string(),
        emoji_grid: emoji_grid.to_string(),
        duration_ms,
        created_at: now,
    })
}

pub fn get_daily_attempt(
    conn: &Connection,
    user_id: &str,
    day_utc: &str,
) -> Result<Option<DailyAttemptRow>, AppError> {
    conn.query_row(
        "SELECT id, day_utc, total_score, rank_grade, round_scores_json, emoji_grid, duration_ms, created_at
         FROM daily_attempts WHERE user_id = ?1 AND day_utc = ?2",
        params![user_id, day_utc],
        |r| {
            Ok(DailyAttemptRow {
                id: r.get(0)?,
                day_utc: r.get(1)?,
                total_score: r.get(2)?,
                rank_grade: r.get(3)?,
                round_scores_json: r.get(4)?,
                emoji_grid: r.get(5)?,
                duration_ms: r.get(6)?,
                created_at: r.get(7)?,
            })
        },
    )
    .optional()
    .map_err(AppError::from)
}

pub fn compute_user_daily_streak(conn: &Connection, user_id: &str) -> Result<(u32, u32, usize), AppError> {
    let mut stmt = conn.prepare(
        "SELECT day_utc FROM daily_attempts WHERE user_id = ?1 ORDER BY day_utc DESC",
    )?;
    let days: Vec<NaiveDate> = stmt
        .query_map(params![user_id], |r| r.get::<_, String>(0))?
        .filter_map(|res| res.ok())
        .filter_map(|s| NaiveDate::parse_from_str(&s, "%Y-%m-%d").ok())
        .collect();

    if days.is_empty() {
        return Ok((0, 0, 0));
    }

    let total = days.len();
    let today = Utc::now().date_naive();
    let yesterday = today - chrono::Duration::days(1);

    let mut current_streak = 0_u32;
    if days[0] == today || days[0] == yesterday {
        current_streak = 1;
        for w in days.windows(2) {
            if w[0] - w[1] == chrono::Duration::days(1) {
                current_streak += 1;
            } else {
                break;
            }
        }
    }

    let mut longest = 1_u32;
    let mut run = 1_u32;
    for w in days.windows(2) {
        if w[0] - w[1] == chrono::Duration::days(1) {
            run += 1;
            longest = longest.max(run);
        } else if w[0] != w[1] {
            run = 1;
        }
    }

    Ok((current_streak, longest, total))
}

pub fn load_daily_leaderboard(
    conn: &Connection,
    day_utc: &str,
    limit: i64,
) -> Result<Vec<DailyLeaderboardEntry>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT u.display_name, u.username, u.avatar_hue, d.total_score, d.rank_grade, d.emoji_grid, d.duration_ms
         FROM daily_attempts d
         JOIN users u ON u.id = d.user_id
         WHERE d.day_utc = ?1
         ORDER BY d.total_score DESC, d.duration_ms ASC
         LIMIT ?2",
    )?;
    let rows = stmt.query_map(params![day_utc, limit], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, Option<String>>(1)?,
            r.get::<_, i64>(2)?,
            r.get::<_, f64>(3)?,
            r.get::<_, String>(4)?,
            r.get::<_, String>(5)?,
            r.get::<_, i64>(6)?,
        ))
    })?;
    let mut out = Vec::new();
    for (idx, row) in rows.enumerate() {
        let (display_name, username, avatar_hue, total_score, rank_grade, emoji_grid, duration_ms) =
            row?;
        out.push(DailyLeaderboardEntry {
            rank: idx + 1,
            display_name,
            username,
            avatar_hue,
            total_score,
            rank_grade,
            emoji_grid,
            duration_ms,
        });
    }
    Ok(out)
}

pub fn load_game_leaderboard(
    conn: &Connection,
    game_id: GameId,
    limit: i64,
) -> Result<Vec<GlobalLeaderboardEntry>, AppError> {
    let spec = game_id.spec();
    let order = if spec.higher_is_better {
        "DESC"
    } else {
        "ASC"
    };
    let sql = format!(
        "SELECT u.display_name, u.username, u.avatar_hue, b.best_normalized_score, b.best_raw_value, b.run_count
         FROM user_best_scores b
         JOIN users u ON u.id = b.user_id
         WHERE b.game_id = ?1
         ORDER BY b.best_raw_value {order}, b.updated_at ASC
         LIMIT ?2"
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params![spec.slug, limit], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, Option<String>>(1)?,
            r.get::<_, i64>(2)?,
            r.get::<_, f64>(3)?,
            r.get::<_, f64>(4)?,
            r.get::<_, i64>(5)?,
        ))
    })?;
    let mut out = Vec::new();
    for (idx, row) in rows.enumerate() {
        let (display_name, username, avatar_hue, score, raw_value, runs) = row?;
        let tier = axonbench_core::scoring::rank_grade(score).to_string();
        out.push(GlobalLeaderboardEntry {
            rank: idx + 1,
            display_name,
            username,
            avatar_hue,
            score,
            raw_value,
            tier,
            runs,
        });
    }
    Ok(out)
}

pub fn load_overall_leaderboard(
    conn: &Connection,
    limit: usize,
) -> Result<Vec<GlobalLeaderboardEntry>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT u.id, u.display_name, u.username, u.avatar_hue, b.game_id, b.best_normalized_score, b.run_count
         FROM user_best_scores b
         JOIN users u ON u.id = b.user_id",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, String>(1)?,
            r.get::<_, Option<String>>(2)?,
            r.get::<_, i64>(3)?,
            r.get::<_, String>(4)?,
            r.get::<_, f64>(5)?,
            r.get::<_, i64>(6)?,
        ))
    })?;

    struct Acc {
        display_name: String,
        username: Option<String>,
        avatar_hue: i64,
        scores: HashMap<GameId, f64>,
        total_runs: i64,
    }
    let mut users_acc: HashMap<String, Acc> = HashMap::new();
    for row in rows {
        let (uid, display_name, username, avatar_hue, slug, norm, runs) = row?;
        if let Some(gid) = GameId::parse(&slug) {
            let entry = users_acc.entry(uid).or_insert_with(|| Acc {
                display_name,
                username,
                avatar_hue,
                scores: HashMap::new(),
                total_runs: 0,
            });
            entry.scores.insert(gid, norm);
            entry.total_runs += runs;
        }
    }

    struct RankedUserRow {
        neuro_index: u32,
        display_name: String,
        username: Option<String>,
        avatar_hue: i64,
        tier: String,
        runs: i64,
        completed: usize,
    }

    let mut ranked: Vec<RankedUserRow> = users_acc
        .into_values()
        .map(|acc| {
            let prof = compute_neuro_profile(&acc.scores);
            RankedUserRow {
                neuro_index: prof.neuro_index,
                display_name: acc.display_name,
                username: acc.username,
                avatar_hue: acc.avatar_hue,
                tier: prof.tier,
                runs: acc.total_runs,
                completed: prof.disciplines_completed,
            }
        })
        .collect();

    ranked.sort_by(|a, b| b.neuro_index.cmp(&a.neuro_index).then_with(|| b.runs.cmp(&a.runs)));
    ranked.truncate(limit);

    Ok(ranked
        .into_iter()
        .enumerate()
        .map(|(i, row)| GlobalLeaderboardEntry {
            rank: i + 1,
            display_name: row.display_name,
            username: row.username,
            avatar_hue: row.avatar_hue,
            score: row.neuro_index as f64,
            raw_value: row.completed as f64,
            tier: row.tier,
            runs: row.runs,
        })
        .collect())
}

pub fn merge_guest_into_user(
    conn: &mut Connection,
    guest_user_id: &str,
    target_user_id: &str,
) -> Result<(), AppError> {
    if guest_user_id == target_user_id {
        return Ok(());
    }
    let tx = conn.transaction()?;

    tx.execute(
        "UPDATE game_runs SET user_id = ?1 WHERE user_id = ?2",
        params![target_user_id, guest_user_id],
    )?;

    // Move daily attempts where target hasn't already played that UTC day
    tx.execute(
        "UPDATE OR IGNORE daily_attempts SET user_id = ?1 WHERE user_id = ?2",
        params![target_user_id, guest_user_id],
    )?;
    tx.execute(
        "DELETE FROM daily_attempts WHERE user_id = ?1",
        params![guest_user_id],
    )?;

    // Recompute best scores for target from merged game_runs
    tx.execute(
        "DELETE FROM user_best_scores WHERE user_id = ?1",
        params![target_user_id],
    )?;

    let mut stmt = tx.prepare(
        "SELECT game_id, raw_value, normalized_score, created_at FROM game_runs WHERE user_id = ?1",
    )?;
    let rows: Vec<(String, f64, f64, i64)> = stmt
        .query_map(params![target_user_id], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    let mut agg: HashMap<String, (f64, f64, i64, i64)> = HashMap::new();
    for (slug, raw, norm, ts) in rows {
        if let Some(gid) = GameId::parse(&slug) {
            let higher = gid.spec().higher_is_better;
            agg.entry(slug)
                .and_modify(|e| {
                    let beat = if higher { raw > e.0 } else { raw < e.0 };
                    if beat {
                        e.0 = raw;
                        e.1 = norm;
                    }
                    e.2 += 1;
                    e.3 = e.3.max(ts);
                })
                .or_insert((raw, norm, 1, ts));
        }
    }

    for (slug, (raw, norm, count, ts)) in agg {
        tx.execute(
            "INSERT INTO user_best_scores (user_id, game_id, best_raw_value, best_normalized_score, run_count, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![target_user_id, slug, raw, norm, count, ts],
        )?;
    }

    tx.execute("DELETE FROM users WHERE id = ?1 AND is_guest = 1", params![guest_user_id])?;
    tx.commit()?;
    Ok(())
}
