#!/usr/bin/env bash
set -euo pipefail

# Only run on EAS Build runners (avoid slowing down local npm install)
if [[ -z "${EAS_BUILD:-}" ]]; then
  exit 0
fi

echo "==> [EAS Build] Preparing Rust toolchain for mar-core..."
if ! command -v cargo >/dev/null 2>&1; then
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
fi
export PATH="$HOME/.cargo/bin:$PATH"

if [[ "${EAS_BUILD_PLATFORM:-}" == "android" ]]; then
  rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
  if ! command -v cargo-ndk >/dev/null 2>&1; then
    cargo install cargo-ndk
  fi
elif [[ "${EAS_BUILD_PLATFORM:-}" == "ios" ]]; then
  rustup target add aarch64-apple-ios aarch64-apple-ios-sim
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
"$SCRIPT_DIR/build-rust.sh"
