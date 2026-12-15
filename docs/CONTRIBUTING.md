# Contributing to Human Benchmark v2

Thank you for helping improve Human Benchmark v2!

## Adding a New Cognitive or Perceptual Discipline

1. **Core Spec (`crates/human-benchmark-v2-core/src/games.rs`)**:
   - Add your variant to `GameId` and `GameId::ALL`.
   - Define `GameSpec` with accurate `unit`, `higher_is_better`, plausibility limits (`min_plausible_raw`, `max_plausible_raw`, `min_duration_ms`), and empirical population priors (`domain_min`, `domain_max`, `prior_mean`, `prior_std`).
2. **Scoring (`crates/human-benchmark-v2-core/src/scoring.rs`)**:
   - Implement normalization onto `0.0..=100.0` inside `normalize_game_score`.
   - Add unit tests verifying monotonic behavior and boundary safety.
3. **Frontend Engine (`web/src/games/`)**:
   - Add the slug to `GameId` in `web/src/types/api.ts` and icon in `web/src/games/registry.ts`.
   - Create a self-contained game component implementing `onBeginRun` and `onComplete`, using `soundEngine` for tactile acoustic feedback.
   - Register it in `web/src/pages/GameArenaPage.tsx`.

## Quality Gates Before Opening a PR

```bash
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
cd web && npm run build
```
