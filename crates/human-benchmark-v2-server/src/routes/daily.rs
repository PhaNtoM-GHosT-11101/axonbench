use std::sync::Arc;

use human_benchmark_v2_core::daily::{
    current_utc_day, evaluate_daily, generate_daily, DailyChallengePublic, DailyEvaluation,
    DailyRoundOutcome, DailySubmissionPayload,
};
use human_benchmark_v2_core::games::GameId;
use axum::{
    extract::{Query, State},
    http::HeaderMap,
    Json,
};
use chrono::Utc;
use serde::{Deserialize, Serialize};

use crate::db::{
    compute_user_daily_streak, get_daily_attempt, load_daily_leaderboard, record_game_run,
    save_daily_attempt, DailyLeaderboardEntry, NewDailyAttemptParams, NewRunParams,
};
use crate::error::AppError;
use crate::routes::auth::ensure_actor;
use crate::routes::resolve_optional_user;
use crate::state::{AppState, PulseEvent};

#[derive(Deserialize)]
pub struct DayQuery {
    pub day: Option<String>,
}

#[derive(Serialize)]
pub struct DailyFetchResponse {
    pub challenge: DailyChallengePublic,
    pub completed: Option<DailyEvaluation>,
    pub current_streak: u32,
    pub longest_streak: u32,
    pub total_days_completed: usize,
    pub participants_today: usize,
}

#[derive(Serialize)]
pub struct DailySubmitResponse {
    pub evaluation: DailyEvaluation,
    pub current_streak: u32,
    pub longest_streak: u32,
    pub total_days_completed: usize,
    pub daily_percentile: f64,
    pub participants_today: usize,
    pub guest_token: Option<String>,
}

fn resolve_day_param(day: Option<&str>) -> Result<String, AppError> {
    match day {
        None => Ok(current_utc_day()),
        Some(d) => {
            if chrono::NaiveDate::parse_from_str(d, "%Y-%m-%d").is_err() {
                return Err(AppError::bad_request(
                    "invalid_day",
                    "Day must follow YYYY-MM-DD format",
                ));
            }
            Ok(d.to_string())
        }
    }
}

pub async fn get_daily_challenge(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(q): Query<DayQuery>,
) -> Result<Json<DailyFetchResponse>, AppError> {
    let day_utc = resolve_day_param(q.day.as_deref())?;
    let (challenge, _) = generate_daily(&day_utc, &state.config.app_secret);

    let user = resolve_optional_user(&state, &headers).await?;
    let db = state.db.clone();
    let day_clone = day_utc.clone();

    let (completed, streak, longest, total_days, participants_today) =
        tokio::task::spawn_blocking(move || {
            db.with_reader(|conn| {
                let participants: usize = conn.query_row(
                    "SELECT COUNT(*) FROM daily_attempts WHERE day_utc = ?1",
                    rusqlite::params![day_clone],
                    |r| r.get(0),
                )?;

                let Some(u) = user else {
                    return Ok((None, 0, 0, 0, participants));
                };

                let attempt = get_daily_attempt(conn, &u.id, &day_clone)?;
                let completed = attempt.map(|row| {
                    let rounds: Vec<DailyRoundOutcome> =
                        serde_json::from_str(&row.round_scores_json).unwrap_or_default();
                    DailyEvaluation {
                        day_utc: row.day_utc,
                        challenge_number: challenge.challenge_number,
                        total_score: row.total_score,
                        rank_grade: row.rank_grade,
                        emoji_grid: row.emoji_grid,
                        rounds,
                    }
                });
                let (cur, max, tot) = compute_user_daily_streak(conn, &u.id)?;
                Ok((completed, cur, max, tot, participants))
            })
        })
        .await??;

    Ok(Json(DailyFetchResponse {
        challenge,
        completed,
        current_streak: streak,
        longest_streak: longest,
        total_days_completed: total_days,
        participants_today,
    }))
}

pub async fn submit_daily(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<DailySubmissionPayload>,
) -> Result<Json<DailySubmitResponse>, AppError> {
    let day_utc = resolve_day_param(Some(&payload.day_utc))?;
    let today = current_utc_day();
    if day_utc > today {
        return Err(AppError::bad_request(
            "future_daily",
            "Cannot submit future daily challenges",
        ));
    }
    if payload.duration_ms < 2500 {
        return Err(AppError::forbidden(
            "implausible_timing",
            "Daily calibration completed too quickly",
        ));
    }

    let (actor, new_guest_token) = ensure_actor(&state, &headers).await?;
    let eval = evaluate_daily(&day_utc, &state.config.app_secret, &payload);
    let rounds_json = serde_json::to_string(&eval.rounds)
        .map_err(|_| AppError::internal("Failed serializing rounds"))?;

    let db = state.db.clone();
    let uid = actor.id.clone();
    let eval_clone = eval.clone();
    let duration_ms = payload.duration_ms;

    // Update histograms for the 5 perceptual disciplines too
    let round_percentiles: Vec<(GameId, f64, f64)> = eval
        .rounds
        .iter()
        .map(|r| (r.game_id, r.score, state.record_histogram(r.game_id, r.score)))
        .collect();

    let (current_streak, longest_streak, total_days, daily_percentile, participants_today, remote_stmts) =
        tokio::task::spawn_blocking(move || {
            db.with_writer(|conn| {
                let attempt = save_daily_attempt(
                    conn,
                    &NewDailyAttemptParams {
                        user_id: &uid,
                        day_utc: &eval_clone.day_utc,
                        total_score: eval_clone.total_score,
                        rank_grade: &eval_clone.rank_grade,
                        round_scores_json: &rounds_json,
                        emoji_grid: &eval_clone.emoji_grid,
                        duration_ms,
                    },
                )?;
                let mut stmts = crate::db::remote_upsert_daily_stmts(conn, &attempt.id, &uid)?;

                for (gid, score, pct) in &round_percentiles {
                    if let Ok((rid, _, _)) = record_game_run(
                        conn,
                        &NewRunParams {
                            user_id: &uid,
                            game_id: *gid,
                            mode: "daily",
                            raw_value: *score,
                            normalized_score: *score,
                            percentile: *pct,
                            metadata_json: "{}",
                        },
                    ) {
                        stmts.extend(crate::db::remote_upsert_run_stmts(conn, &rid, &uid, *gid)?);
                    }
                }

                let (cur, max, tot) = compute_user_daily_streak(conn, &uid)?;
                let participants: usize = conn.query_row(
                    "SELECT COUNT(*) FROM daily_attempts WHERE day_utc = ?1",
                    rusqlite::params![eval_clone.day_utc],
                    |r| r.get(0),
                )?;
                let beaten: usize = conn.query_row(
                    "SELECT COUNT(*) FROM daily_attempts WHERE day_utc = ?1 AND total_score <= ?2",
                    rusqlite::params![eval_clone.day_utc, eval_clone.total_score],
                    |r| r.get(0),
                )?;
                let pct = if participants <= 1 {
                    ((eval_clone.total_score * 0.92).clamp(1.0, 99.5) * 10.0).round() / 10.0
                } else {
                    (((beaten as f64 / participants as f64) * 100.0).clamp(1.0, 99.9) * 10.0).round()
                        / 10.0
                };
                Ok((cur, max, tot, pct, participants, stmts))
            })
        })
        .await??;

    state.spawn_remote_sync(remote_stmts);

    state.emit_pulse(PulseEvent {
        kind: "daily".to_string(),
        player: actor.display_name,
        game_id: "daily".to_string(),
        game_name: format!("Daily #{}", eval.challenge_number),
        headline: format!("{:.1}/100 {}", eval.total_score, eval.emoji_grid),
        badge: eval.rank_grade.clone(),
        timestamp_ms: Utc::now().timestamp_millis(),
    });

    Ok(Json(DailySubmitResponse {
        evaluation: eval,
        current_streak,
        longest_streak,
        total_days_completed: total_days,
        daily_percentile,
        participants_today,
        guest_token: new_guest_token,
    }))
}

pub async fn daily_leaderboard(
    State(state): State<Arc<AppState>>,
    Query(q): Query<DayQuery>,
) -> Result<Json<Vec<DailyLeaderboardEntry>>, AppError> {
    let day_utc = resolve_day_param(q.day.as_deref())?;
    let db = state.db.clone();
    let entries = tokio::task::spawn_blocking(move || {
        db.with_reader(|conn| load_daily_leaderboard(conn, &day_utc, 50))
    })
    .await??;
    Ok(Json(entries))
}
