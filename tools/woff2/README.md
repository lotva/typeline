# WOFF2 WASM

`woff2.cc` exposes Google WOFF2 through a small C ABI. The app instantiates the resulting standalone WASM directly, so no generated Emscripten JavaScript is shipped.

The build is pinned to:

- Emscripten 6.0.9
- Google WOFF2 `fb9c3379f2605b10f3e8f1d9636664ab5576775c`
- Brotli `533843e3546cd24c8344eaa899c6b0b681c8d222`

Install and activate that Emscripten version, then run:

```sh
pnpm build:woff2
```

The command downloads the pinned source archives into a temporary directory and replaces `public/woff2.wasm`.
