#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUST_DIR="$ROOT_DIR/rust/mar-core"
MODULE_DIR="$ROOT_DIR/modules/mar-core-native"

echo "==> Building mar-core Rust library..."
cd "$RUST_DIR"

# 1. Host build for UniFFI bindgen
cargo build --release

LIB_EXT="dylib"
if [[ "$(uname -s)" == "Linux" ]]; then
  LIB_EXT="so"
fi
HOST_LIB="$RUST_DIR/target/release/libmar_core.$LIB_EXT"

echo "==> Generating Swift & Kotlin UniFFI bindings..."
mkdir -p "$MODULE_DIR/ios/Generated"
mkdir -p "$MODULE_DIR/android/src/main/java"

cargo run --bin uniffi-bindgen generate \
  --library "$HOST_LIB" \
  --language swift \
  --out-dir "$MODULE_DIR/ios/Generated"

cargo run --bin uniffi-bindgen generate \
  --library "$HOST_LIB" \
  --language kotlin \
  --out-dir "$MODULE_DIR/android/src/main/java"

# 2. Android NDK targets (if cargo-ndk is installed)
if command -v cargo-ndk >/dev/null 2>&1; then
  echo "==> Building Android jniLibs..."
  cargo ndk \
    -t arm64-v8a \
    -t armeabi-v7a \
    -t x86_64 \
    -o "$MODULE_DIR/android/src/main/jniLibs" \
    build --release
else
  echo "WARN: cargo-ndk not found, skipping Android native .so build"
fi

# 3. iOS XCFramework (macOS only)
if [[ "$(uname -s)" == "Darwin" ]] && command -v xcodebuild >/dev/null 2>&1; then
  echo "==> Building iOS targets (device + simulator)..."
  cargo build --release --target aarch64-apple-ios
  cargo build --release --target aarch64-apple-ios-sim

  headers_dir="$(mktemp -d)"
  trap 'rm -rf "$headers_dir"' EXIT
  cp "$MODULE_DIR/ios/Generated/mar_coreFFI.h" "$headers_dir/"
  cp "$MODULE_DIR/ios/Generated/mar_coreFFI.modulemap" "$headers_dir/module.modulemap"

  rm -rf "$MODULE_DIR/ios/MarCore.xcframework"
  xcodebuild -create-xcframework \
    -library "$RUST_DIR/target/aarch64-apple-ios/release/libmar_core.a" \
    -headers "$headers_dir" \
    -library "$RUST_DIR/target/aarch64-apple-ios-sim/release/libmar_core.a" \
    -headers "$headers_dir" \
    -output "$MODULE_DIR/ios/MarCore.xcframework"
else
  echo "WARN: macOS/xcodebuild not available, skipping iOS XCFramework"
fi

echo "==> Done."
