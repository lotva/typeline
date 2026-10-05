import type { FontMeta } from '@/modules/engine'

export type Axis = FontMeta['variableAxes'][number]

export interface AxisSelection {
	min: number
	max: number
	pinned: boolean
	/** Prior [min, max] kept while pinned so unpin can restore it. */
	restore?: readonly [number, number]
}

export type AxisSelections = Readonly<Record<string, AxisSelection>>
