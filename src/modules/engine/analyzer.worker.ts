import * as Comlink from 'comlink'

import { getCorpus } from '../corpus'
import { getFontInfo } from './analyzer'

const engine = {
	async getMeta(...args: Parameters<typeof getFontInfo>) {
		return getFontInfo(...args)
	},

	async analyze(codePoints: number[]) {
		const corpus = await getCorpus()
		return corpus.analyze(new Set(codePoints))
	},
}

export type FontAnalyzer = typeof engine
Comlink.expose(engine)
