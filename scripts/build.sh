#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> [1/2] Building production frontend (web/dist)..."
(cd web && npm ci --silent 2>/dev/null || npm install --silent)
(cd web && npm run build)

echo "==> [2/2] Compiling native release binary (axonbench-server)..."
cargo build --release -p axonbench-server

echo ""
echo "Build complete!"
echo "Single self-contained executable: $ROOT_DIR/target/release/axonbench-server"
echo "Run with: PORT=8080 ./target/release/axonbench-server"
