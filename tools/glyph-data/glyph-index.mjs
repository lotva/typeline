function intern(list, index, value) {
	if (value == null) return 0xff
	if (index.has(value)) return index.get(value)
	const id = list.length
	list.push(value)
	index.set(value, id)
	return id
}

function encodeNullTerminated(list) {
	return Buffer.concat(
		list.map((value) => {
			const bytes = Buffer.from(value, 'utf8')
			const result = Buffer.alloc(bytes.length + 1)
			bytes.copy(result)
			return result
		}),
	)
}

const FORMAT_VERSION = 1
const HEADER_SIZE = 12
const MAGIC = 'TGLI'
const RANGE_RECORD_SIZE = 7
const NULL_SCRIPT = 0x3f
const NULL_CATEGORY = 0x07
const NULL_SUBCATEGORY = 0x1f

function packMetadata(script, category, subCategory) {
	const scriptId = script === 0xff ? NULL_SCRIPT : script
	const categoryId = category === 0xff ? NULL_CATEGORY : category
	const subCategoryId = subCategory === 0xff ? NULL_SUBCATEGORY : subCategory
	return scriptId | (categoryId << 6) | (subCategoryId << 9)
}

function metadataId(index, value) {
	if (value == null) return 0xff
	const id = index.get(value)
	if (id == null) throw new Error(`Missing glyph metadata value: ${value}`)
	return id
}

function buildRanges(records, scriptIndex, categoryIndex, subCategoryIndex) {
	const ranges = []
	let current = null

	for (const [codePoint, script, category, subCategory] of records) {
		const metadata = packMetadata(
			metadataId(scriptIndex, script),
			metadataId(categoryIndex, category),
			metadataId(subCategoryIndex, subCategory),
		)
		if (current && codePoint <= current.end) {
			throw new Error('Glyph index records must be sorted and unique')
		}
		if (
			current &&
			codePoint === current.end + 1 &&
			metadata === current.metadata &&
			codePoint - current.start <= 0xffff
		) {
			current.end = codePoint
			continue
		}

		current = { end: codePoint, metadata, start: codePoint }
		ranges.push(current)
	}

	return ranges
}

function writeUInt24LE(buffer, value, offset) {
	buffer[offset] = value & 0xff
	buffer[offset + 1] = (value >> 8) & 0xff
	buffer[offset + 2] = (value >> 16) & 0xff
}

function buildBin(records) {
	const sL = [],
		sI = new Map()
	const cL = [],
		cI = new Map()
	const scL = [],
		scI = new Map()

	for (const [, s, c, sc] of records) {
		intern(sL, sI, s)
		intern(cL, cI, c)
		intern(scL, scI, sc)
	}
	if (sL.length > NULL_SCRIPT || cL.length > NULL_CATEGORY || scL.length > NULL_SUBCATEGORY) {
		throw new Error('Glyph metadata dictionaries exceed the packed binary format')
	}

	const ranges = buildRanges(records, sI, cI, scI)

	const hdr = Buffer.alloc(HEADER_SIZE)
	hdr.write(MAGIC, 0, 'ascii')
	hdr[4] = FORMAT_VERSION
	hdr[5] = sL.length
	hdr[6] = cL.length
	hdr[7] = scL.length
	hdr.writeUInt32LE(ranges.length, 8)

	const data = Buffer.alloc(ranges.length * RANGE_RECORD_SIZE)
	for (let i = 0; i < ranges.length; i++) {
		const { start, end, metadata } = ranges[i]
		const offset = i * RANGE_RECORD_SIZE
		writeUInt24LE(data, start, offset)
		data.writeUInt16LE(end - start, offset + 3)
		data.writeUInt16LE(metadata, offset + 5)
	}

	return {
		bin: Buffer.concat([
			hdr,
			encodeNullTerminated(sL),
			encodeNullTerminated(cL),
			encodeNullTerminated(scL),
			data,
		]),
		cL,
		rangeCount: ranges.length,
		sL,
		scL,
	}
}

export { buildBin }
