import { signal, type ReadonlySignal } from '@preact/signals'

import { trackEvent } from '@/common/lib/analytics'
import { readLocalStorage, writeLocalStorage } from '@/common/lib/localStorage'

import { parseUnicodeRange, serializeUnicodeRange } from '../lib/unicode-range'
import { selectionStore, workspaceStore } from './workspace'

const STORAGE_KEY = 'typeline.saved-presets'
const STORAGE_VERSION = 1

interface StoredPreset {
	id: string
	label: string
	range: string
}

interface StoredPresets {
	presets: StoredPreset[]
	version: typeof STORAGE_VERSION
}

export interface SavedPreset {
	codePoints: ReadonlySet<number>
	id: string
	label: string
}

export interface PresetAnnouncement {
	id: number
	message: string
}

export interface SavedPresetStore {
	announcement: ReadonlySignal<PresetAnnouncement | null>
	presets: ReadonlySignal<readonly SavedPreset[]>

	load(): void
	remove(id: string): void
	saveCurrentSelection(): void
	subscribe(): () => void
}

function isStoredPreset(value: unknown): value is StoredPreset {
	if (!value || typeof value !== 'object') return false

	const preset = value as Partial<StoredPreset>

	return (
		typeof preset.id === 'string' &&
		typeof preset.label === 'string' &&
		typeof preset.range === 'string'
	)
}

function isStoredPresets(value: unknown): value is StoredPresets {
	if (!value || typeof value !== 'object') return false

	const data = value as Partial<StoredPresets>

	return (
		data.version === STORAGE_VERSION &&
		Array.isArray(data.presets) &&
		data.presets.every(isStoredPreset)
	)
}

function persist(presets: readonly SavedPreset[]) {
	const data: StoredPresets = {
		presets: presets.map(({ codePoints, id, label }) => ({
			id,
			label,
			range: serializeUnicodeRange(codePoints),
		})),
		version: STORAGE_VERSION,
	}

	writeLocalStorage(STORAGE_KEY, data)
}

const presets = signal<SavedPreset[]>([])
const announcement = signal<PresetAnnouncement | null>(null)
let announcementId = 0
let isLoaded = false

function announce(message: string) {
	announcement.value = { id: ++announcementId, message }
}

function addPreset(label: string, codePoints: ReadonlySet<number>) {
	const next = [
		...presets.value,
		{
			codePoints: new Set(codePoints),
			id: crypto.randomUUID(),
			label,
		},
	]

	presets.value = next
	persist(next)
	announce(`${label} preset saved`)
	trackEvent('custom-preset-saved', { characters: codePoints.size })
}

function syncFromStorage() {
	const data = readLocalStorage(STORAGE_KEY)

	presets.value = isStoredPresets(data)
		? data.presets.map(({ id, label, range }) => ({
				codePoints: parseUnicodeRange(range),
				id,
				label,
			}))
		: []
}

export const savedPresetStore: SavedPresetStore = {
	announcement,
	presets,

	load() {
		if (isLoaded) return
		isLoaded = true
		syncFromStorage()
	},

	remove(id: string) {
		const removed = presets.value.find((preset) => preset.id === id)
		if (!removed) return

		const next = presets.value.filter((preset) => preset.id !== id)

		presets.value = next
		persist(next)
		announce(`${removed.label} preset deleted`)
		trackEvent('custom-preset-deleted', { characters: removed.codePoints.size })
	},

	saveCurrentSelection() {
		const activeCodePoints = selectionStore.activeCodePoints.value
		if (activeCodePoints.size === 0) return

		const abbreviations = workspaceStore.fontData.value?.presets
			.filter((preset) => selectionStore.activePresets.value.has(preset.id))
			.slice(0, 2)
			.map((preset) => Array.from(preset.label).slice(0, 3).join(''))

		const label = [`${activeCodePoints.size} chars`, abbreviations?.join(', ')]
			.filter(Boolean)
			.join(' · ')

		addPreset(label, activeCodePoints)
	},

	subscribe() {
		const onStorage = (event: StorageEvent) => {
			if (event.storageArea !== localStorage) return
			if (event.key !== STORAGE_KEY && event.key !== null) return

			syncFromStorage()
		}

		window.addEventListener('storage', onStorage)
		return () => window.removeEventListener('storage', onStorage)
	},
}
