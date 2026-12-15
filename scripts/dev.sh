#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

trap 'kill 0' EXIT

echo "==> Starting Rust backend on :8080..."
PORT=8080 cargo run -p human-benchmark-v2-server &

echo "==> Starting Vite frontend dev server on :5173..."
(cd web && npm run dev) &

wait
