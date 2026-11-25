import type { CmapTable } from 'lib-font'

import type { GlyphCharacterMap } from './cmap-characters'

export interface FeatureExampleSet {
	examples: string[]
	script: string
	language: string
	lang: string | null
}

export interface PreviewContext {
	cmap: CmapTable | null | undefined
	glyphCharacters: GlyphCharacterMap
	lookupCache: Map<string, string[]>
}
