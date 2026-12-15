use human_benchmark_v2_core::games::GameId;
use chrono::Utc;
use dashmap::DashMap;
use hmac::{Hmac, Mac};
use sha2::Sha256;
use uuid::Uuid;

use crate::error::AppError;

type HmacSha256 = Hmac<Sha256>;

#[derive(Debug, Clone)]
pub struct VerifiedChallenge {
    pub challenge_id: String,
    pub game_id: GameId,
    pub issued_at_ms: i64,
    pub seed: u32,
}

pub fn issue_challenge_token(secret: &str, game_id: GameId) -> (String, String, i64, u32) {
    let challenge_id = Uuid::new_v4().to_string();
    let issued_at_ms = Utc::now().timestamp_millis();
    let seed: u32 = rand::random();
    let payload = format!(
        "{}|{}|{}|{}",
        challenge_id,
        game_id.as_str(),
        issued_at_ms,
        seed
    );
    let sig = sign_payload(secret, &payload);
    let token = format!("{payload}|{sig}");
    (token, challenge_id, issued_at_ms, seed)
}

pub fn verify_and_consume_challenge(
    secret: &str,
    used_nonces: &DashMap<String, i64>,
    token: &str,
    expected_game: GameId,
    raw_value: f64,
    client_duration_ms: i64,
) -> Result<VerifiedChallenge, AppError> {
    let parts: Vec<&str> = token.split('|').collect();
    if parts.len() != 5 {
        return Err(AppError::bad_request(
            "invalid_challenge_token",
            "Malformed challenge token",
        ));
    }

    let challenge_id = parts[0];
    let game_slug = parts[1];
    let issued_at_ms = parts[2].parse::<i64>().map_err(|_| {
        AppError::bad_request("invalid_challenge_token", "Invalid challenge timestamp")
    })?;
    let seed = parts[3]
        .parse::<u32>()
        .map_err(|_| AppError::bad_request("invalid_challenge_token", "Invalid challenge seed"))?;
    let provided_sig = parts[4];

    let payload = format!("{challenge_id}|{game_slug}|{issued_at_ms}|{seed}");
    let expected_sig = sign_payload(secret, &payload);
    if !constant_time_eq(provided_sig.as_bytes(), expected_sig.as_bytes()) {
        return Err(AppError::forbidden(
            "tampered_challenge",
            "Challenge signature check failed",
        ));
    }

    let token_game = GameId::parse(game_slug).ok_or_else(|| {
        AppError::bad_request("invalid_challenge_token", "Unknown game in challenge")
    })?;
    if token_game != expected_game {
        return Err(AppError::bad_request(
            "game_mismatch",
            "Challenge token belongs to a different discipline",
        ));
    }

    let now_ms = Utc::now().timestamp_millis();
    let server_elapsed_ms = now_ms - issued_at_ms;
    if !(0..=1_800_000).contains(&server_elapsed_ms) {
        return Err(AppError::forbidden(
            "expired_challenge",
            "Challenge token expired; start a fresh run",
        ));
    }

    let spec = expected_game.spec();
    if server_elapsed_ms < spec.min_duration_ms || client_duration_ms < spec.min_duration_ms / 2
    {
        return Err(AppError::forbidden(
            "implausible_timing",
            format!(
                "Run completed faster than physically plausible ({} ms < {} ms minimum)",
                server_elapsed_ms, spec.min_duration_ms
            ),
        ));
    }

    if !raw_value.is_finite()
        || raw_value < spec.min_plausible_raw
        || raw_value > spec.max_plausible_raw
    {
        return Err(AppError::bad_request(
            "implausible_score",
            format!(
                "Score {:.2} {} is outside plausible human telemetry bounds [{:.1}, {:.1}]",
                raw_value, spec.unit, spec.min_plausible_raw, spec.max_plausible_raw
            ),
        ));
    }

    // Consume nonce atomically (prevent replay attacks)
    if used_nonces.insert(challenge_id.to_string(), now_ms).is_some() {
        return Err(AppError::conflict(
            "replay_detected",
            "This challenge run was already submitted",
        ));
    }

    // Opportunistic cleanup when nonce cache grows
    if used_nonces.len() > 20_000 {
        let cutoff = now_ms - 1_800_000;
        used_nonces.retain(|_, ts| *ts >= cutoff);
    }

    Ok(VerifiedChallenge {
        challenge_id: challenge_id.to_string(),
        game_id: token_game,
        issued_at_ms,
        seed,
    })
}

fn sign_payload(secret: &str, payload: &str) -> String {
    let mut mac =
        HmacSha256::new_from_slice(secret.as_bytes()).expect("HMAC accepts keys of any length");
    mac.update(payload.as_bytes());
    hex::encode(mac.finalize().into_bytes())
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}
