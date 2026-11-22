#!/usr/bin/env bash
# Re-signs app-release.apk with the official NIGHTFALL release key (maintainer only).
#
# Contributors don't need this: `./gradlew assembleRelease` signs with your own debug key.
#
# Reads ./keystore.properties (git-ignored):
#   storeFile, storePassword, keyAlias, keyPassword   the release key
#   lineageFile                                       key-rotation record (old debug key -> release key)
#   debugKeystore                                     the original signing key (needed with the lineage)
# The lineage lets phones that have the first, debug-signed NIGHTFALL accept this build as an update.
set -euo pipefail
cd "$(dirname "$0")/.."

props=keystore.properties
[[ -f $props ]] || { echo "No $props: only the maintainer can make official builds." >&2; exit 1; }
prop() { grep -E "^$1=" "$props" | cut -d= -f2-; }

sdk=${ANDROID_HOME:-$(grep -E '^sdk.dir=' local.properties | cut -d= -f2-)}
bt="$sdk/build-tools/$(ls "$sdk/build-tools" | sort -V | tail -1)"
version=$(grep -E 'versionName = ' app/build.gradle.kts | head -1 | sed -E 's/.*"(.*)".*/\1/')
in=app/build/outputs/apk/release/app-release.apk
out=dist/NIGHTFALL-$version.apk
[[ -f $in ]] || { echo "Build first: ./gradlew assembleRelease" >&2; exit 1; }
mkdir -p dist

"$bt/apksigner" sign \
  --ks "$(prop debugKeystore)" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android \
  --next-signer \
  --ks "$(prop storeFile)" --ks-key-alias "$(prop keyAlias)" \
  --ks-pass "pass:$(prop storePassword)" --key-pass "pass:$(prop keyPassword)" \
  --lineage "$(prop lineageFile)" --rotation-min-sdk-version 28 \
  --out "$out" "$in"

"$bt/apksigner" verify --print-certs "$out" 2>/dev/null | grep -E 'Signer #1 certificate (DN|SHA-256)'
(cd dist && sha256sum "$(basename "$out")" > "$(basename "$out").sha256" && cat "$(basename "$out").sha256")
