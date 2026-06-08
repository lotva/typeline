import { Font } from 'lib-font'

import { convert, FONT_FORMATS } from './converter'

interface FontInfo {
	codePoints: number[]
}

export async function getFontInfo(buffer: ArrayBuffer | Uint8Array): Promise<FontInfo> {
	const rawBuffer = await convert(buffer, FONT_FORMATS.SFNT)
	const font = new Font('temp')

	await new Promise((resolve, reject) => {
		font.onload = (event: Event) => resolve(event)
		font.onerror = (error: Error) => reject(error)

		try {
			font.fromDataBuffer(rawBuffer.buffer, 'font.ttf')
		} catch (error) {
			reject(error)
		}
	})

	return {
		codePoints: extractCodePoints(font.opentype.tables.cmap),
	}
}

function extractCodePoints(cmap: any): number[] {
	const PREFERRED = [
		[3, 1],
		[0, 3],
		[0, 1],
	]

	for (const [platformId, encodingId] of PREFERRED) {
		const record = cmap.encodingRecords.find(
			(r: any) => r.platformID === platformId && r.encodingID === encodingId,
		)
		if (!record) continue

		const table = record.table
		if (!table) continue

		const codePoints: number[] = []

		if (table.format === 4) {
			for (const seg of table.segments) {
				if (seg.startCode === 0xffff) continue

				for (let cp = seg.startCode; cp <= seg.endCode; cp++) {
					codePoints.push(cp)
				}
			}

			return codePoints
		}

		if (table.format === 12) {
			for (const group of table.groups ?? []) {
				for (let cp = group.startCharCode; cp <= group.endCharCode; cp++) {
					codePoints.push(cp)
				}
			}

			return codePoints
		}
	}

	return []
}
