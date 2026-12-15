use std::sync::Arc;

use human_benchmark_v2_core::games::GameId;
use human_benchmark_v2_core::scoring::NeuroProfile;
use axum::{
    extract::{Query, State},
    http::HeaderMap,
    Json,
};
use serde::{Deserialize, Serialize};

use crate::db::{
    compute_user_daily_streak, find_user_by_username, load_game_leaderboard,
    load_overall_leaderboard, load_recent_runs, load_user_bests, load_user_neuro_profile,
    BestScoreRow, DailyAttemptRow, GlobalLeaderboardEntry, RecentRunRow, UserRecord,
};
use crate::error::AppError;
use crate::routes::resolve_optional_user;
use crate::state::AppState;

#[derive(Deserialize)]
pub struct LeaderboardQuery {
    pub game: Option<String>,
    pub limit: Option<i64>,
}

#[derive(Deserialize)]
pub struct ProfileQuery {
    pub username: Option<String>,
}

#[derive(Serialize)]
pub struct ProfileResponse {
    pub user: UserRecord,
    pub neuro_profile: NeuroProfile,
    pub best_scores: Vec<BestScoreRow>,
    pub recent_runs: Vec<RecentRunRow>,
    pub recent_daily: Vec<DailyAttemptRow>,
    pub current_streak: u32,
    pub longest_streak: u32,
    pub total_daily_completed: usize,
}

pub async fn leaderboard(
    State(state): State<Arc<AppState>>,
    Query(q): Query<LeaderboardQuery>,
) -> Result<Json<Vec<GlobalLeaderboardEntry>>, AppError> {
    let limit = q.limit.unwrap_or(50).clamp(1, 100);
    let game_param = q.game.unwrap_or_else(|| "overall".to_string());
    let db = state.db.clone();

    if game_param == "overall" {
        let entries = tokio::task::spawn_blocking(move || {
            db.with_reader(|conn| load_overall_leaderboard(conn, limit as usize))
        })
        .await??;
        return Ok(Json(entries));
    }

    let game_id = GameId::parse(&game_param)
        .ok_or_else(|| AppError::bad_request("invalid_game", "Unknown discipline"))?;
    let entries = tokio::task::spawn_blocking(move || {
        db.with_reader(|conn| load_game_leaderboard(conn, game_id, limit))
    })
    .await??;
    Ok(Json(entries))
}

pub async fn get_profile(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(q): Query<ProfileQuery>,
) -> Result<Json<ProfileResponse>, AppError> {
    let target_user = if let Some(username) = q.username.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let uname = username.to_string();
        let db = state.db.clone();
        let found = tokio::task::spawn_blocking(move || {
            db.with_reader(|c| find_user_by_username(c, &uname))
        })
        .await??;
        found
            .map(|(u, _)| u)
            .ok_or_else(|| AppError::not_found("Player profile not found"))?
    } else {
        resolve_optional_user(&state, &headers)
            .await?
            .ok_or_else(|| AppError::unauthorized("No active session found"))?
    };

    let db = state.db.clone();
    let uid = target_user.id.clone();
    let profile = tokio::task::spawn_blocking(move || {
        db.with_reader(|conn| {
            let neuro_profile = load_user_neuro_profile(conn, &uid)?;
            let best_scores = load_user_bests(conn, &uid)?;
            let recent_runs = load_recent_runs(conn, &uid, 25)?;
            let (cur, max, tot) = compute_user_daily_streak(conn, &uid)?;

            let mut stmt = conn.prepare(
                "SELECT id, day_utc, total_score, rank_grade, round_scores_json, emoji_grid, duration_ms, created_at
                 FROM daily_attempts WHERE user_id = ?1 ORDER BY day_utc DESC LIMIT 14",
            )?;
            let recent_daily = stmt
                .query_map(rusqlite::params![uid], |r| {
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
                })?
                .collect::<Result<Vec<_>, _>>()?;

            Ok(ProfileResponse {
                user: target_user,
                neuro_profile,
                best_scores,
                recent_runs,
                recent_daily,
                current_streak: cur,
                longest_streak: max,
                total_daily_completed: tot,
            })
        })
    })
    .await??;

    Ok(Json(profile))
}
