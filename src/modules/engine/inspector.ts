import { Font } from 'lib-font'
import { convert, FONT_FORMATS } from './converter'

export async function getFontInfo(buffer: ArrayBuffer | Uint8Array) {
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

	const tables = font.opentype.tables

	return {
		axes: tables.fvar ? tables.fvar.getSupportedAxes() : [],
		features: tables.GSUB ? tables.GSUB.featureList.featureRecords : [],
		isVariable: !!tables.fvar,
		metrics: {
			ascent: font.opentype.tables.hhea.ascender,
			descent: font.opentype.tables.hhea.descender,
			unitsPerEm: font.opentype.tables.head.unitsPerEm,
		},
	}
}
