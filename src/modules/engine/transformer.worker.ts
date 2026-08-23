import * as Comlink from 'comlink'

import { subset } from './transformer'

const engine = {
	async ready() {},

	async processFile(...args: Parameters<typeof subset>) {
		const result = await subset(...args)

		return Comlink.transfer(result, [result.buffer])
	},
}

export type FontTransformer = typeof engine
Comlink.expose(engine)
