import { FontCapacityError } from './errors'

type Woff2Exports = {
	memory: WebAssembly.Memory
	malloc(size: number): number
	free(pointer: number): void
	typeline_woff2_compress(input: number, inputSize: number, outputSize: number): number
	typeline_woff2_decompress(input: number, inputSize: number, outputSize: number): number
	initialize(): void
}

export type Woff2Module = {
	compress(input: Uint8Array): Uint8Array | null
	decompress(input: Uint8Array): Uint8Array | null
}

function callWasmFunction(fn: Function, args: number[]): number {
	const result: unknown = Reflect.apply(fn, undefined, args)
	if (typeof result !== 'number') throw new Error('Invalid WOFF2 WASM result')
	return result
}

function createWoff2Imports(): WebAssembly.Imports {
	return {
		env: {
			emscripten_notify_memory_growth() {},
		},
		wasi_snapshot_preview1: {
			fd_close() {
				return 0
			},
			fd_seek() {
				return 0
			},
			fd_write() {
				return 0
			},
			proc_exit(code: number) {
				throw new Error(`WOFF2 WASM exited with code ${code}`)
			},
		},
	}
}

async function instantiateWoff2(
	response: Response,
	imports: WebAssembly.Imports,
): Promise<WebAssembly.Instance> {
	try {
		const result = await WebAssembly.instantiateStreaming(response.clone(), imports)

		return result.instance
	} catch (error) {
		if (!(error instanceof TypeError)) throw error
	}

	const result = await WebAssembly.instantiate(await response.arrayBuffer(), imports)
	return result.instance
}

function getWoff2Exports(instance: WebAssembly.Instance): Woff2Exports {
	const memory = instance.exports.memory
	const malloc = instance.exports.malloc
	const free = instance.exports.free

	const compress = instance.exports.typeline_woff2_compress
	const decompress = instance.exports.typeline_woff2_decompress

	const initialize: unknown = Object.getOwnPropertyDescriptor(
		instance.exports,
		'_initialize',
	)?.value

	if (
		!(memory instanceof WebAssembly.Memory) ||
		typeof malloc !== 'function' ||
		typeof free !== 'function' ||
		typeof compress !== 'function' ||
		typeof decompress !== 'function' ||
		typeof initialize !== 'function'
	) {
		throw new Error('Invalid WOFF2 WASM module')
	}

	return {
		free(pointer) {
			Reflect.apply(free, undefined, [pointer])
		},
		initialize() {
			Reflect.apply(initialize, undefined, [])
		},
		malloc(size) {
			return callWasmFunction(malloc, [size])
		},
		memory,
		typeline_woff2_compress(input, inputSize, outputSize) {
			return callWasmFunction(compress, [input, inputSize, outputSize])
		},
		typeline_woff2_decompress(input, inputSize, outputSize) {
			return callWasmFunction(decompress, [input, inputSize, outputSize])
		},
	}
}

function convertWoff2(
	exports: Woff2Exports,
	input: Uint8Array,
	convert: (input: number, inputSize: number, outputSize: number) => number,
): Uint8Array | null {
	const inputPointer = exports.malloc(input.byteLength)
	const outputSizePointer = exports.malloc(4)
	let outputPointer = 0

	if (inputPointer === 0 || outputSizePointer === 0) {
		if (inputPointer !== 0) exports.free(inputPointer)
		if (outputSizePointer !== 0) exports.free(outputSizePointer)
		throw new FontCapacityError()
	}

	try {
		new Uint8Array(exports.memory.buffer, inputPointer, input.byteLength).set(input)
		outputPointer = convert(inputPointer, input.byteLength, outputSizePointer)
		const outputSize = new DataView(exports.memory.buffer).getUint32(outputSizePointer, true)
		if (outputPointer === 0 || outputSize === 0) return null

		return new Uint8Array(exports.memory.buffer, outputPointer, outputSize).slice()
	} finally {
		if (outputPointer !== 0) exports.free(outputPointer)
		exports.free(outputSizePointer)
		exports.free(inputPointer)
	}
}

async function loadWoff2(wasmUrl: string): Promise<Woff2Module> {
	const response = await fetch(wasmUrl)
	if (!response.ok) throw new Error(`Failed to fetch WASM from ${wasmUrl}`)

	const instance = await instantiateWoff2(response, createWoff2Imports())
	const exports = getWoff2Exports(instance)
	exports.initialize()

	return {
		compress(input) {
			return convertWoff2(exports, input, exports.typeline_woff2_compress)
		},
		decompress(input) {
			return convertWoff2(exports, input, exports.typeline_woff2_decompress)
		},
	}
}

let woff2Cache: Woff2Module | null = null
let woff2Promise: Promise<Woff2Module> | null = null

export function getWoff2(wasmUrl: string): Promise<Woff2Module> {
	if (woff2Cache) return Promise.resolve(woff2Cache)

	return (woff2Promise ??= loadWoff2(wasmUrl)
		.then((module) => (woff2Cache = module))
		.catch((error) => {
			woff2Promise = null
			throw error
		}))
}
