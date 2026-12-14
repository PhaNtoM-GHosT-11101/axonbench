use rand::RngCore;
use std::env;

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub host: String,
    pub port: u16,
    pub database_path: String,
    pub app_secret: String,
    pub cors_origin: String,
    pub seed_demo: bool,
}

impl AppConfig {
    pub fn from_env() -> Self {
        let host = env::var("HOST").unwrap_or_else(|_| "0.0.0.0".to_string());
        let port = env::var("PORT")
            .ok()
            .and_then(|s| s.parse::<u16>().ok())
            .unwrap_or(8080);
        let database_path =
            env::var("DATABASE_PATH").unwrap_or_else(|_| "axonbench.db".to_string());
        let app_secret = env::var("APP_SECRET").unwrap_or_else(|_| {
            let mut bytes = [0u8; 32];
            rand::thread_rng().fill_bytes(&mut bytes);
            hex::encode(bytes)
        });
        let cors_origin = env::var("CORS_ORIGIN").unwrap_or_else(|_| "*".to_string());
        let seed_demo = env::var("SEED_DEMO")
            .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
            .unwrap_or(false);

        Self {
            host,
            port,
            database_path,
            app_secret,
            cors_origin,
            seed_demo,
        }
    }
}
