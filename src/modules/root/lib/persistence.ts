import type { WorkspaceStore } from '../model/workspace'

import { disabledTagsCodec } from '../modules/layout-features'
import { charactersCodec } from '../modules/subsetter'
import { variationCodec } from '../modules/variable-axes'
import { syncStorage, type StoragePort } from './persist'

type Editor = Pick<WorkspaceStore, 'selection' | 'layoutFeatures' | 'variation'>

export function syncSettingsStorage(editor: Editor, storage: StoragePort) {
	const stops = [
		syncStorage(
			storage,
			'typeline.selection-settings.v1',
			editor.selection.settings,
			editor.selection.applySettings,
			charactersCodec,
		),
		syncStorage(
			storage,
			'typeline.layout-features-settings.v1',
			editor.layoutFeatures.disabledTags,
			editor.layoutFeatures.applyDisabledTags,
			disabledTagsCodec,
		),
		syncStorage(
			storage,
			'typeline.variable-axes-settings.v1',
			editor.variation.settings,
			editor.variation.applySettings,
			variationCodec,
		),
	]

	return () => {
		for (const stop of stops) stop()
	}
}
