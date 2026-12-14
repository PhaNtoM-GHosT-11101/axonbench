use sha2::{Digest, Sha256};

/// Deterministic 32-bit PRNG (Mulberry32) matching TypeScript implementation bit-for-bit.
#[derive(Debug, Clone)]
pub struct Mulberry32 {
    state: u32,
}

impl Mulberry32 {
    pub fn new(seed: u32) -> Self {
        Self { state: seed }
    }

    pub fn from_label(label: &str) -> Self {
        let mut hasher = Sha256::new();
        hasher.update(label.as_bytes());
        let digest = hasher.finalize();
        let seed = u32::from_be_bytes([digest[0], digest[1], digest[2], digest[3]]);
        Self::new(seed)
    }

    pub fn next_u32(&mut self) -> u32 {
        self.state = self.state.wrapping_add(0x6D2B_79F5);
        let mut t = self.state;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        t ^ (t >> 14)
    }

    /// Returns a float in [0.0, 1.0) identical to JS `(next_u32() >>> 0) / 4294967296`.
    pub fn next_f64(&mut self) -> f64 {
        (self.next_u32() as f64) / 4_294_967_296.0
    }

    pub fn range_f64(&mut self, min: f64, max: f64) -> f64 {
        min + self.next_f64() * (max - min)
    }

    pub fn range_u32(&mut self, min_inclusive: u32, max_inclusive: u32) -> u32 {
        if max_inclusive <= min_inclusive {
            return min_inclusive;
        }
        let span = max_inclusive - min_inclusive + 1;
        min_inclusive + (self.next_f64() * (span as f64)).floor() as u32
    }
}

pub fn daily_seed_hash(day_utc: &str, secret_salt: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(secret_salt.as_bytes());
    hasher.update(b":axonbench-daily:");
    hasher.update(day_utc.as_bytes());
    hex::encode(hasher.finalize())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deterministic_sequence_repeats() {
        let mut a = Mulberry32::from_label("2026-12-15:count");
        let mut b = Mulberry32::from_label("2026-12-15:count");
        for _ in 0..20 {
            assert_eq!(a.next_u32(), b.next_u32());
        }
    }
}
