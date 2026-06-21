export interface DisplayGlyph {
	codePoint: number
	char: string
	unicode: string
	script: string | null
	category: string | null
	subCategory: string | null
}

export interface GlyphGroup {
	label: string
	glyphs: DisplayGlyph[]
}

export interface PresetNode {
	id: string
	label: string
	description: string | null
	group: string
	codePoints: Set<number>
	isFunctional: boolean
}

export interface LangNode {
	id: string
	label: string
	topPreset: string
	isTop: boolean
	supported: boolean
	subsetCPs: Set<number>
	population: number
}

export interface ScriptGroup {
	presetId: string
	topLangs: LangNode[]
	allLangs: LangNode[]
	totalSupported: number
	showAll: boolean
}

export interface FontData {
	glyphGroups: GlyphGroup[]
	presets: PresetNode[]
	scriptGroups: ScriptGroup[]
}
