export interface ScriptTreeNode {
	scriptKey: string
	label: string
	glyphCount: number
	languages: LangNode[]
}

export interface LangNode {
	key: string
	label: string
	supported: boolean
	coverage: number
	codePoints: number[]
}

export interface GlyphGroup {
	label: string
	glyphs: DisplayGlyph[]
}

export interface DisplayGlyph {
	codePoint: number
	char: string
	unicode: string
	script: string | null
	category: string | null
	subCategory: string | null
}

export interface FontData {
	scriptTree: ScriptTreeNode[]
	glyphGroups: GlyphGroup[]
}
