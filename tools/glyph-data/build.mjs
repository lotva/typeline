/** Build the corpus metadata, binary Unicode index, and generated TypeScript types. */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildBin } from './glyph-index.mjs'
import { genTS } from './glyph-tables.mjs'
import { buildLanguages } from './languages.mjs'
import { buildPresets } from './presets.mjs'
import { clonePunctuation } from './punctuation.mjs'
import { buildUnicodeRecords, loadLanguages } from './source-data.mjs'

const DATA_VERSION = 7
const UNICODE_VERSION = '18.0.0'
const OUT_META = fileURLToPath(new URL('../../public/script-meta.json', import.meta.url))
const OUT_BIN = fileURLToPath(new URL('../../public/glyph-index.bin', import.meta.url))
const OUT_TS = fileURLToPath(
	new URL('../../src/modules/corpus/glyph-tables.gen.ts', import.meta.url),
)

function writeFile(path, contents) {
	mkdirSync(dirname(path), { recursive: true })
	writeFileSync(path, contents)
}

function reuseMetadata() {
	const previous = JSON.parse(readFileSync(OUT_META, 'utf8'))
	if (previous.version !== DATA_VERSION || previous.unicodeVersion !== UNICODE_VERSION) {
		throw new Error('Existing metadata is from another data version; run a full build')
	}
	const metaJSON = JSON.stringify({
		languages: previous.languages,
		presets: previous.presets,
		punctuation: previous.punctuation,
		unicodeVersion: previous.unicodeVersion,
		version: previous.version,
	})
	writeFile(OUT_META, metaJSON)
	console.log(
		`\n✅  script-meta.json   ${(Buffer.byteLength(metaJSON) / 1024).toFixed(1)} KB  (reused previous languages, presets, punctuation)`,
	)
}

function buildMetadata() {
	const punctuation = clonePunctuation()
	const languages = buildLanguages(loadLanguages(), punctuation)
	const records = buildUnicodeRecords()
	const recordsByCp = new Map(records.map((record) => [record[0], record]))
	const presets = buildPresets(records, recordsByCp)
	return {
		meta: {
			languages,
			presets,
			punctuation,
			unicodeVersion: UNICODE_VERSION,
			version: DATA_VERSION,
		},
		records,
	}
}

function writeMetadata(meta) {
	const metaJSON = JSON.stringify(meta)
	writeFile(OUT_META, metaJSON)
	console.log(
		`\n✅  script-meta.json   ${(Buffer.byteLength(metaJSON) / 1024).toFixed(1)} KB  (${Object.keys(meta.languages).length} langs, ${Object.keys(meta.presets).length} presets)`,
	)
}

function writeIndex(records) {
	const { bin, rangeCount, sL, cL, scL } = buildBin(records)
	writeFile(OUT_BIN, bin)
	writeFile(OUT_TS, genTS(sL, cL, scL))
	console.log(
		`✅  glyph-index.bin    ${(bin.byteLength / 1024).toFixed(1)} KB  (${rangeCount} ranges, ${records.length} codepoints)`,
	)
	console.log('✅  glyph-tables.gen.ts')
}

if (process.argv.includes('--from-json')) {
	reuseMetadata()
} else {
	const { meta, records } = buildMetadata()
	writeMetadata(meta)
	writeIndex(records)
}
