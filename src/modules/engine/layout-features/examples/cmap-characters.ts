import type { CmapTable } from 'lib-font'

const UNSUITABLE_CHARACTER = /[\p{C}\p{Z}]/u
const DASH_CHARACTER = /\p{Pd}/u
const MINUS_SIGN = '\u2212'
const glyphIdCache = new WeakMap<GlyphCharacterMap, number[]>()

export type GlyphCharacterMap = Map<number, string[]>

export function glyphCharactersFromCodePoints(
	cmap: CmapTable | null | undefined,
	codePoints: number[],
): GlyphCharacterMap {
	const charactersByGlyph = new Map<number, string[]>()
	if (!cmap?.getGlyphId) return charactersByGlyph

	for (const codePoint of codePoints) {
		const character = String.fromCodePoint(codePoint)
		if (UNSUITABLE_CHARACTER.test(character)) continue

		const glyphId = cmap.getGlyphId(codePoint)
		if (!glyphId) continue

		const characters = charactersByGlyph.get(glyphId) ?? []
		characters.push(character)
		charactersByGlyph.set(glyphId, characters)
	}

	for (const [glyphId, characters] of charactersByGlyph) {
		const sorted = characters.toSorted(compareCharacters)
		let includedDash = false
		charactersByGlyph.set(
			glyphId,
			sorted.filter((character) => {
				if (!isDashCharacter(character)) return true
				if (includedDash) return false
				includedDash = true
				return true
			}),
		)
	}

	return charactersByGlyph
}

function compareCharacters(left: string, right: string) {
	const priority = (character: string) => {
		if (/\p{L}/u.test(character)) return 0
		if (/\p{N}/u.test(character)) return 1
		if (/\p{M}/u.test(character)) return 2
		if (character === '-') return 3
		if (isDashCharacter(character)) return 4
		if (/\p{P}/u.test(character)) return 5
		if (/\p{S}/u.test(character)) return 6
		return 7
	}

	return (
		priority(left) - priority(right) || (left.codePointAt(0) ?? 0) - (right.codePointAt(0) ?? 0)
	)
}

function isDashCharacter(character: string) {
	return DASH_CHARACTER.test(character) || character === MINUS_SIGN
}

export function unicodeForGlyph(glyphId: number, cache: GlyphCharacterMap) {
	return cache.get(glyphId)?.[0] ?? null
}

export function mappedCharacters(glyphIds: number[], cache: GlyphCharacterMap) {
	return glyphIds.flatMap((glyphId) => {
		const character = unicodeForGlyph(glyphId, cache)
		return character ? [character] : []
	})
}

export function glyphIdsFromCharacters(cache: GlyphCharacterMap) {
	const cached = glyphIdCache.get(cache)
	if (cached) return cached

	const glyphIds = [...cache.keys()]
	glyphIdCache.set(cache, glyphIds)
	return glyphIds
}
