import type { LayoutFeatureLookupTable } from 'lib-font'

export type FeatureUsage = {
	table: LayoutFeatureLookupTable
	tableName: 'GSUB' | 'GPOS'
	script: string
	language: string
	priority: number
	lookups: number[]
	required: boolean
}

export interface FeatureExampleSet {
	examples: string[]
	script: string
	language: string
	lang: string | null
}
