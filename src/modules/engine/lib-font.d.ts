declare module 'lib-font' {
	export class Font {
		constructor(name: string)
		opentype: OpenTypeFont
		fromDataBuffer(buffer: ArrayBuffer, filename: string): Promise<void>
	}

	export interface OpenTypeFont {
		signature: string
		tables: FontTables
	}

	export interface FontTables {
		'OS/2'?: Os2Table
		GSUB?: LayoutTable
		GPOS?: LayoutTable
		cmap?: CmapTable
		fvar?: FvarTable
		name?: NameTable
		post?: PostTable
	}

	export interface Os2Table {
		fsSelection?: number
		usWeightClass?: number
		usWidthClass?: number
	}

	export interface PostTable {
		italicAngle?: number
	}

	export interface NameTable {
		nameRecords?: NameRecord[]
	}

	export interface NameRecord {
		encodingID: number
		nameID: number
		platformID: number
		string?: string
	}

	export interface CmapTable {
		encodingRecords?: CmapEncodingRecord[]
		getGlyphId?(codePoint: number): number | undefined
		getSupportedCharCodes?(platformID: number, encodingID: number): CmapRange[] | undefined
		getSupportedEncodings?(): CmapEncoding[]
		reverse?(glyphId: number): { unicode?: string } | undefined
	}

	export interface CmapEncoding {
		encodingID: number
		platformID: number
	}

	export interface CmapEncodingRecord extends CmapEncoding {
		table?: CmapSubtable
	}

	export type CmapSubtable =
		| { format: 4; segments: CmapSegment[] }
		| { format: 12; groups?: CmapGroup[] }
		| { format: number; segments?: CmapSegment[]; groups?: CmapGroup[] }

	export interface CmapSegment {
		endCode: number
		startCode: number
	}

	export interface CmapGroup {
		endCharCode: number
		startCharCode: number
	}

	export interface CmapRange {
		start?: number
		end?: number
		startCharCode?: number
		endCharCode?: number
		startCode?: number
		endCode?: number
	}

	export interface FvarTable {
		axes: FvarAxis[]
		instances?: FvarInstance[]
		getAxis(tag: string): FvarAxis
		getSupportedAxes(): string[]
	}

	export interface FvarAxis {
		axisNameID: number
		defaultValue: number
		maxValue: number
		minValue: number
		tag: string
	}

	export interface FvarInstance {
		coordinates: number[]
		subfamilyNameID: number
	}

	export interface LayoutTable extends LayoutFeatureLookupTable {
		featureList?: { featureRecords?: LayoutFeatureRecord[] }
		getFeature(indexOrTag: number | string): LayoutFeatureTable
		getLangSysTable?(scriptTable: LayoutScriptTable, language: string): LayoutLangSys
		getScriptTable?(script: string): LayoutScriptTable
		getSupportedLangSys?(scriptTable: LayoutScriptTable): string[]
		getSupportedScripts?(): string[]
	}

	export interface LayoutFeatureLookupTable {
		getLookup(index: number, tableName: 'GSUB' | 'GPOS'): LayoutLookup
	}

	export interface LayoutFeatureRecord {
		featureTag: string
	}

	export interface LayoutFeatureTable {
		featureTag?: string
		lookupListIndices?: number[]
		getFeatureParams?(): LayoutFeatureParameters | null
	}

	export interface LayoutFeatureParameters {
		UINameID?: number
		featUiLabelNameId?: number
	}

	export type LayoutScriptTable = object

	export interface LayoutLangSys {
		featureIndices: number[]
		requiredFeatureIndex: number
	}

	export interface LayoutLookup {
		subTableCount: number
		lookupType?: number
		start?: number
		subtableOffsets?: number[]
		parser?: { data?: DataView }
		getSubTable?(index: number): GsubSubtable
	}

	export interface CoverageTable {
		glyphArray?: number[]
		rangeRecords?: CoverageRange[]
	}

	export interface CoverageRange {
		startGlyphID: number
		endGlyphID: number
	}

	export interface GsubSubtable {
		format?: number
		type?: number
		start?: number
		parser?: { data?: DataView }
		getCoverageTable?(): CoverageTable | undefined
		getCoverageFromOffset?(offset: number): CoverageTable | undefined
		getSubstTable?(): GsubSubtable | undefined
		getLigatureSet?(index: number): LigatureSet
		getSubRuleSet?(index: number): SubRuleSet
		getSubClassSet?(index: number): SubClassSet
		getChainSubRuleSet?(index: number): ChainSubRuleSet
		getChainSubClassSet?(index: number): ChainSubClassSet
		getInputClassDef?(): ClassDefinition
		getBacktrackClassDef?(): ClassDefinition
		getLookaheadClassDef?(): ClassDefinition
		ligatureSetOffsets?: number[]
		subRuleSetCount?: number
		subRuleSetOffsets?: number[]
		subClassSetCount?: number
		subClassSetOffsets?: number[]
		coverageOffsets?: number[]
		chainSubRuleSetCount?: number
		chainSubRuleSetOffsets?: number[]
		chainSubClassSetCount?: number
		chainSubClassSetOffsets?: number[]
		inputCoverageOffsets?: number[]
		backtrackCoverageOffsets?: number[]
		lookaheadCoverageOffsets?: number[]
		classDefOffset?: number
	}

	export interface LigatureSet {
		ligatureCount: number
		getLigature(index: number): Ligature
	}

	export interface Ligature {
		componentCount: number
		componentGlyphIDs: number[]
	}

	export interface SubRuleSet {
		subRuleCount: number
		getSubRule(index: number): SubRule
	}

	export interface SubRule {
		inputSequence: number[]
	}

	export interface SubClassSet {
		subClassRuleCount: number
		getSubClass(index: number): SubClassRule
	}

	export interface SubClassRule {
		inputSequence: number[]
	}

	export interface ChainSubRuleSet {
		chainSubRuleCount: number
		getSubRule(index: number): ChainSubRule
	}

	export interface ChainSubRule {
		backtrackSequence: number[]
		inputGlyphCount: number
		inputSequence: number[]
		lookaheadSequence: number[]
	}

	export interface ChainSubClassSet {
		chainSubClassRuleCount: number
		getSubClass(index: number): ChainSubClassRule
	}

	export interface ChainSubClassRule {
		backtrackSequence: number[]
		inputSequence: number[]
		lookaheadSequence: number[]
	}

	export type ClassDefinition =
		| { classFormat: 1; startGlyphID: number; glyphCount: number; classValueArray: number[] }
		| { classFormat: 2; classRangeRecords: ClassRangeRecord[] }
		| { classFormat: 0 }

	export interface ClassRangeRecord {
		class: number
		endGlyphID: number
		startGlyphID: number
	}
}
