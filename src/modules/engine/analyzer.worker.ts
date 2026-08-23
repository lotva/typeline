import * as Comlink from 'comlink'

import { getCorpus } from '../corpus'
import { getFontMeta } from './analyzer'

const engine = {
	async ready() {},

	async getMeta(...args: Parameters<typeof getFontMeta>) {
		return getFontMeta(...args)
	},

	async analyze(codePoints: number[]) {
		const corpus = await getCorpus()
		return corpus.analyze(new Set(codePoints))
	},
}

export type FontAnalyzer = typeof engine
Comlink.expose(engine)
