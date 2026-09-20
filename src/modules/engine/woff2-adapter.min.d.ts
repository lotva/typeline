/**
 * Types for the vendored WOFF2 adapter (from woff2-encoder / Kyedo, MIT).
 * @see https://github.com/itskyedo/woff2-encoder
 */

export type Woff2Module = {
	compress(data: Uint8Array): Uint8Array | null
	decompress(data: Uint8Array): Uint8Array | null
}

export type Woff2ModuleConfig = {
	wasmBinary?: ArrayBuffer
}

export default function createWoff2Module(config?: Woff2ModuleConfig): Promise<Woff2Module>
