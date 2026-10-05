import { Font } from 'lib-font'

import { toSfnt, unsupportedFontError } from './converter'

interface VariableAxis {
	tag: string
	name: string | null
	min: number
	default: number
	max: number
}

export interface NamedInstance {
	name: string
	coordinates: Record<string, number>
}

interface LayoutFeature {
	tag: string
	script: string | null
}

export interface FontMeta {
	codePoints: number[]
	familyName: string | null
	subfamilyName: string | null
	fullName: string | null
	format: string
	fileSize: number
	isVariable: boolean
	style: 'italic' | 'normal' | 'oblique'
	variableAxes: VariableAxis[]
	namedInstances: NamedInstance[]
	weight: number | null
	width: number | null
	layoutFeatures: LayoutFeature[]
}

function toStandaloneArrayBuffer(data: Uint8Array): ArrayBuffer {
	const copy = new Uint8Array(data.byteLength)
	copy.set(data)
	return copy.buffer
}

async function loadFontFromBuffer(
	font: InstanceType<typeof Font>,
	buffer: ArrayBuffer,
	filename: string,
): Promise<void> {
	await new Promise<void>((resolve, reject) => {
		font.onload = () => resolve()
		font.onerror = (error: Error) => reject(error)
		void font
			.fromDataBuffer(buffer, filename)
			.then(() => resolve())
			.catch(reject)
	})
}

export async function getFontMeta(buffer: ArrayBuffer | Uint8Array): Promise<FontMeta> {
	const originalByteLength = buffer instanceof ArrayBuffer ? buffer.byteLength : buffer.byteLength
	const rawBuffer = await toSfnt(buffer)
	const sfntBuffer = toStandaloneArrayBuffer(rawBuffer)

	const font = new Font('temp')
	await loadFontFromBuffer(font, sfntBuffer, 'font.ttf')

	const tables = font.opentype.tables

	if (!tables['OS/2']) {
		throw unsupportedFontError('missing-os2')
	}

	const codePoints = extractCodePoints(tables.cmap)

	if (codePoints.length === 0) {
		throw unsupportedFontError('empty-cmap')
	}

	return {
		codePoints,
		familyName: extractName(tables.name, 1),
		fileSize: originalByteLength,
		format: extractFormat(font, buffer),
		fullName: extractName(tables.name, 4),
		isVariable: tables.fvar != null,
		layoutFeatures: extractLayoutFeatures(tables.GSUB, tables.GPOS),
		namedInstances: extractNamedInstances(tables.fvar, tables.name),
		style: extractStyle(tables['OS/2'], tables.post),
		subfamilyName: extractName(tables.name, 2),
		variableAxes: extractVariableAxes(tables.fvar, tables.name),
		weight: tables['OS/2']?.usWeightClass ?? null,
		width: extractWidth(tables['OS/2']?.usWidthClass),
	}
}

function extractStyle(os2: any, post: any): FontMeta['style'] {
	if ((os2?.fsSelection & 0x0200) !== 0) return 'oblique'
	if ((os2?.fsSelection & 0x0001) !== 0 || (post?.italicAngle != null && post.italicAngle !== 0)) {
		return 'italic'
	}

	return 'normal'
}

function extractCodePoints(cmap: any): number[] {
	if (!cmap?.encodingRecords) return []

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

const PREFERRED_NAME_PLATFORMS = [
	{ encodingID: 1, platformID: 3 },
	{ encodingID: 3, platformID: 0 },
	{ encodingID: 0, platformID: 1 },
]

function extractName(nameTable: any, nameID: number): string | null {
	if (!nameTable?.nameRecords) return null

	for (const { platformID, encodingID } of PREFERRED_NAME_PLATFORMS) {
		const record = nameTable.nameRecords.find(
			(r: any) => r.nameID === nameID && r.platformID === platformID && r.encodingID === encodingID,
		)
		if (record?.string) return record.string
	}

	const fallback = nameTable.nameRecords.find((r: any) => r.nameID === nameID)
	return fallback?.string ?? null
}

function extractFormat(font: any, originalBuffer: ArrayBuffer | Uint8Array): string {
	const FORMAT_LABELS: Record<string, string> = {
		OTTO: 'OTF',
		wOF2: 'WOFF2',
		wOFF: 'WOFF',
	}

	const signature = font?.opentype?.signature
	if (signature && FORMAT_LABELS[signature]) return FORMAT_LABELS[signature]
	if (signature === '\u0000\u0001\u0000\u0000' || signature === 'true') return 'TTF'

	const bytes = new Uint8Array(
		originalBuffer instanceof ArrayBuffer ? originalBuffer.slice(0, 4) : originalBuffer.slice(0, 4),
	)
	const tag = String.fromCharCode(...bytes)
	if (tag === 'wOF2') return 'WOFF2'
	if (tag === 'wOFF') return 'WOFF'
	if (tag === 'OTTO') return 'OTF'
	return 'TTF'
}

function extractWidth(usWidthClass: number | undefined): number | null {
	if (usWidthClass == null) return null
	const PERCENT_BY_CLASS: Record<number, number> = {
		1: 50,
		2: 62.5,
		3: 75,
		4: 87.5,
		5: 100,
		6: 112.5,
		7: 125,
		8: 150,
		9: 200,
	}
	return PERCENT_BY_CLASS[usWidthClass] ?? null
}

function extractVariableAxes(fvar: any, nameTable: any): VariableAxis[] {
	if (!fvar?.getSupportedAxes) return []

	return fvar.getSupportedAxes().map((axisTag: string) => {
		const axis = fvar.getAxis(axisTag)
		return {
			default: axis.defaultValue,
			max: axis.maxValue,
			min: axis.minValue,
			name: extractName(nameTable, axis.axisNameID),
			tag: axis.tag,
		}
	})
}

function extractNamedInstances(fvar: any, nameTable: any): NamedInstance[] {
	if (!fvar?.instances?.length) return []

	return fvar.instances.map((instance: any, index: number) => ({
		coordinates: Object.fromEntries(
			fvar.axes.map((axis: any, axisIndex: number) => [axis.tag, instance.coordinates[axisIndex]]),
		),
		name: extractName(nameTable, instance.subfamilyNameID) ?? `Instance ${index + 1}`,
	}))
}

function extractLayoutFeatures(gsub: any, gpos: any): LayoutFeature[] {
	const result: LayoutFeature[] = []
	const seen = new Set<string>()

	for (const table of [gsub, gpos]) {
		if (!table?.featureList?.featureRecords) continue

		for (const record of table.featureList.featureRecords) {
			const tag = record.featureTag
			if (seen.has(tag)) continue
			seen.add(tag)

			const script = table.scriptList?.scriptRecords?.[0]?.scriptTag ?? null

			result.push({ script, tag })
		}
	}

	return result
}
