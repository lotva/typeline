#!/usr/bin/env bash

set -euo pipefail

readonly EMSCRIPTEN_VERSION='6.0.9'
readonly WOFF2_COMMIT='fb9c3379f2605b10f3e8f1d9636664ab5576775c'
readonly BROTLI_COMMIT='533843e3546cd24c8344eaa899c6b0b681c8d222'
readonly ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
readonly EMCC="${EMCC:-emcc}"

if ! command -v "$EMCC" >/dev/null 2>&1; then
	echo "emcc ${EMSCRIPTEN_VERSION} is required" >&2
	exit 1
fi

if ! "$EMCC" --version | head -n 1 | grep -Fq "$EMSCRIPTEN_VERSION"; then
	echo "Expected Emscripten ${EMSCRIPTEN_VERSION}" >&2
	exit 1
fi

readonly BUILD_DIR="$(mktemp -d "${TMPDIR:-/tmp}/typeline-woff2.XXXXXX")"
trap 'rm -rf "$BUILD_DIR"' EXIT

curl --location --fail --silent --show-error \
	"https://github.com/google/woff2/archive/${WOFF2_COMMIT}.tar.gz" \
	--output "$BUILD_DIR/woff2.tar.gz"
curl --location --fail --silent --show-error \
	"https://github.com/google/brotli/archive/${BROTLI_COMMIT}.tar.gz" \
	--output "$BUILD_DIR/brotli.tar.gz"

mkdir -p "$BUILD_DIR/woff2" "$BUILD_DIR/brotli" "$BUILD_DIR/woff2/brotli"
tar -xzf "$BUILD_DIR/woff2.tar.gz" --strip-components=1 -C "$BUILD_DIR/woff2"
tar -xzf "$BUILD_DIR/brotli.tar.gz" --strip-components=1 -C "$BUILD_DIR/brotli"
cp -R "$BUILD_DIR/brotli/." "$BUILD_DIR/woff2/brotli/"

readonly WOFF2_DIR="$BUILD_DIR/woff2"
sources=(
	"$WOFF2_DIR"/brotli/c/common/*.c
	"$WOFF2_DIR"/brotli/c/dec/*.c
	"$WOFF2_DIR"/brotli/c/enc/*.c
	"$WOFF2_DIR/src/table_tags.cc"
	"$WOFF2_DIR/src/variable_length.cc"
	"$WOFF2_DIR/src/woff2_common.cc"
	"$WOFF2_DIR/src/woff2_dec.cc"
	"$WOFF2_DIR/src/woff2_out.cc"
	"$WOFF2_DIR/src/font.cc"
	"$WOFF2_DIR/src/glyph.cc"
	"$WOFF2_DIR/src/normalize.cc"
	"$WOFF2_DIR/src/transform.cc"
	"$WOFF2_DIR/src/woff2_enc.cc"
	"$ROOT_DIR/tools/woff2/woff2.cc"
)

"$EMCC" \
	-Oz \
	-flto \
	-ffile-prefix-map="$BUILD_DIR"=/build \
	-ffile-prefix-map="$ROOT_DIR"=/project \
	-sDEFAULT_TO_CXX=1 \
	-I"$WOFF2_DIR/include" \
	-I"$WOFF2_DIR/src" \
	-I"$WOFF2_DIR/brotli/c/include" \
	"${sources[@]}" \
	-sSTANDALONE_WASM=1 \
	-sALLOW_MEMORY_GROWTH=1 \
	-sASSERTIONS=0 \
	-sFILESYSTEM=0 \
	-sDISABLE_EXCEPTION_CATCHING=1 \
	-sMALLOC=emmalloc \
	-sEXPORTED_FUNCTIONS=_malloc,_free,_typeline_woff2_compress,_typeline_woff2_decompress \
	--no-entry \
	-o "$ROOT_DIR/public/woff2.wasm"

echo "Built public/woff2.wasm"
