import { effect } from '@preact/signals'
import { useEffect } from 'preact/hooks'

import type { SelectionSettings } from '../model/selection'

import { selectionStore } from '../model/workspace'

const STORAGE_KEY = 'typeline.selection-settings.v1'

function isStringArray(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isSelectionSettings(value: unknown): value is SelectionSettings {
	if (!value || typeof value !== 'object') return false

	const settings = value as Partial<SelectionSettings>

	return (
		typeof settings.manualExcludes === 'string' &&
		typeof settings.manualIncludes === 'string' &&
		isStringArray(settings.selectedLanguages) &&
		isStringArray(settings.selectedPresets) &&
		typeof settings.unicodeRange === 'string'
	)
}

function readSettings() {
	try {
		const value = sessionStorage.getItem(STORAGE_KEY)
		if (value === null) return null

		const settings: unknown = JSON.parse(value)
		return isSelectionSettings(settings) ? settings : null
	} catch (error) {
		console.error(`Failed to read sessionStorage key "${STORAGE_KEY}":`, error)
		return null
	}
}

function writeSettings(settings: SelectionSettings) {
	try {
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
	} catch (error) {
		console.error(`Failed to write sessionStorage key "${STORAGE_KEY}":`, error)
	}
}

export function useSelectionSessionStorage() {
	useEffect(() => {
		const settings = readSettings()
		if (settings) selectionStore.applySettings(settings)

		return effect(() => {
			const settings = selectionStore.settings.value
			if (settings) writeSettings(settings)
		})
	}, [])
}
