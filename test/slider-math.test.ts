import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import { boundsOf, setAt, snap, snapWithin } from '../src/common/ui/slider/math'

test('snapWithin keeps neighbors ordered and snap keeps min/max reachable', () => {
	deepStrictEqual(snap(62.5, { max: 100, min: 62.5, step: 5 }), 62.5)
	deepStrictEqual(snap(100, { max: 100, min: 62.5, step: 5 }), 100)
	deepStrictEqual(snapWithin(97, 62.5, 100, { max: 100, min: 62.5, step: 5 }), 97.5)
	deepStrictEqual(snap(Number.NaN, { max: 100, min: 62.5, step: 5 }), 62.5)
})

test('boundsOf and setAt keep neighboring thumbs ordered', () => {
	const bounds = { max: 900, min: 100, step: 10 }
	deepStrictEqual(boundsOf([200, 700], 0, bounds), [100, 700])
	deepStrictEqual(boundsOf([200, 700], 1, bounds), [200, 900])

	deepStrictEqual(setAt([200, 700], 0, 750, bounds), {
		next: 700,
		values: [700, 700],
	})
	deepStrictEqual(setAt([200, 700], 1, 150, bounds), {
		next: 200,
		values: [200, 200],
	})
	deepStrictEqual(setAt([200, 700], 0, Number.NaN, bounds), null)
})
