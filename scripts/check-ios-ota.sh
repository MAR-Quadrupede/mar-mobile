#!/usr/bin/env bash
set -euo pipefail

# Exact source revision used by TestFlight 1.0.0 (3). Advance only after a new native release.
baseline=01444ce342510bfce55aa8b356a1dee220591b3a
git cat-file -e "$baseline^{commit}"

# Compare the complete tree, not just the current push: a later JS-only push
# must not publish after an earlier incompatible native change.
git diff --exit-code --no-renames --name-status "$baseline" HEAD -- . \
  ':!apps/mobile/src' ':!apps/mobile/App.tsx' ':!apps/mobile/index.ts' \
  ':!.github/workflows' ':!scripts/check-ios-ota.sh' ':!README.md' || {
  echo '::error::Changes outside the OTA allowlist. Verify compatibility or release a new native build before updating the baseline.'
  exit 1
}
