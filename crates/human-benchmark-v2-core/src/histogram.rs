use serde::{Deserialize, Serialize};
use crate::games::GameId;

pub const HISTOGRAM_BINS: usize = 60;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DistributionBucket {
    pub start: f64,
    pub end: f64,
    pub count: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DistributionReport {
    pub game_id: GameId,
    pub unit: String,
    pub higher_is_better: bool,
    pub real_runs: u64,
    pub mean: f64,
    pub median: f64,
    pub bins: Vec<DistributionBucket>,
}

/// O(1) empirical + scientific-prior percentile & histogram tracker per game.
#[derive(Debug, Clone)]
pub struct GameHistogram {
    pub game_id: GameId,
    pub domain_min: f64,
    pub domain_max: f64,
    pub higher_is_better: bool,
    pub prior_bins: [f64; HISTOGRAM_BINS],
    pub real_bins: [u64; HISTOGRAM_BINS],
    pub real_runs: u64,
    pub real_sum: f64,
}

impl GameHistogram {
    pub fn new(game_id: GameId) -> Self {
        let spec = game_id.spec();
        let mut prior_bins = [0.0_f64; HISTOGRAM_BINS];
        let step = (spec.domain_max - spec.domain_min) / HISTOGRAM_BINS as f64;
        let prior_weight = 500.0;

        let mut raw_pdf = [0.0_f64; HISTOGRAM_BINS];
        let mut pdf_sum = 0.0;
        for (i, slot) in raw_pdf.iter_mut().enumerate() {
            let mid = spec.domain_min + (i as f64 + 0.5) * step;
            let z = (mid - spec.prior_mean) / spec.prior_std.max(1e-6);
            let val = (-0.5 * z * z).exp();
            *slot = val;
            pdf_sum += val;
        }

        if pdf_sum > 0.0 {
            for i in 0..HISTOGRAM_BINS {
                prior_bins[i] = (raw_pdf[i] / pdf_sum) * prior_weight;
            }
        }

        Self {
            game_id,
            domain_min: spec.domain_min,
            domain_max: spec.domain_max,
            higher_is_better: spec.higher_is_better,
            prior_bins,
            real_bins: [0; HISTOGRAM_BINS],
            real_runs: 0,
            real_sum: 0.0,
        }
    }

    fn bin_index(&self, value: f64) -> usize {
        let clamped = value.clamp(self.domain_min, self.domain_max);
        let norm = (clamped - self.domain_min) / (self.domain_max - self.domain_min).max(1e-9);
        let idx = (norm * HISTOGRAM_BINS as f64).floor() as usize;
        idx.min(HISTOGRAM_BINS - 1)
    }

    pub fn record(&mut self, raw_value: f64) {
        let idx = self.bin_index(raw_value);
        self.real_bins[idx] = self.real_bins[idx].saturating_add(1);
        self.real_runs = self.real_runs.saturating_add(1);
        self.real_sum += raw_value;
    }

    /// Returns global percentile in [0.1, 99.9] (higher = better performance relative to population).
    pub fn percentile(&self, raw_value: f64) -> f64 {
        let step = (self.domain_max - self.domain_min) / HISTOGRAM_BINS as f64;
        let mut total_weight = 0.0;
        let mut beaten_weight = 0.0;

        for i in 0..HISTOGRAM_BINS {
            let w = self.prior_bins[i] + self.real_bins[i] as f64;
            total_weight += w;
            let bin_start = self.domain_min + (i as f64) * step;
            let bin_end = bin_start + step;

            if self.higher_is_better {
                if raw_value >= bin_end {
                    beaten_weight += w;
                } else if raw_value > bin_start {
                    let frac = (raw_value - bin_start) / step;
                    beaten_weight += w * frac;
                }
            } else if raw_value <= bin_start {
                beaten_weight += w;
            } else if raw_value < bin_end {
                let frac = (bin_end - raw_value) / step;
                beaten_weight += w * frac;
            }
        }

        if total_weight <= 0.0 {
            return 50.0;
        }
        let pct = (beaten_weight / total_weight) * 100.0;
        (pct.clamp(0.1, 99.9) * 10.0).round() / 10.0
    }

    pub fn report(&self) -> DistributionReport {
        let spec = self.game_id.spec();
        let step = (self.domain_max - self.domain_min) / HISTOGRAM_BINS as f64;
        let mut bins = Vec::with_capacity(HISTOGRAM_BINS);
        let mut total = 0.0;
        let mut weighted_sum = 0.0;

        for i in 0..HISTOGRAM_BINS {
            let start = self.domain_min + (i as f64) * step;
            let end = start + step;
            let mid = (start + end) * 0.5;
            let count = (self.prior_bins[i] + self.real_bins[i] as f64 * 5.0).round();
            total += count;
            weighted_sum += mid * count;
            bins.push(DistributionBucket {
                start: (start * 10.0).round() / 10.0,
                end: (end * 10.0).round() / 10.0,
                count,
            });
        }

        let mut cumulative = 0.0;
        let mut median = spec.prior_mean;
        for b in &bins {
            cumulative += b.count;
            if cumulative >= total * 0.5 {
                median = ((b.start + b.end) * 0.5 * 10.0).round() / 10.0;
                break;
            }
        }

        let mean = if self.real_runs >= 10 {
            (self.real_sum / self.real_runs as f64 * 10.0).round() / 10.0
        } else if total > 0.0 {
            (weighted_sum / total * 10.0).round() / 10.0
        } else {
            spec.prior_mean
        };

        DistributionReport {
            game_id: self.game_id,
            unit: spec.unit.to_string(),
            higher_is_better: spec.higher_is_better,
            real_runs: self.real_runs,
            mean,
            median,
            bins,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reaction_time_lower_is_higher_percentile() {
        let h = GameHistogram::new(GameId::ReactionTime);
        assert!(h.percentile(175.0) > 85.0);
        assert!(h.percentile(340.0) < 15.0);
    }
}
