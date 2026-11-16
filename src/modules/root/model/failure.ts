import {
	getUnsupportedFontReason,
	isFontCapacityError,
	type UnsupportedFontReason,
} from '@/modules/engine'

export type FailureCode =
	| 'example-loading'
	| 'font-processing'
	| 'font-processing-limit'
	| 'font-replacement'
	| 'subsetting'
	| 'system-font'
	| 'unsupported-font-collection'
	| 'unsupported-font-cmap'
	| 'unsupported-font-legacy'
	| 'unsupported-font-tables'

export type FailureContext = Record<string, boolean | number | string>

export type FailureReporter = (code: FailureCode, cause: unknown, context?: FailureContext) => void

const UNSUPPORTED_FONT_CODES = {
	'empty-cmap': 'unsupported-font-cmap',
	'font-collection': 'unsupported-font-collection',
	'mac-truetype': 'unsupported-font-legacy',
	'missing-os2': 'unsupported-font-tables',
} as const satisfies Record<UnsupportedFontReason, FailureCode>

export const FAILURE_DEFINITIONS = {
	'example-loading': {
		message: 'The example font couldn’t be loaded. Try again.',
		severity: 'error',
	},
	'font-processing': {
		message:
			'This font couldn’t be opened. It may be damaged or use an unsupported format. Try another TTF, OTF, or WOFF2 file.',
		severity: 'error',
	},
	'font-processing-limit': {
		message:
			'This font is too large or complex for the browser to process. Try a smaller font or select fewer glyphs.',
		severity: 'error',
	},
	'font-replacement': {
		message:
			'The new font couldn’t be opened. Your current font is unchanged—try another TTF, OTF, or WOFF2 file.',
		severity: 'error',
	},
	subsetting: {
		message:
			'The subset couldn’t be generated. Your font is unchanged—adjust the selection and try again.',
		severity: 'error',
	},
	'system-font': {
		message: 'This system font couldn’t be read. Choose another font or upload a font file.',
		severity: 'error',
	},
	'unsupported-font-cmap': {
		message:
			'This font has no readable Unicode character map. Choose another TTF, OTF, or WOFF2 file.',
		severity: 'warn',
	},
	'unsupported-font-collection': {
		message: 'Font collections aren’t supported. Choose an individual TTF, OTF, or WOFF2 file.',
		severity: 'warn',
	},
	'unsupported-font-legacy': {
		message:
			'This font uses a legacy format that isn’t supported for web subsetting. Choose another TTF, OTF, or WOFF2 file.',
		severity: 'warn',
	},
	'unsupported-font-tables': {
		message:
			'This font is missing data required by web browsers. Choose another TTF, OTF, or WOFF2 file.',
		severity: 'warn',
	},
} as const satisfies Record<FailureCode, { message: string; severity: 'warn' | 'error' }>

export function failureCodeFromError(error: unknown, fallback: FailureCode): FailureCode {
	if (isFontCapacityError(error)) return 'font-processing-limit'

	const reason = getUnsupportedFontReason(error)
	if (reason) return UNSUPPORTED_FONT_CODES[reason]

	return fallback
}

export function isWorkerTermination(error: unknown): boolean {
	return error instanceof Error && error.message.includes('terminated')
}
