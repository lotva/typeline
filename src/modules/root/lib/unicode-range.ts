const toHex = (codePoint: number) => codePoint.toString(16).toUpperCase()

function cleanUnicodeRangeInput(s: string): string {
	return s
		.replace(/^=?"?|"?$/g, '')
		.replace(/[\n\r\t]+/g, ' ')
		.trim()
}

export function isValidUnicodeRange(s: string): boolean {
	return cleanUnicodeRangeInput(s)
		.split(',')
		.every((part) => {
			const token = part.trim()
			if (!token || !/^U\+/i.test(token)) return true

			const match = /^U\+([0-9A-F]+)(?:-([0-9A-F]+))?$/i.exec(token)
			if (!match) return false
			if (!match[2]) return true

			return parseInt(match[2], 16) >= parseInt(match[1], 16)
		})
}

export function parseUnicodeRange(s: string): Set<number> {
	const result = new Set<number>()
	const clean = cleanUnicodeRangeInput(s)

	if (!clean) return result

	for (const part of clean.split(',')) {
		const trimmed = part.trim()
		if (!trimmed) continue

		const token = trimmed.toUpperCase()

		if (token.startsWith('U+')) {
			const value = token.slice(2)

			if (value.includes('-')) {
				const [a, b] = value.split('-')

				const from = parseInt(a, 16)
				const to = parseInt(b, 16)

				if (isNaN(from) || isNaN(to) || to < from) continue
				for (let cp = from; cp <= to; cp++) result.add(cp)
			} else {
				const cp = parseInt(value, 16)
				if (!isNaN(cp)) result.add(cp)
			}
		} else {
			for (const ch of trimmed) {
				const cp = ch.codePointAt(0)
				if (cp !== undefined) result.add(cp)
			}
		}
	}

	return result
}

export function serializeUnicodeRange(codePoints: ReadonlySet<number>) {
	if (codePoints.size === 0) return ''

	const sorted = [...codePoints].toSorted((a, b) => a - b)
	const ranges: string[] = []

	let start = sorted[0]
	let end = sorted[0]

	for (let i = 1; i < sorted.length; i++) {
		if (sorted[i] === end + 1) {
			end = sorted[i]
		} else {
			ranges.push(end > start ? `U+${toHex(start)}-${toHex(end)}` : `U+${toHex(start)}`)

			start = sorted[i]
			end = sorted[i]
		}
	}

	ranges.push(end > start ? `U+${toHex(start)}-${toHex(end)}` : `U+${toHex(start)}`)
	return ranges.join(', ')
}
