const FONT_CAPACITY_ERROR_NAME = 'FontCapacityError'
const FONT_CAPACITY_ERROR_MESSAGE = 'Font exceeds available browser processing capacity'

export class FontCapacityError extends Error {
	constructor() {
		super(FONT_CAPACITY_ERROR_MESSAGE)
		this.name = FONT_CAPACITY_ERROR_NAME
	}
}

export function isFontCapacityError(error: unknown): boolean {
	if (!(error instanceof Error)) return false

	if (error.name === FONT_CAPACITY_ERROR_NAME && error.message === FONT_CAPACITY_ERROR_MESSAGE) {
		return true
	}

	return (
		error instanceof WebAssembly.RuntimeError &&
		/memory access out of bounds|out of memory/i.test(error.message)
	)
}
