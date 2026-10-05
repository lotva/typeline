const SAMPLES = [
	'Sphinx of black quartz, judge my vow',
	'Съешь ещё этих мягких французских булок',
	'Portez ce vieux whisky au juge blond qui fume',
]

export function sampleText(codePoints: number[]) {
	const available = new Set(codePoints)
	const complete = SAMPLES.find((sample) =>
		Array.from(sample).every((char) => char === ' ' || available.has(char.codePointAt(0)!)),
	)

	if (complete) return complete

	const letters: string[] = []

	for (const codePoint of codePoints) {
		const char = String.fromCodePoint(codePoint)

		if (/\p{L}/u.test(char)) letters.push(char)
		if (letters.length === 36) break
	}

	return letters.length > 0
		? letters.join('')
		: codePoints
				.slice(0, 36)
				.map((cp) => String.fromCodePoint(cp))
				.join('')
}
