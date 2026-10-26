import { effect } from '@preact/signals'
import { useEffect } from 'preact/hooks'

import type { CharactersSettings, CharactersStore } from '../modules/subsetter'

import { selectionStore } from '../model/workspace'

const STORAGE_KEY = 'typeline.selection-settings.v1'

function isStringArray(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isSelectionSettings(value: unknown): value is CharactersSettings {
	if (!value || typeof value !== 'object') return false

	const settings = value as Partial<CharactersSettings>

	return (
		typeof settings.excludeUnicodeRange === 'string' &&
		typeof settings.includeUnicodeRange === 'string' &&
		typeof settings.manualExcludes === 'string' &&
		typeof settings.manualIncludes === 'string' &&
		isStringArray(settings.selectedLanguages) &&
		isStringArray(settings.selectedPresets)
	)
}

type SelectionStorage = Pick<Storage, 'getItem' | 'setItem'>

function readSettings(storage: SelectionStorage) {
	try {
		const value = storage.getItem(STORAGE_KEY)
		if (value === null) return null

		const settings: unknown = JSON.parse(value)
		return isSelectionSettings(settings) ? settings : null
	} catch (error) {
		console.error(`Failed to read sessionStorage key "${STORAGE_KEY}":`, error)
		return null
	}
}

function writeSettings(storage: SelectionStorage, settings: CharactersSettings) {
	try {
		storage.setItem(STORAGE_KEY, JSON.stringify(settings))
	} catch (error) {
		console.error(`Failed to write sessionStorage key "${STORAGE_KEY}":`, error)
	}
}

export function syncSelectionSessionStorage(selection: CharactersStore, storage: SelectionStorage) {
	const settings = readSettings(storage)
	if (settings) selection.applySettings(settings)

	return effect(() => {
		const settings = selection.settings.value
		if (settings) writeSettings(storage, settings)
	})
}

export function useSelectionSessionStorage() {
	useEffect(() => syncSelectionSessionStorage(selectionStore, sessionStorage), [])
}
