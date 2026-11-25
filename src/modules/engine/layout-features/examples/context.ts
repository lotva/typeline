import { mappedCharacters, type GlyphCharacterMap } from './cmap-characters'

export function addContextExamples(
	backtrack: string[][],
	input: string[][],
	lookahead: string[][],
	examples: Set<string>,
) {
	const prefix = backtrack.map((values) => values[0] ?? '').join('')
	const middle = input.map((values) => values[0] ?? '').join('')
	const suffix = lookahead.map((values) => values[0] ?? '').join('')
	const example = `${prefix}${middle}${suffix}`
	if (example && ![...backtrack, ...input, ...lookahead].some((values) => values.length === 0)) {
		examples.add(example)
	}
}

export function addGlyphContext(
	glyphIds: number[],
	cache: GlyphCharacterMap,
	examples: Set<string>,
) {
	const characters = mappedCharacters(glyphIds, cache)
	if (characters.length !== glyphIds.length) return

	addContextExamples(
		[],
		characters.map((character) => [character]),
		[],
		examples,
	)
}
