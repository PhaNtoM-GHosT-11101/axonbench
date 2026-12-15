use std::sync::Arc;

use axum::{extract::State, http::HeaderMap, Json};
use chrono::Utc;
use serde::{Deserialize, Serialize};

use crate::db::{
    age_bracket, cast_poll_vote, load_community_snapshot, CommunitySnapshot, POLL_ID_MAIN,
    POLL_OPTIONS,
};
use crate::error::AppError;
use crate::routes::auth::ensure_actor;
use crate::routes::resolve_optional_user;
use crate::state::{AppState, PulseEvent};

#[derive(Deserialize)]
pub struct PollVotePayload {
    pub option_id: String,
    pub poll_id: Option<String>,
}

#[derive(Serialize)]
pub struct PollVoteResponse {
    #[serde(flatten)]
    pub snapshot: CommunitySnapshot,
    pub guest_token: Option<String>,
}

pub async fn get_community(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<CommunitySnapshot>, AppError> {
    let user = resolve_optional_user(&state, &headers).await?;
    let uid = user.map(|u| u.id);
    let db = state.db.clone();
    let snapshot = tokio::task::spawn_blocking(move || {
        db.with_reader(|conn| load_community_snapshot(conn, uid.as_deref()))
    })
    .await??;

    Ok(Json(snapshot))
}

pub async fn vote_poll(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<PollVotePayload>,
) -> Result<Json<PollVoteResponse>, AppError> {
    let poll_id = payload
        .poll_id
        .as_deref()
        .filter(|s| *s == POLL_ID_MAIN)
        .unwrap_or(POLL_ID_MAIN);

    let Some(&(_, opt_label)) = POLL_OPTIONS.iter().find(|&&(id, _)| id == payload.option_id)
    else {
        return Err(AppError::bad_request(
            "invalid_poll_option",
            "Unknown poll option selected",
        ));
    };

    let (actor, guest_token) = ensure_actor(&state, &headers).await?;
    let uid = actor.id.clone();
    let bracket = age_bracket(actor.age).to_string();
    let option_id = payload.option_id.clone();
    let poll_id_str = poll_id.to_string();

    let db = state.db.clone();
    let (snapshot, remote_stmts) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            cast_poll_vote(conn, &uid, &poll_id_str, &option_id, &bracket)?;
            let snap = load_community_snapshot(conn, Some(&uid))?;
            let stmts = crate::db::remote_upsert_poll_stmts(conn, &poll_id_str, &uid)?;
            Ok((snap, stmts))
        })
    })
    .await??;

    state.spawn_remote_sync(remote_stmts);

    state.emit_pulse(PulseEvent {
        kind: "poll".to_string(),
        player: actor.display_name,
        game_id: "poll".to_string(),
        game_name: "Community Poll".to_string(),
        headline: format!("Voted: {opt_label}"),
        badge: "POLL".to_string(),
        timestamp_ms: Utc::now().timestamp_millis(),
    });

    Ok(Json(PollVoteResponse {
        snapshot,
        guest_token,
    }))
}
