import { deepStrictEqual, ok } from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import meta from '../public/script-meta.json' with { type: 'json' }
import { Corpus } from '../src/modules/corpus/corpus'

const PUBLIC_DIR = new URL('../public/', import.meta.url)

function codePoints(text: string): Set<number> {
	return new Set(Array.from(text, (character) => character.codePointAt(0)!))
}

async function readPublicAsset(name: string) {
	return new Uint8Array(await readFile(new URL(name, PUBLIC_DIR)))
}

async function loadCorpus() {
	const originalFetch = globalThis.fetch

	globalThis.fetch = async (input) => {
		const url =
			typeof input === 'string'
				? input
				: input instanceof URL
					? input.pathname
					: new URL(input.url).pathname
		const path = url.replace(/^\//, '')
		return new Response(await readPublicAsset(path))
	}

	try {
		return await Corpus.initialize()
	} finally {
		globalThis.fetch = originalFetch
	}
}

const corpus = await loadCorpus()

test('keeps a small auxiliary alphabet in the main language option', () => {
	const indonesian = meta.languages.id_Latn
	const data = corpus.analyze(codePoints(`${indonesian.base}${indonesian.auxiliary}`))
	const languages = data.scriptGroups.flatMap((group) => group.allLangs)
	const base = languages.find((lang) => lang.id === 'id_Latn')

	ok(base)
	deepStrictEqual(base.subsetCPs.has('Å'.codePointAt(0)!), true)
	deepStrictEqual(base.subsetCPs.has('å'.codePointAt(0)!), true)
	deepStrictEqual(
		languages.some((lang) => lang.id === 'id_Latn__aux'),
		false,
	)
})

test('hides a preset when the font has only an incidental character from it', () => {
	const latinWithOneVietnameseCharacter = codePoints(`${meta.languages.en_Latn.base}Ă`)
	const data = corpus.analyze(latinWithOneVietnameseCharacter)

	deepStrictEqual(
		data.presets.some((preset) => preset.id === 'Vietnamese'),
		false,
	)
})
