import type { LayoutFeatureTable, NameTable } from 'lib-font'

type DefaultState = 'fixed' | 'on' | 'off'

export interface LayoutFeature {
	tag: string
	script: string | null
	language: string | null
	lang: string | null
	name: string
	defaultState: DefaultState
	context: LayoutFeatureContext | null
	examples: string[]
}

interface LayoutFeatureContext {
	label: string
	writingMode?: 'vertical-rl'
}

type FeatureDefinition = readonly [name: string, defaultState: DefaultState]
const FEATURE_DEFINITIONS: Record<string, FeatureDefinition> = {
	aalt: ['Access All Alternates', 'off'],
	abvf: ['Above-base Forms', 'fixed'],
	abvm: ['Above-base Mark Positioning', 'fixed'],
	abvs: ['Above-base Substitutions', 'fixed'],
	afrc: ['Alternative Fractions', 'off'],
	akhn: ['Akhands', 'fixed'],
	blwf: ['Below-base Forms', 'fixed'],
	blwm: ['Below-base Mark Positioning', 'fixed'],
	blws: ['Below-base Substitutions', 'fixed'],
	c2pc: ['Petite Capitals From Capitals', 'off'],
	c2sc: ['Small Capitals From Capitals', 'off'],
	calt: ['Contextual Alternates', 'on'],
	case: ['Case-Sensitive Forms', 'off'],
	ccmp: ['Glyph Composition / Decomposition', 'fixed'],
	cfar: ['Conjunct Form After Ro', 'fixed'],
	cjct: ['Conjunct Forms', 'fixed'],
	clig: ['Contextual Ligatures', 'on'],
	cpct: ['Centered CJK Punctuation', 'off'],
	cpsp: ['Capital Spacing', 'off'],
	cswh: ['Contextual Swash', 'off'],
	curs: ['Cursive Positioning', 'fixed'],
	dist: ['Distances', 'fixed'],
	dlig: ['Discretionary Ligatures', 'off'],
	dnom: ['Denominators', 'off'],
	expt: ['Expert Forms', 'off'],
	falt: ['Final Glyph on Line Alternates', 'off'],
	fin2: ['Terminal Forms 2', 'fixed'],
	fin3: ['Terminal Forms 3', 'fixed'],
	fina: ['Terminal Forms', 'fixed'],
	frac: ['Fractions', 'off'],
	fwid: ['Full Widths', 'off'],
	half: ['Half Forms', 'fixed'],
	haln: ['Halant Forms', 'fixed'],
	halt: ['Alternate Half Widths', 'off'],
	hist: ['Historical Forms', 'off'],
	hkna: ['Horizontal Kana Alternates', 'off'],
	hlig: ['Historical Ligatures', 'off'],
	hngl: ['Hangul', 'fixed'],
	hojo: ['Hojo Kanji Forms', 'fixed'],
	hwid: ['Half Widths', 'off'],
	init: ['Initial Forms', 'fixed'],
	isol: ['Isolated Forms', 'fixed'],
	ital: ['Italics', 'off'],
	jalt: ['Justification Alternates', 'on'],
	jp04: ['JIS2004 Forms', 'fixed'],
	jp78: ['JIS78 Forms', 'fixed'],
	jp83: ['JIS83 Forms', 'fixed'],
	jp90: ['JIS90 Forms', 'fixed'],
	kern: ['Kerning', 'fixed'],
	lfbd: ['Left Bounds', 'off'],
	liga: ['Standard Ligatures', 'on'],
	ljmo: ['Leading Jamo Forms', 'fixed'],
	lnum: ['Lining Figures', 'off'],
	locl: ['Localized Forms', 'fixed'],
	ltra: ['Left-to-right alternates', 'fixed'],
	ltrm: ['Left-to-right mirrored forms', 'fixed'],
	mark: ['Mark Positioning', 'fixed'],
	med2: ['Medial Forms 2', 'fixed'],
	medi: ['Medial Forms', 'fixed'],
	mgrk: ['Mathematical Greek', 'off'],
	mkmk: ['Mark to Mark Positioning', 'fixed'],
	mset: ['Mark Positioning via Substitution', 'fixed'],
	nalt: ['Alternate Annotation Forms', 'off'],
	nlck: ['NLC Kanji Forms', 'fixed'],
	nukt: ['Nukta Forms', 'fixed'],
	numr: ['Numerators', 'off'],
	onum: ['Oldstyle Figures', 'off'],
	opbd: ['Optical Bounds', 'off'],
	ordn: ['Ordinals', 'off'],
	ornm: ['Ornaments', 'off'],
	palt: ['Proportional Alternate Widths', 'off'],
	pcap: ['Petite Capitals', 'off'],
	pkna: ['Proportional Kana', 'off'],
	pnum: ['Proportional Figures', 'off'],
	pref: ['Pre-Base Forms', 'fixed'],
	pres: ['Pre-base Substitutions', 'fixed'],
	pstf: ['Post-base Forms', 'fixed'],
	psts: ['Post-base Substitutions', 'fixed'],
	pwid: ['Proportional Widths', 'off'],
	qwid: ['Quarter Widths', 'off'],
	rand: ['Randomize', 'on'],
	rclt: ['Required Contextual Forms', 'fixed'],
	rkrf: ['Rakar Forms', 'fixed'],
	rlig: ['Required Ligatures', 'fixed'],
	rphf: ['Reph Forms', 'fixed'],
	rtbd: ['Right Bounds', 'off'],
	rtla: ['Right-to-left alternates', 'fixed'],
	rtlm: ['Right-to-left mirrored forms', 'fixed'],
	ruby: ['Ruby Notation Forms', 'off'],
	rvrn: ['Required Variation Alternates', 'fixed'],
	salt: ['Stylistic Alternates', 'off'],
	sinf: ['Scientific Inferiors', 'off'],
	size: ['Optical Size', 'off'],
	smcp: ['Small Capitals', 'off'],
	smpl: ['Simplified Forms', 'fixed'],
	stch: ['Stretching Glyph Decomposition', 'fixed'],
	subs: ['Subscript', 'off'],
	sups: ['Superscript', 'off'],
	swsh: ['Swash', 'off'],
	titl: ['Titling', 'off'],
	tjmo: ['Trailing Jamo Forms', 'fixed'],
	tnam: ['Traditional Name Forms', 'fixed'],
	tnum: ['Tabular Figures', 'off'],
	trad: ['Traditional Forms', 'fixed'],
	twid: ['Third Widths', 'off'],
	unic: ['Unicase', 'off'],
	valt: ['Alternate Vertical Metrics', 'fixed'],
	vatu: ['Vattu Variants', 'fixed'],
	vert: ['Vertical Writing', 'fixed'],
	vhal: ['Alternate Vertical Half Metrics', 'off'],
	vjmo: ['Vowel Jamo Forms', 'fixed'],
	vkna: ['Vertical Kana Alternates', 'off'],
	vkrn: ['Vertical Kerning', 'on'],
	vpal: ['Proportional Alternate Vertical Metrics', 'off'],
	vrt2: ['Vertical Alternates and Rotation', 'fixed'],
	zero: ['Slashed Zero', 'off'],
}

const FEATURE_CONTEXTS: Partial<Record<string, LayoutFeatureContext>> = {
	vkrn: { label: 'Vertical text', writingMode: 'vertical-rl' },
}

export function featureContext(tag: string) {
	return FEATURE_CONTEXTS[tag] ?? null
}

export function featureDefinition(
	tag: string,
	feature: LayoutFeatureTable | null | undefined,
	nameTable: NameTable | null | undefined,
): FeatureDefinition {
	const params = feature?.getFeatureParams?.()
	const featureNameId = params?.UINameID ?? params?.featUiLabelNameId
	const localizedName = featureNameId == null ? null : getName(nameTable, featureNameId)
	const numberedName = /^ss\d\d$/.test(tag)
		? `Stylistic Set ${tag.slice(2)}`
		: /^cv\d\d$/.test(tag)
			? `Character Variant ${tag.slice(2)}`
			: null

	return [
		localizedName ?? numberedName ?? FEATURE_DEFINITIONS[tag]?.[0] ?? `OpenType feature ${tag}`,
		FEATURE_DEFINITIONS[tag]?.[1] ?? 'off',
	]
}

function getName(nameTable: NameTable | null | undefined, nameId: number): string | null {
	const record = nameTable?.nameRecords?.find((item) => item.nameID === nameId)
	return record?.string ?? null
}
