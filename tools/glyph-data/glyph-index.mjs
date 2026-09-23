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

	const hdr = Buffer.alloc(12)
	hdr.writeUInt16LE(sL.length, 0)
	hdr.writeUInt16LE(cL.length, 2)
	hdr.writeUInt16LE(scL.length, 4)
	hdr.writeUInt32LE(records.length, 8)

	const data = Buffer.alloc(records.length * 6)
	for (let i = 0; i < records.length; i++) {
		const [cp, s, c, sc] = records[i],
			o = i * 6
		data[o] = cp & 0xff
		data[o + 1] = (cp >> 8) & 0xff
		data[o + 2] = (cp >> 16) & 0xff
		data[o + 3] = intern(sL, sI, s)
		data[o + 4] = intern(cL, cI, c)
		data[o + 5] = intern(scL, scI, sc)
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
		sL,
		scL,
	}
}

export { buildBin }
