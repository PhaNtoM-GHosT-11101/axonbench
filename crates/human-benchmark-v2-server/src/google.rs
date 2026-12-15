use std::sync::Arc;
use std::time::{Duration, Instant};

use jsonwebtoken::{decode, decode_header, jwk::JwkSet, Algorithm, DecodingKey, Validation};
use serde::Deserialize;
use tokio::sync::RwLock;

use crate::error::AppError;

const GOOGLE_JWKS_URL: &str = "https://www.googleapis.com/oauth2/v3/certs";

#[derive(Debug, Clone, Deserialize)]
pub struct GoogleClaims {
    pub sub: String,
    pub email: String,
    #[serde(default)]
    pub email_verified: bool,
    pub name: Option<String>,
}

struct CachedJwks {
    jwks: JwkSet,
    fetched_at: Instant,
}

#[derive(Clone)]
pub struct GoogleVerifier {
    http: reqwest::Client,
    cache: Arc<RwLock<Option<CachedJwks>>>,
}

impl Default for GoogleVerifier {
    fn default() -> Self {
        Self::new()
    }
}

impl GoogleVerifier {
    pub fn new() -> Self {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(8))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self {
            http,
            cache: Arc::new(RwLock::new(None)),
        }
    }

    async fn fetch_jwks(&self, force_refresh: bool) -> Result<JwkSet, AppError> {
        if !force_refresh {
            let guard = self.cache.read().await;
            if let Some(entry) = &*guard
                && entry.fetched_at.elapsed() < Duration::from_secs(3600)
            {
                return Ok(entry.jwks.clone());
            }
        }

        let jwks: JwkSet = self
            .http
            .get(GOOGLE_JWKS_URL)
            .send()
            .await
            .map_err(|_| AppError::internal("Failed reaching Google OAuth key server"))?
            .error_for_status()
            .map_err(|_| AppError::internal("Google OAuth key server returned error"))?
            .json()
            .await
            .map_err(|_| AppError::internal("Invalid JWKS format from Google"))?;

        let mut guard = self.cache.write().await;
        *guard = Some(CachedJwks {
            jwks: jwks.clone(),
            fetched_at: Instant::now(),
        });
        Ok(jwks)
    }

    pub async fn verify_id_token(
        &self,
        id_token: &str,
        expected_client_id: &str,
    ) -> Result<GoogleClaims, AppError> {
        let header = decode_header(id_token)
            .map_err(|_| AppError::unauthorized("Malformed Google credential token"))?;
        let kid = header
            .kid
            .as_deref()
            .ok_or_else(|| AppError::unauthorized("Google token missing key id"))?;

        let mut jwks = self.fetch_jwks(false).await?;
        let mut jwk = jwks.find(kid);
        if jwk.is_none() {
            jwks = self.fetch_jwks(true).await?;
            jwk = jwks.find(kid);
        }

        let Some(key) = jwk else {
            return Err(AppError::unauthorized("Unrecognized Google signing key"));
        };

        verify_token_with_jwk(id_token, expected_client_id, key)
    }
}

pub fn verify_token_with_jwk(
    id_token: &str,
    expected_client_id: &str,
    jwk: &jsonwebtoken::jwk::Jwk,
) -> Result<GoogleClaims, AppError> {
    let decoding_key = DecodingKey::from_jwk(jwk)
        .map_err(|_| AppError::unauthorized("Unsupported Google signing key format"))?;

    let mut validation = Validation::new(Algorithm::RS256);
    validation.set_audience(&[expected_client_id]);
    validation.set_issuer(&["https://accounts.google.com", "accounts.google.com"]);

    let data = decode::<GoogleClaims>(id_token, &decoding_key, &validation)
        .map_err(|_| AppError::unauthorized("Google token signature or audience check failed"))?;

    if !data.claims.email_verified {
        return Err(AppError::unauthorized("Google email address is not verified"));
    }

    Ok(data.claims)
}

#[cfg(test)]
mod tests {
    use super::*;
    use jsonwebtoken::jwk::{AlgorithmParameters, CommonParameters, Jwk, PublicKeyUse, RSAKeyParameters, RSAKeyType};

    #[test]
    fn rejects_invalid_jwt_string() {
        let dummy = Jwk {
            common: CommonParameters {
                public_key_use: Some(PublicKeyUse::Signature),
                key_id: Some("k1".to_string()),
                ..Default::default()
            },
            algorithm: AlgorithmParameters::RSA(RSAKeyParameters {
                key_type: RSAKeyType::RSA,
                n: "AQAB".to_string(),
                e: "AQAB".to_string(),
            }),
        };
        assert!(verify_token_with_jwk("not.a.jwt", "client-123", &dummy).is_err());
    }
}
