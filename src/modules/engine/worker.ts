import * as Comlink from 'comlink'

import { getFontInfo } from './inspector'
import { subset, type SubsetOptions } from './subsetter'

const engine = {
	async processFont(
		buffer: ArrayBuffer | Uint8Array,
		text: string,
		options?: SubsetOptions,
	) {
		try {
			const result = await subset(buffer, text, options)

			return Comlink.transfer(result, [result.buffer])
		} catch (error) {
			console.error('Worker subsetting error:', error)
			throw error
		}
	},

	async getInfo(buffer: ArrayBuffer | Uint8Array) {
		try {
			const info = await getFontInfo(buffer)
			return info
		} catch (error) {
			console.error('Worker inspection error:', error)
			throw error
		}
	},
}

export type FontEngine = typeof engine

Comlink.expose(engine)
