import * as Comlink from 'comlink'

import type { FontAnalyzer } from './analyzer.worker'
import type { FontTransformer } from './transformer.worker'

let fontAnalyzerInstance: Comlink.Remote<FontAnalyzer> | null = null
let fontTransformerWrapper: {
	remote: Comlink.Remote<FontTransformer>
	raw: Worker
} | null = null

export async function getFontAnalyzer() {
	if (fontAnalyzerInstance) return fontAnalyzerInstance

	const WorkerConstructor = await import('./analyzer.worker?worker')
	const rawWorker = new WorkerConstructor.default()

	fontAnalyzerInstance = Comlink.wrap<FontAnalyzer>(rawWorker)
	return fontAnalyzerInstance
}

export async function getFontTransformer() {
	if (fontTransformerWrapper) return fontTransformerWrapper.remote

	const WorkerConstructor = await import('./transformer.worker?worker')
	const rawWorker = new WorkerConstructor.default()

	fontTransformerWrapper = {
		raw: rawWorker,
		remote: Comlink.wrap<FontTransformer>(rawWorker),
	}

	return fontTransformerWrapper.remote
}

export function cancelTransform() {
	if (fontTransformerWrapper) {
		fontTransformerWrapper.raw.terminate()
		fontTransformerWrapper = null
	}
}
