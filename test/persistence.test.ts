import { signal } from '@preact/signals'
import { deepStrictEqual } from 'node:assert/strict'
import { test, type TestContext } from 'node:test'

import type { FontData } from '../src/modules/corpus/types'
import type { FontMeta } from '../src/modules/engine'

import { syncSettingsStorage } from '../src/modules/root/lib/persistence'
import { LayoutFeaturesModel } from '../src/modules/root/modules/layout-features'
import { CharactersModel } from '../src/modules/root/modules/subsetter'
import { VariationModel } from '../src/modules/root/modules/variable-axes'

const weight = { default: 400, max: 900, min: 100, name: 'Weight', tag: 'wght' }
const instances = [
	{ coordinates: { wght: 400 }, name: 'Regular' },
	{ coordinates: { wght: 700 }, name: 'Bold' },
]

function memoryStorage() {
	const values = new Map<string, string>()

	return {
		storage: {
			getItem: (key: string) => values.get(key) ?? null,
			setItem: (key: string, value: string) => values.set(key, value),
		},
		values,
	}
}

function editorModel() {
	const selection = new CharactersModel(signal<FontData | null>(null))
	const layoutFeatures = new LayoutFeaturesModel(signal<FontMeta | null>(null))
	const variation = new VariationModel()

	return {
		[Symbol.dispose]() {
			selection[Symbol.dispose]()
			layoutFeatures[Symbol.dispose]()
			variation[Symbol.dispose]()
		},
		layoutFeatures,
		selection,
		variation,
	}
}

function syncUntilEnd(
	t: TestContext,
	editor: Parameters<typeof syncSettingsStorage>[0],
	storage: Parameters<typeof syncSettingsStorage>[1],
) {
	let active = true
	const dispose = syncSettingsStorage(editor, storage)
	t.after(() => {
		if (active) dispose()
	})

	return () => {
		if (!active) return
		active = false
		dispose()
	}
}

test('editor settings restore into fresh models within a session', (t) => {
	const { storage, values } = memoryStorage()
	using editor = editorModel()
	syncUntilEnd(t, editor, storage)
	editor.selection.initialize()
	editor.layoutFeatures.applyDisabledTags(new Set(['liga']))
	editor.variation.initialize([weight])
	editor.variation.setPinned('wght', true)

	using restored = editorModel()
	syncUntilEnd(t, restored, storage)
	restored.variation.initialize([weight])
	deepStrictEqual(restored.layoutFeatures.disabledTags.value, new Set(['liga']))
	deepStrictEqual(restored.variation.subsetAxes.value, { wght: 400 })
	deepStrictEqual(JSON.parse(values.get('typeline.layout-features-settings.v1')!), ['liga'])
})

test('unpinning after a reload restores the previous axis range', (t) => {
	const { storage } = memoryStorage()
	using editor = editorModel()
	syncUntilEnd(t, editor, storage)
	editor.variation.initialize([weight])
	editor.variation.setRange('wght', [200, 800])
	editor.variation.setPinned('wght', true)

	using restored = editorModel()
	syncUntilEnd(t, restored, storage)
	restored.variation.initialize([weight])
	restored.variation.setPinned('wght', false)
	deepStrictEqual(restored.variation.subsetAxes.value, {
		wght: { default: 400, max: 800, min: 200 },
	})
})

test('restores named axis instances from session storage', (t) => {
	const { storage } = memoryStorage()
	using editor = editorModel()
	syncUntilEnd(t, editor, storage)
	editor.variation.initialize([weight], instances)
	editor.variation.toggleInstance(1)

	using restored = editorModel()
	syncUntilEnd(t, restored, storage)
	restored.variation.initialize([weight], instances)
	deepStrictEqual(restored.variation.activeInstance.value, 1)
	restored.variation.toggleInstance(1)
	deepStrictEqual(restored.variation.subsetAxes.value, {})
})

test('editing another axis preserves preferences clamped by the current font', () => {
	using variation = new VariationModel()
	const width = { ...weight, tag: 'wdth' }
	variation.initialize([weight, width])
	variation.setRange('wght', [200, 800])
	variation.initialize([{ ...weight, max: 700, min: 300 }, width])
	variation.setRange('wdth', [400, 600])
	variation.initialize([weight, width])
	deepStrictEqual(variation.subsetAxes.value.wght, { default: 400, max: 800, min: 200 })
})

test('ignores malformed JSON and invalid settings without blocking edits', (t) => {
	t.mock.method(console, 'error', () => {})
	const invalid = [
		{ axes: '{', features: '{' },
		{ axes: '[]', features: '{}' },
		{ axes: '{"wght":{"min":900,"max":100,"pinned":false}}', features: '[42]' },
		{ axes: '{"wght":{"min":"100","max":900,"pinned":true}}', features: 'null' },
		{ axes: '{"wght":{"min":400,"max":400,"pinned":true,"restore":[900,100]}}', features: '[]' },
	]

	for (const value of invalid) {
		using editor = editorModel()
		syncUntilEnd(t, editor, {
			getItem: (key) =>
				key === 'typeline.layout-features-settings.v1' ? value.features : value.axes,
			setItem() {},
		})

		editor.variation.initialize([weight])
		deepStrictEqual(editor.layoutFeatures.disabledTags.value, new Set())
		deepStrictEqual(editor.variation.subsetAxes.value, {})

		editor.variation.setRange('wght', [200, 800])
		deepStrictEqual(editor.variation.subsetAxes.value, {
			wght: { default: 400, max: 800, min: 200 },
		})
	}
})

test('storage read and write failures do not prevent editing settings', (t) => {
	t.mock.method(console, 'error', () => {})

	for (const operation of ['read', 'write']) {
		using editor = editorModel()
		syncUntilEnd(t, editor, {
			getItem() {
				if (operation === 'read') throw new Error('Storage access denied')
				return null
			},
			setItem() {
				if (operation === 'write') throw new Error('Storage quota exceeded')
			},
		})

		editor.variation.initialize([weight])
		deepStrictEqual(editor.layoutFeatures.disabledTags.value, new Set())
		deepStrictEqual(editor.variation.subsetAxes.value, {})

		editor.layoutFeatures.applyDisabledTags(new Set(['liga']))
		editor.variation.setPinned('wght', true)
		deepStrictEqual(editor.layoutFeatures.disabledTags.value, new Set(['liga']))
		deepStrictEqual(editor.variation.subsetAxes.value, { wght: 400 })
	}
})

test('stopping session synchronization prevents further storage writes', (t) => {
	const { storage, values } = memoryStorage()
	using editor = editorModel()
	const stop = syncUntilEnd(t, editor, storage)
	editor.variation.initialize([weight])
	editor.layoutFeatures.applyDisabledTags(new Set(['liga']))
	editor.variation.setRange('wght', [200, 800])

	deepStrictEqual(JSON.parse(values.get('typeline.layout-features-settings.v1')!), ['liga'])
	deepStrictEqual(JSON.parse(values.get('typeline.variable-axes-settings.v1')!), {
		wght: { max: 800, min: 200, pinned: false },
	})

	stop()

	const saved = new Map(values)
	editor.layoutFeatures.applyDisabledTags(new Set())
	editor.variation.setPinned('wght', true)

	deepStrictEqual(values, saved)
	deepStrictEqual(editor.layoutFeatures.disabledTags.value, new Set())
	deepStrictEqual(editor.variation.subsetAxes.value, { wght: 400 })
})
