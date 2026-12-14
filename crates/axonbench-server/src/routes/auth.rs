use std::sync::Arc;

use axum::{extract::State, http::HeaderMap, Json};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::auth::{generate_token, hash_password, hash_token, validate_username, verify_password};
use crate::db::{
    create_guest_user, create_session, find_user_by_username, merge_guest_into_user, UserRecord,
};
use crate::error::AppError;
use crate::routes::resolve_optional_user;
use crate::state::AppState;

#[derive(Serialize)]
pub struct AuthResponse {
    pub user: UserRecord,
    pub token: String,
}

#[derive(Deserialize)]
pub struct RegisterPayload {
    pub username: String,
    pub password: String,
    pub display_name: Option<String>,
}

#[derive(Deserialize)]
pub struct LoginPayload {
    pub username: String,
    pub password: String,
}

pub async fn guest_session(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<AuthResponse>, AppError> {
    // If valid token already provided, return existing session
    if let Some(user) = resolve_optional_user(&state, &headers).await?
        && let Some(raw_token) = crate::auth::extract_bearer_token(&headers)
    {
        return Ok(Json(AuthResponse {
            user,
            token: raw_token,
        }));
    }

    let db = state.db.clone();
    let (user, raw_token) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            let user = create_guest_user(conn)?;
            let (raw, hash) = generate_token();
            create_session(conn, &user.id, &hash)?;
            Ok((user, raw))
        })
    })
    .await??;

    Ok(Json(AuthResponse {
        user,
        token: raw_token,
    }))
}

pub async fn register(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<RegisterPayload>,
) -> Result<Json<AuthResponse>, AppError> {
    let username = validate_username(&payload.username)?;
    if payload.password.len() < 6 || payload.password.len() > 128 {
        return Err(AppError::bad_request(
            "invalid_password",
            "Password must be between 6 and 128 characters",
        ));
    }
    let display_name = payload
        .display_name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && s.len() <= 32)
        .unwrap_or(&username)
        .to_string();

    let existing_guest = resolve_optional_user(&state, &headers).await?;
    let password_hash = tokio::task::spawn_blocking(move || hash_password(&payload.password))
        .await??;

    let db = state.db.clone();
    let (user, raw_token) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            if find_user_by_username(conn, &username)?.is_some() {
                return Err(AppError::conflict(
                    "username_taken",
                    "That handle is already claimed",
                ));
            }

            let now = chrono::Utc::now().timestamp_millis();
            // Upgrade current guest seamlessly if they are a guest!
            let user = if let Some(guest) = existing_guest.filter(|u| u.is_guest) {
                conn.execute(
                    "UPDATE users SET username = ?1, display_name = ?2, password_hash = ?3, is_guest = 0, last_seen_at = ?4
                     WHERE id = ?5",
                    rusqlite::params![username, display_name, password_hash, now, guest.id],
                )?;
                UserRecord {
                    id: guest.id,
                    username: Some(username),
                    display_name,
                    avatar_hue: guest.avatar_hue,
                    is_guest: false,
                    created_at: guest.created_at,
                }
            } else {
                let id = Uuid::new_v4().to_string();
                let avatar_hue = (rand::random::<u16>() % 360) as i64;
                conn.execute(
                    "INSERT INTO users (id, username, display_name, password_hash, avatar_hue, is_guest, created_at, last_seen_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?6)",
                    rusqlite::params![id, username, display_name, password_hash, avatar_hue, now],
                )?;
                UserRecord {
                    id,
                    username: Some(username),
                    display_name,
                    avatar_hue,
                    is_guest: false,
                    created_at: now,
                }
            };

            let (raw, hash) = generate_token();
            create_session(conn, &user.id, &hash)?;
            Ok((user, raw))
        })
    })
    .await??;

    Ok(Json(AuthResponse {
        user,
        token: raw_token,
    }))
}

pub async fn login(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<LoginPayload>,
) -> Result<Json<AuthResponse>, AppError> {
    let username = validate_username(&payload.username)?;
    let current_guest = resolve_optional_user(&state, &headers).await?;

    let db = state.db.clone();
    let found = tokio::task::spawn_blocking(move || {
        db.with_reader(|conn| find_user_by_username(conn, &username))
    })
    .await??;

    let Some((user, Some(pass_hash))) = found else {
        return Err(AppError::unauthorized("Invalid username or password"));
    };

    let pass = payload.password.clone();
    let valid = tokio::task::spawn_blocking(move || verify_password(&pass, &pass_hash)).await?;
    if !valid {
        return Err(AppError::unauthorized("Invalid username or password"));
    }

    let db = state.db.clone();
    let user_id = user.id.clone();
    let raw_token = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            if let Some(guest) = current_guest.filter(|g| g.is_guest && g.id != user_id) {
                let _ = merge_guest_into_user(conn, &guest.id, &user_id);
            }
            let (raw, hash) = generate_token();
            create_session(conn, &user_id, &hash)?;
            Ok(raw)
        })
    })
    .await??;

    Ok(Json(AuthResponse {
        user,
        token: raw_token,
    }))
}

pub async fn me(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Option<UserRecord>>, AppError> {
    let user = resolve_optional_user(&state, &headers).await?;
    Ok(Json(user))
}

/// Ensures a valid UserRecord exists (creates ephemeral guest if unauthenticated).
pub async fn ensure_actor(
    state: &Arc<AppState>,
    headers: &HeaderMap,
) -> Result<(UserRecord, Option<String>), AppError> {
    if let Some(u) = resolve_optional_user(state, headers).await? {
        return Ok((u, None));
    }
    let db = state.db.clone();
    let (user, raw_token) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            let user = create_guest_user(conn)?;
            let (raw, hash) = generate_token();
            create_session(conn, &user.id, &hash)?;
            Ok((user, raw))
        })
    })
    .await??;
    Ok((user, Some(raw_token)))
}

#[allow(dead_code)]
fn _keep_hash_token(_s: &str) -> String {
    hash_token(_s)
}
