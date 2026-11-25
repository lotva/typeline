interface FeaturePolicy {
	curated?: string[]
	curatedFirst?: boolean
	fallback?: string[]
	postProcessMarkSequences?: boolean
}

const CODE_SAMPLES = ['<=', '>=', '==', '!=', '->', '=>']

export const SCRIPT_LETTER_PATTERNS: Record<string, RegExp> = {
	arab: /\p{Script=Arabic}/u,
	beng: /\p{Script=Bengali}/u,
	bng2: /\p{Script=Bengali}/u,
	bopo: /\p{Script=Bopomofo}/u,
	cyrl: /\p{Script=Cyrillic}/u,
	dev2: /\p{Script=Devanagari}/u,
	deva: /\p{Script=Devanagari}/u,
	gjr2: /\p{Script=Gujarati}/u,
	grek: /\p{Script=Greek}/u,
	gujr: /\p{Script=Gujarati}/u,
	gur2: /\p{Script=Gurmukhi}/u,
	guru: /\p{Script=Gurmukhi}/u,
	hang: /\p{Script=Hangul}/u,
	hani: /\p{Script=Han}/u,
	hebr: /\p{Script=Hebrew}/u,
	hira: /\p{Script=Hiragana}/u,
	kana: /\p{Script=Katakana}/u,
	khmr: /\p{Script=Khmer}/u,
	knd2: /\p{Script=Kannada}/u,
	knda: /\p{Script=Kannada}/u,
	latn: /\p{Script=Latin}/u,
	mlm2: /\p{Script=Malayalam}/u,
	mlym: /\p{Script=Malayalam}/u,
	ory2: /\p{Script=Oriya}/u,
	orya: /\p{Script=Oriya}/u,
	syrc: /\p{Script=Syriac}/u,
	taml: /\p{Script=Tamil}/u,
	tel2: /\p{Script=Telugu}/u,
	telu: /\p{Script=Telugu}/u,
	thaa: /\p{Script=Thaana}/u,
	thai: /\p{Script=Thai}/u,
}

const codeFallback: FeaturePolicy = { fallback: CODE_SAMPLES }
const curated = (...examples: string[]): FeaturePolicy => ({
	curated: examples,
	curatedFirst: true,
})
const numeric = (...examples: string[]): FeaturePolicy => curated(...examples, '12')

export const FEATURE_POLICIES: Record<string, FeaturePolicy> = {
	afrc: numeric('1/2 3/4', '1/4'),
	c2sc: curated('ABCDEFGHIJKLMNOPQRSTUVWXYZ'),
	case: curated('(H) [A-Z] ¡H!'),
	cv19: codeFallback,
	cv20: codeFallback,
	cv23: codeFallback,
	cv24: codeFallback,
	dnom: numeric('123 456', '1/2'),
	dpng: { curated: ['ae', 'oe', 'ij', 'AE', 'OE', 'IJ'] },
	frac: numeric('1/2 3/4', '1/4'),
	lnum: numeric('0123456789', '2026'),
	mkmk: { postProcessMarkSequences: true },
	numr: numeric('123 456', '1/2'),
	onum: numeric('0123456789', '2026'),
	ordn: numeric('1st 2nd 3rd', '1a 2o Nº'),
	pnum: numeric('1111 0000', '0123456789'),
	sinf: numeric('0123456789'),
	smcp: curated('abcdefghijklmnopqrstuvwxyz'),
	ss02: codeFallback,
	ss08: codeFallback,
	subs: numeric('H2O CO2'),
	sups: numeric('x2 n1', '1st 2nd'),
	tnum: numeric('1111 0000', '0123456789'),
	zero: numeric('0O 100', '0'),
}
