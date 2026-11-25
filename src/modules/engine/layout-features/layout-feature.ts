type DefaultState = 'fixed' | 'on' | 'off'

export interface LayoutFeatureContext {
	label: string
	writingMode?: 'vertical-rl'
}

export interface LayoutFeature {
	tag: string
	script: string | null
	language: string | null
	lang: string | null
	name: string
	defaultState: DefaultState
	context: LayoutFeatureContext | null
	examples: string[]
}
