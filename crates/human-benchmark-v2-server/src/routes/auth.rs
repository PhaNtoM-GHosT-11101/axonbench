use std::sync::Arc;

use axum::{extract::State, http::HeaderMap, Json};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::auth::{generate_token, hash_password, hash_token, validate_username, verify_password};
use crate::db::{
    create_guest_user, create_quick_user, create_session, find_user_by_username,
    login_or_register_google_user, merge_guest_into_user, remote_merge_user_stmts,
    remote_upsert_session_stmt, remote_upsert_user_stmts, update_user_identity, UserRecord,
};
use crate::error::AppError;
use crate::routes::resolve_optional_user;
use crate::state::{AppState, PulseEvent};
use crate::turso::RemoteStmt;

#[derive(Serialize)]
pub struct AuthResponse {
    pub user: UserRecord,
    pub token: String,
}

#[derive(Deserialize)]
pub struct EnterPayload {
    pub display_name: String,
    pub age: i64,
}

#[derive(Deserialize)]
pub struct RegisterPayload {
    pub username: String,
    pub password: String,
    pub display_name: Option<String>,
    pub age: Option<i64>,
}

fn validate_age(age: i64) -> Result<i64, AppError> {
    if !(5..=120).contains(&age) {
        return Err(AppError::bad_request(
            "invalid_age",
            "Please enter a valid age between 5 and 120",
        ));
    }
    Ok(age)
}

fn validate_display_name(raw: &str) -> Result<String, AppError> {
    let trimmed = raw.trim();
    if trimmed.chars().count() < 2 || trimmed.chars().count() > 32 {
        return Err(AppError::bad_request(
            "invalid_name",
            "Name must be 2 to 32 characters long",
        ));
    }
    Ok(trimmed.to_string())
}

#[derive(Deserialize)]
pub struct LoginPayload {
    pub username: String,
    pub password: String,
}

#[derive(Deserialize)]
pub struct GoogleLoginPayload {
    pub credential: String,
    pub age: Option<i64>,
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
    let (user, raw_token, remote_stmts) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            let user = create_guest_user(conn)?;
            let (raw, hash) = generate_token();
            create_session(conn, &user.id, &hash)?;
            let mut stmts = remote_upsert_user_stmts(conn, &user.id)?;
            stmts.extend(remote_upsert_session_stmt(conn, &hash)?);
            Ok((user, raw, stmts))
        })
    })
    .await??;

    state.spawn_remote_sync(remote_stmts);

    Ok(Json(AuthResponse {
        user,
        token: raw_token,
    }))
}

pub async fn quick_enter(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<EnterPayload>,
) -> Result<Json<AuthResponse>, AppError> {
    let display_name = validate_display_name(&payload.display_name)?;
    let age = validate_age(payload.age)?;
    let existing = resolve_optional_user(&state, &headers).await?;
    let existing_token = crate::auth::extract_bearer_token(&headers);

    let db = state.db.clone();
    let (user, raw_token, remote_stmts) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            if let Some(u) = existing {
                let updated = update_user_identity(conn, &u.id, &display_name, age)?;
                let mut stmts = remote_upsert_user_stmts(conn, &updated.id)?;
                let tok = match existing_token {
                    Some(t) => t,
                    None => {
                        let (raw, hash) = generate_token();
                        create_session(conn, &updated.id, &hash)?;
                        stmts.extend(remote_upsert_session_stmt(conn, &hash)?);
                        raw
                    }
                };
                Ok((updated, tok, stmts))
            } else {
                let created = create_quick_user(conn, &display_name, age)?;
                let (raw, hash) = generate_token();
                create_session(conn, &created.id, &hash)?;
                let mut stmts = remote_upsert_user_stmts(conn, &created.id)?;
                stmts.extend(remote_upsert_session_stmt(conn, &hash)?);
                Ok((created, raw, stmts))
            }
        })
    })
    .await??;

    state.spawn_remote_sync(remote_stmts);

    state.emit_pulse(PulseEvent {
        kind: "join".to_string(),
        player: user.display_name.clone(),
        game_id: "arena".to_string(),
        game_name: "Human Benchmark v2".to_string(),
        headline: format!("Entered Arena (Age {age})"),
        badge: "PLAYER".to_string(),
        timestamp_ms: Utc::now().timestamp_millis(),
    });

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
    let validated_age = match payload.age {
        Some(a) => Some(validate_age(a)?),
        None => None,
    };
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
    let (user, raw_token, remote_stmts) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            if find_user_by_username(conn, &username)?.is_some() {
                return Err(AppError::conflict(
                    "username_taken",
                    "That handle is already claimed",
                ));
            }

            let now = chrono::Utc::now().timestamp_millis();
            // Upgrade current guest/quick player seamlessly
            let user = if let Some(guest) = existing_guest.filter(|u| u.is_guest) {
                let effective_age = validated_age.or(guest.age);
                conn.execute(
                    "UPDATE users SET username = ?1, display_name = ?2, age = ?3, password_hash = ?4, is_guest = 0, last_seen_at = ?5
                     WHERE id = ?6",
                    rusqlite::params![username, display_name, effective_age, password_hash, now, guest.id],
                )?;
                UserRecord {
                    id: guest.id,
                    username: Some(username),
                    display_name,
                    age: effective_age,
                    email: guest.email,
                    has_google: guest.has_google,
                    avatar_hue: guest.avatar_hue,
                    is_guest: false,
                    created_at: guest.created_at,
                }
            } else {
                let id = Uuid::new_v4().to_string();
                let avatar_hue = (rand::random::<u16>() % 360) as i64;
                conn.execute(
                    "INSERT INTO users (id, username, display_name, age, password_hash, avatar_hue, is_guest, created_at, last_seen_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, ?7)",
                    rusqlite::params![id, username, display_name, validated_age, password_hash, avatar_hue, now],
                )?;
                UserRecord {
                    id,
                    username: Some(username),
                    display_name,
                    age: validated_age,
                    email: None,
                    has_google: false,
                    avatar_hue,
                    is_guest: false,
                    created_at: now,
                }
            };

            let (raw, hash) = generate_token();
            create_session(conn, &user.id, &hash)?;
            let mut stmts = remote_upsert_user_stmts(conn, &user.id)?;
            stmts.extend(remote_upsert_session_stmt(conn, &hash)?);
            Ok((user, raw, stmts))
        })
    })
    .await??;

    state.spawn_remote_sync(remote_stmts);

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
    let (raw_token, remote_stmts) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            let mut merged_id: Option<String> = None;
            if let Some(guest) = current_guest.filter(|g| g.is_guest && g.id != user_id) {
                let _ = merge_guest_into_user(conn, &guest.id, &user_id);
                merged_id = Some(guest.id);
            }
            let (raw, hash) = generate_token();
            create_session(conn, &user_id, &hash)?;
            let mut stmts: Vec<RemoteStmt> = match merged_id {
                Some(ref gid) => remote_merge_user_stmts(conn, &user_id, gid)?,
                None => remote_upsert_user_stmts(conn, &user_id)?,
            };
            stmts.extend(remote_upsert_session_stmt(conn, &hash)?);
            Ok((raw, stmts))
        })
    })
    .await??;

    state.spawn_remote_sync(remote_stmts);

    Ok(Json(AuthResponse {
        user,
        token: raw_token,
    }))
}

pub async fn google_login(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<GoogleLoginPayload>,
) -> Result<Json<AuthResponse>, AppError> {
    let client_id = state
        .config
        .google_client_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| {
            AppError::bad_request(
                "google_oauth_disabled",
                "Google Sign-In is not configured on this server yet",
            )
        })?;

    let token = payload.credential.trim();
    if token.is_empty() {
        return Err(AppError::bad_request(
            "invalid_google_token",
            "Missing Google credential token",
        ));
    }

    let validated_age = match payload.age {
        Some(a) => Some(validate_age(a)?),
        None => None,
    };

    let claims = state.google.verify_id_token(token, client_id).await?;
    if !claims.email_verified {
        return Err(AppError::unauthorized(
            "Please sign in with a verified Gmail or Google account",
        ));
    }

    let current_guest_id = resolve_optional_user(&state, &headers)
        .await?
        .filter(|u| u.is_guest)
        .map(|u| u.id);

    let db = state.db.clone();
    let sub = claims.sub;
    let email = claims.email;
    let name = claims.name;
    let (user, raw_token, remote_stmts) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            let (user, merged_guest) = login_or_register_google_user(
                conn,
                &sub,
                &email,
                name.as_deref(),
                validated_age,
                current_guest_id.as_deref(),
            )?;
            let (raw, hash) = generate_token();
            create_session(conn, &user.id, &hash)?;
            let mut stmts: Vec<RemoteStmt> = match merged_guest {
                Some(ref gid) => remote_merge_user_stmts(conn, &user.id, gid)?,
                None => remote_upsert_user_stmts(conn, &user.id)?,
            };
            stmts.extend(remote_upsert_session_stmt(conn, &hash)?);
            Ok((user, raw, stmts))
        })
    })
    .await??;

    state.spawn_remote_sync(remote_stmts);

    state.emit_pulse(PulseEvent {
        kind: "join".to_string(),
        player: user.display_name.clone(),
        game_id: "arena".to_string(),
        game_name: "Human Benchmark v2".to_string(),
        headline: "Signed in via Google".to_string(),
        badge: "GOOGLE".to_string(),
        timestamp_ms: Utc::now().timestamp_millis(),
    });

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
    let (user, raw_token, remote_stmts) = tokio::task::spawn_blocking(move || {
        db.with_writer(|conn| {
            let user = create_guest_user(conn)?;
            let (raw, hash) = generate_token();
            create_session(conn, &user.id, &hash)?;
            let mut stmts = remote_upsert_user_stmts(conn, &user.id)?;
            stmts.extend(remote_upsert_session_stmt(conn, &hash)?);
            Ok((user, raw, stmts))
        })
    })
    .await??;
    state.spawn_remote_sync(remote_stmts);
    Ok((user, Some(raw_token)))
}

#[allow(dead_code)]
fn _keep_hash_token(_s: &str) -> String {
    hash_token(_s)
}
