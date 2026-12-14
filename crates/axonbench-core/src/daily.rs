use chrono::Utc;
use serde::{Deserialize, Serialize};
use crate::games::GameId;
use crate::prng::{daily_seed_hash, Mulberry32};
use crate::scoring::{
    emoji_for_score, rank_grade, score_percept_angle, score_percept_count, score_percept_split,
    score_percept_tempo, score_percept_track,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Point2D {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CountRoundClient {
    pub flash_ms: u32,
    pub dots: Vec<Point2D>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrackRoundClient {
    pub start_x: f64,
    pub start_y: f64,
    pub vx: f64,
    pub vy: f64,
    pub gravity: f64,
    pub occlusion_x: f64,
    pub bounce_top: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AngleRoundClient {
    pub reference_deg: f64,
    pub decoy_deg_a: f64,
    pub decoy_deg_b: f64,
    pub flash_ms: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TempoRoundClient {
    pub bpm: u32,
    pub cue_beats: u32,
    pub blind_beats: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SplitRoundClient {
    pub target_pct: u32,
    pub ratio_label: String,
    pub inverted_orientation: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyChallengePublic {
    pub day_utc: String,
    pub challenge_number: i64,
    pub seed_fingerprint: String,
    pub count: CountRoundClient,
    pub track: TrackRoundClient,
    pub angle: AngleRoundClient,
    pub tempo: TempoRoundClient,
    pub split: SplitRoundClient,
}

#[derive(Debug, Clone)]
pub struct DailyGroundTruth {
    pub count_actual: f64,
    pub track_impact_y: f64,
    pub angle_actual_deg: f64,
    pub tempo_period_ms: f64,
    pub split_actual_pct: f64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct DailySubmissionPayload {
    pub day_utc: String,
    pub count_guess: f64,
    pub track_guess_y: f64,
    pub angle_guess_deg: f64,
    pub tempo_tap_intervals_ms: Vec<f64>,
    pub split_guess_pct: f64,
    pub duration_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyRoundOutcome {
    pub game_id: GameId,
    pub name: String,
    pub score: f64,
    pub guess_display: String,
    pub actual_display: String,
    pub delta_display: String,
    pub emoji: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyEvaluation {
    pub day_utc: String,
    pub challenge_number: i64,
    pub total_score: f64,
    pub rank_grade: String,
    pub emoji_grid: String,
    pub rounds: Vec<DailyRoundOutcome>,
}

pub fn current_utc_day() -> String {
    Utc::now().format("%Y-%m-%d").to_string()
}

pub fn challenge_number_for_day(day_utc: &str) -> i64 {
    let epoch = chrono::NaiveDate::from_ymd_opt(2026, 1, 1).unwrap();
    let date = chrono::NaiveDate::parse_from_str(day_utc, "%Y-%m-%d").unwrap_or(epoch);
    (date - epoch).num_days() + 1
}

/// Generates deterministic daily puzzle geometry + ground truth without leaking answers.
pub fn generate_daily(day_utc: &str, salt: &str) -> (DailyChallengePublic, DailyGroundTruth) {
    let seed_fingerprint = daily_seed_hash(day_utc, salt);

    // Round 1: Count (Numerosity) — 18..76 well-spaced dots
    let mut rng_count = Mulberry32::from_label(&format!("{seed_fingerprint}:count"));
    let count_n = rng_count.range_u32(18, 76);
    let flash_ms = rng_count.range_u32(780, 1080);
    let mut dots: Vec<Point2D> = Vec::with_capacity(count_n as usize);
    let mut attempts = 0;
    while dots.len() < count_n as usize && attempts < 2000 {
        attempts += 1;
        let x = rng_count.range_f64(0.10, 0.90);
        let y = rng_count.range_f64(0.12, 0.88);
        let too_close = dots
            .iter()
            .any(|p| (p.x - x).hypot(p.y - y) < 0.055);
        if !too_close {
            dots.push(Point2D {
                x: (x * 1000.0).round() / 1000.0,
                y: (y * 1000.0).round() / 1000.0,
            });
        }
    }
    let count_actual = dots.len() as f64;

    // Round 2: Track (Motion extrapolation in normalized [0..1] x [0..1] arena)
    let mut rng_track = Mulberry32::from_label(&format!("{seed_fingerprint}:track"));
    let start_x = 0.06;
    let start_y = rng_track.range_f64(0.28, 0.72);
    let vx = rng_track.range_f64(0.46, 0.68); // units/sec across normalized width
    let vy = rng_track.range_f64(-0.42, 0.25);
    let gravity = rng_track.range_f64(0.26, 0.56);
    let occlusion_x = rng_track.range_f64(0.52, 0.64);
    let bounce_top = true;

    let impact_y = simulate_track_impact_y(start_x, start_y, vx, vy, gravity, bounce_top);

    // Round 3: Angle (Orientation under decoy bias)
    let mut rng_angle = Mulberry32::from_label(&format!("{seed_fingerprint}:angle"));
    let target_angle = (rng_angle.range_f64(8.0, 352.0) * 10.0).round() / 10.0;
    let decoy_offset_a = rng_angle.range_f64(18.0, 52.0);
    let decoy_offset_b = rng_angle.range_f64(18.0, 52.0);

    // Round 4: Tempo (Blind metronome)
    let mut rng_tempo = Mulberry32::from_label(&format!("{seed_fingerprint}:tempo"));
    let bpm = rng_tempo.range_u32(78, 142);
    let tempo_period_ms = 60_000.0 / (bpm as f64);

    // Round 5: Split (Proportion)
    let mut rng_split = Mulberry32::from_label(&format!("{seed_fingerprint}:split"));
    let candidate_pcts = [17, 23, 28, 33, 38, 42, 62, 67, 73, 79, 84];
    let idx = rng_split.range_u32(0, (candidate_pcts.len() - 1) as u32) as usize;
    let target_pct = candidate_pcts[idx];
    let inverted = rng_split.next_f64() > 0.5;

    let public = DailyChallengePublic {
        day_utc: day_utc.to_string(),
        challenge_number: challenge_number_for_day(day_utc),
        seed_fingerprint: seed_fingerprint[..12].to_string(),
        count: CountRoundClient { flash_ms, dots },
        track: TrackRoundClient {
            start_x,
            start_y: (start_y * 10000.0).round() / 10000.0,
            vx: (vx * 10000.0).round() / 10000.0,
            vy: (vy * 10000.0).round() / 10000.0,
            gravity: (gravity * 10000.0).round() / 10000.0,
            occlusion_x: (occlusion_x * 10000.0).round() / 10000.0,
            bounce_top,
        },
        angle: AngleRoundClient {
            reference_deg: target_angle,
            decoy_deg_a: (target_angle + decoy_offset_a).rem_euclid(360.0),
            decoy_deg_b: (target_angle - decoy_offset_b).rem_euclid(360.0),
            flash_ms: 1450,
        },
        tempo: TempoRoundClient {
            bpm,
            cue_beats: 4,
            blind_beats: 4,
        },
        split: SplitRoundClient {
            target_pct,
            ratio_label: format!("{target_pct}%"),
            inverted_orientation: inverted,
        },
    };

    let truth = DailyGroundTruth {
        count_actual,
        track_impact_y: impact_y,
        angle_actual_deg: target_angle,
        tempo_period_ms,
        split_actual_pct: target_pct as f64,
    };

    (public, truth)
}

/// Fixed-timestep physics matching client canvas simulation (`dt = 1/120s`) until `x >= 0.94`.
pub fn simulate_track_impact_y(
    start_x: f64,
    start_y: f64,
    vx: f64,
    mut vy: f64,
    gravity: f64,
    bounce_walls: bool,
) -> f64 {
    let dt = 1.0 / 120.0;
    let mut x = start_x;
    let mut y = start_y;
    for _ in 0..1000 {
        vy += gravity * dt;
        x += vx * dt;
        y += vy * dt;
        if bounce_walls {
            if y < 0.08 {
                y = 0.08 + (0.08 - y);
                vy = vy.abs() * 0.92;
            } else if y > 0.92 {
                y = 0.92 - (y - 0.92);
                vy = -vy.abs() * 0.92;
            }
        }
        if x >= 0.94 {
            break;
        }
    }
    y.clamp(0.08, 0.92)
}

pub fn evaluate_daily(
    day_utc: &str,
    salt: &str,
    submission: &DailySubmissionPayload,
) -> DailyEvaluation {
    let (_public, truth) = generate_daily(day_utc, salt);

    let s_count = (score_percept_count(submission.count_guess, truth.count_actual) * 10.0).round() / 10.0;
    let s_track = (score_percept_track(submission.track_guess_y, truth.track_impact_y) * 10.0).round() / 10.0;
    let s_angle = (score_percept_angle(submission.angle_guess_deg, truth.angle_actual_deg) * 10.0).round() / 10.0;
    let s_tempo = (score_percept_tempo(&submission.tempo_tap_intervals_ms, truth.tempo_period_ms) * 10.0).round() / 10.0;
    let s_split = (score_percept_split(submission.split_guess_pct, truth.split_actual_pct) * 10.0).round() / 10.0;

    let mean_tap_ms = if submission.tempo_tap_intervals_ms.is_empty() {
        0.0
    } else {
        submission.tempo_tap_intervals_ms.iter().sum::<f64>()
            / submission.tempo_tap_intervals_ms.len() as f64
    };

    let total_score = ((s_count + s_track + s_angle + s_tempo + s_split) / 5.0 * 10.0).round() / 10.0;
    let grade = rank_grade(total_score).to_string();
    let emoji_grid = format!(
        "{}{}{}{}{}",
        emoji_for_score(s_count),
        emoji_for_score(s_track),
        emoji_for_score(s_angle),
        emoji_for_score(s_tempo),
        emoji_for_score(s_split),
    );

    let angle_diff = {
        let d = (submission.angle_guess_deg - truth.angle_actual_deg).rem_euclid(360.0);
        d.min(360.0 - d)
    };

    let rounds = vec![
        DailyRoundOutcome {
            game_id: GameId::PerceptCount,
            name: "Swarm Count".to_string(),
            score: s_count,
            guess_display: format!("{:.0} dots", submission.count_guess),
            actual_display: format!("{:.0} dots", truth.count_actual),
            delta_display: format!("{:+.0} dots", submission.count_guess - truth.count_actual),
            emoji: emoji_for_score(s_count).to_string(),
        },
        DailyRoundOutcome {
            game_id: GameId::PerceptTrack,
            name: "Ghost Trajectory".to_string(),
            score: s_track,
            guess_display: format!("{:.1}% height", submission.track_guess_y * 100.0),
            actual_display: format!("{:.1}% height", truth.track_impact_y * 100.0),
            delta_display: format!(
                "{:+.1}%",
                (submission.track_guess_y - truth.track_impact_y) * 100.0
            ),
            emoji: emoji_for_score(s_track).to_string(),
        },
        DailyRoundOutcome {
            game_id: GameId::PerceptAngle,
            name: "Vector Lock".to_string(),
            score: s_angle,
            guess_display: format!("{:.1}°", submission.angle_guess_deg.rem_euclid(360.0)),
            actual_display: format!("{:.1}°", truth.angle_actual_deg),
            delta_display: format!("±{:.1}°", angle_diff),
            emoji: emoji_for_score(s_angle).to_string(),
        },
        DailyRoundOutcome {
            game_id: GameId::PerceptTempo,
            name: "Pulse Metronome".to_string(),
            score: s_tempo,
            guess_display: format!("{:.0} ms", mean_tap_ms),
            actual_display: format!("{:.0} ms", truth.tempo_period_ms),
            delta_display: format!("{:+.0} ms", mean_tap_ms - truth.tempo_period_ms),
            emoji: emoji_for_score(s_tempo).to_string(),
        },
        DailyRoundOutcome {
            game_id: GameId::PerceptSplit,
            name: "Chroma Split".to_string(),
            score: s_split,
            guess_display: format!("{:.1}%", submission.split_guess_pct),
            actual_display: format!("{:.0}%", truth.split_actual_pct),
            delta_display: format!("{:+.1}%", submission.split_guess_pct - truth.split_actual_pct),
            emoji: emoji_for_score(s_split).to_string(),
        },
    ];

    DailyEvaluation {
        day_utc: day_utc.to_string(),
        challenge_number: challenge_number_for_day(day_utc),
        total_score,
        rank_grade: grade,
        emoji_grid,
        rounds,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn daily_generation_is_deterministic_and_gradable() {
        let (pub1, truth1) = generate_daily("2026-12-15", "test-salt");
        let (pub2, truth2) = generate_daily("2026-12-15", "test-salt");
        assert_eq!(pub1.count.dots.len(), pub2.count.dots.len());
        assert_eq!(truth1.track_impact_y, truth2.track_impact_y);

        let perfect = DailySubmissionPayload {
            day_utc: "2026-12-15".to_string(),
            count_guess: truth1.count_actual,
            track_guess_y: truth1.track_impact_y,
            angle_guess_deg: truth1.angle_actual_deg,
            tempo_tap_intervals_ms: vec![truth1.tempo_period_ms; 4],
            split_guess_pct: truth1.split_actual_pct,
            duration_ms: 45_000,
        };
        let eval = evaluate_daily("2026-12-15", "test-salt", &perfect);
        assert_eq!(eval.total_score, 100.0);
        assert_eq!(eval.rank_grade, "S+");
        assert_eq!(eval.emoji_grid, "🟦🟦🟦🟦🟦");
    }
}
