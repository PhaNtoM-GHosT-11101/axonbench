# Stage 1: Build Frontend
FROM node:22-alpine AS web-builder
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# Stage 2: Build Rust Release Binary with Embedded Frontend
FROM rust:1-slim-bookworm AS rust-builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY crates/ ./crates/
COPY --from=web-builder /app/web/dist ./web/dist
RUN cargo build --release -p axonbench-server

# Stage 3: Minimal Distroless/Debian Runtime
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=rust-builder /app/target/release/axonbench-server /usr/local/bin/axonbench-server
RUN mkdir -p /data
ENV HOST=0.0.0.0 \
    PORT=8080 \
    DATABASE_PATH=/data/axonbench.db
EXPOSE 8080
VOLUME ["/data"]
CMD ["axonbench-server"]
