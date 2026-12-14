use std::sync::{atomic::Ordering, Arc};

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    response::Response,
};
use serde::Serialize;
use tokio::sync::broadcast::error::RecvError;

use crate::state::AppState;

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum WsServerMessage {
    Stats {
        active_users: usize,
        total_runs: u64,
    },
    Pulse {
        kind: String,
        player: String,
        game_id: String,
        game_name: String,
        headline: String,
        badge: String,
        timestamp_ms: i64,
    },
}

pub async fn pulse_ws(ws: WebSocketUpgrade, State(state): State<Arc<AppState>>) -> Response {
    ws.on_upgrade(move |socket| handle_socket(socket, state))
}

async fn handle_socket(mut socket: WebSocket, state: Arc<AppState>) {
    state.active_ws.fetch_add(1, Ordering::Relaxed);
    let mut rx = state.pulse_tx.subscribe();

    let init = WsServerMessage::Stats {
        active_users: state.active_ws.load(Ordering::Relaxed),
        total_runs: state.total_runs.load(Ordering::Relaxed),
    };
    if let Ok(txt) = serde_json::to_string(&init) {
        let _ = socket.send(Message::Text(txt.into())).await;
    }

    let mut heartbeat = tokio::time::interval(std::time::Duration::from_secs(12));

    loop {
        tokio::select! {
            msg = rx.recv() => {
                match msg {
                    Ok(ev) => {
                        let wire = WsServerMessage::Pulse {
                            kind: ev.kind,
                            player: ev.player,
                            game_id: ev.game_id,
                            game_name: ev.game_name,
                            headline: ev.headline,
                            badge: ev.badge,
                            timestamp_ms: ev.timestamp_ms,
                        };
                        if let Ok(txt) = serde_json::to_string(&wire)
                            && socket.send(Message::Text(txt.into())).await.is_err()
                        {
                            break;
                        }
                    }
                    Err(RecvError::Lagged(_)) => continue,
                    Err(RecvError::Closed) => break,
                }
            }
            _ = heartbeat.tick() => {
                let stats = WsServerMessage::Stats {
                    active_users: state.active_ws.load(Ordering::Relaxed),
                    total_runs: state.total_runs.load(Ordering::Relaxed),
                };
                if let Ok(txt) = serde_json::to_string(&stats)
                    && socket.send(Message::Text(txt.into())).await.is_err()
                {
                    break;
                }
            }
            incoming = socket.recv() => {
                match incoming {
                    Some(Ok(Message::Close(_))) | None => break,
                    Some(Ok(Message::Ping(p))) => {
                        if socket.send(Message::Pong(p)).await.is_err() {
                            break;
                        }
                    }
                    _ => {}
                }
            }
        }
    }

    state.active_ws.fetch_sub(1, Ordering::Relaxed);
}
