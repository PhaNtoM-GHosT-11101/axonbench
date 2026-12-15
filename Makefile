.PHONY: dev build run test check docker clean

build:
	./scripts/build.sh

dev:
	./scripts/dev.sh

run:
	./target/release/human-benchmark-v2

test:
	cargo test --workspace
	cd web && npm run build

check:
	cargo clippy --workspace --all-targets -- -D warnings
	cd web && npx tsc -b

docker:
	docker compose up --build

clean:
	cargo clean
	rm -rf web/dist web/node_modules human-benchmark-v2.db* axonbench.db*
