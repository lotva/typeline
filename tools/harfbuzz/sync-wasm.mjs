/** Sync the HarfBuzz subsetter WASM into the app's public assets. */

import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const targetPath = fileURLToPath(new URL('../../public/hb-subset.wasm', import.meta.url))

let packageEntry
try {
	packageEntry = require.resolve('harfbuzzjs')
} catch (error) {
	if (error.code !== 'MODULE_NOT_FOUND' || !existsSync(targetPath)) throw error
	console.warn('harfbuzzjs is not installed; keeping the existing public/hb-subset.wasm')
}

if (packageEntry) {
	const packageDirectory = dirname(packageEntry)
	const sourcePath = [
		resolve(packageDirectory, 'harfbuzz-subset.wasm'),
		resolve(packageDirectory, 'hb-subset.wasm'),
	].find(existsSync)

	if (!sourcePath) {
		throw new Error(`Could not find the subsetter WASM next to ${packageEntry}`)
	}

	const source = readFileSync(sourcePath)
	const wasmModule = await WebAssembly.compile(source)
	const exports = new Set(WebAssembly.Module.exports(wasmModule).map(({ name }) => name))
	const requiredExports = [
		'memory',
		'malloc',
		'free',
		'hb_blob_create',
		'hb_blob_destroy',
		'hb_blob_get_data',
		'hb_blob_get_length',
		'hb_face_create',
		'hb_face_destroy',
		'hb_face_reference_blob',
		'hb_set_add',
		'hb_set_clear',
		'hb_set_del',
		'hb_set_invert',
		'hb_subset_input_create_or_fail',
		'hb_subset_input_destroy',
		'hb_subset_input_get_flags',
		'hb_subset_input_pin_axis_location',
		'hb_subset_input_set',
		'hb_subset_input_set_axis_range',
		'hb_subset_input_set_flags',
		'hb_subset_input_unicode_set',
		'hb_subset_or_fail',
	]
	const missingExports = requiredExports.filter((name) => !exports.has(name))
	const imports = WebAssembly.Module.imports(wasmModule)

	if (imports.length > 0 || missingExports.length > 0) {
		throw new Error(
			[
				'harfbuzzjs subsetter WASM is incompatible with the app.',
				imports.length > 0 &&
					`Unexpected imports: ${imports.map(({ module, name }) => `${module}.${name}`).join(', ')}`,
				missingExports.length > 0 && `Missing exports: ${missingExports.join(', ')}`,
			]
				.filter(Boolean)
				.join('\n'),
		)
	}

	const current = existsSync(targetPath) ? readFileSync(targetPath) : null
	if (current?.equals(source)) {
		console.log('public/hb-subset.wasm is up to date')
	} else {
		copyFileSync(sourcePath, targetPath)
		console.log('Synced public/hb-subset.wasm from harfbuzzjs')
	}
}
