import * as Comlink from 'comlink'

import type { FontAnalyzer } from './analyzer.worker'
import type { FontTransformer } from './transformer.worker'

type ReadyWorker = {
	ready(): Promise<void>
}

let analyzerPromise: Promise<Comlink.Remote<FontAnalyzer>> | null = null
let transformerPromise: Promise<Comlink.Remote<FontTransformer>> | null = null
let fontTransformerWrapper: {
	remote: Comlink.Remote<FontTransformer>
	raw: Worker
} | null = null

function connectWorker<T extends ReadyWorker>(rawWorker: Worker): Promise<Comlink.Remote<T>> {
	return new Promise((resolve, reject) => {
		const cleanup = () => {
			rawWorker.removeEventListener('error', onError)
			rawWorker.removeEventListener('messageerror', onMessageError)
		}

		const fail = (error: unknown) => {
			cleanup()
			rawWorker.terminate()
			reject(error)
		}

		const onError = (event: ErrorEvent) => {
			fail(event.error ?? new Error(event.message || 'Worker failed to load'))
		}
		const onMessageError = () => {
			fail(new Error('Worker message deserialization failed'))
		}

		rawWorker.addEventListener('error', onError)
		rawWorker.addEventListener('messageerror', onMessageError)

		const remote = Comlink.wrap<T>(rawWorker)

		void remote
			.ready()
			.then(() => {
				cleanup()
				resolve(remote)
			})
			.catch(fail)
	})
}

async function createFontAnalyzer() {
	const WorkerConstructor = await import('./analyzer.worker?worker')
	return connectWorker<FontAnalyzer>(new WorkerConstructor.default())
}

async function createFontTransformer() {
	const WorkerConstructor = await import('./transformer.worker?worker')
	const rawWorker = new WorkerConstructor.default()
	const remote = await connectWorker<FontTransformer>(rawWorker)

	fontTransformerWrapper = { raw: rawWorker, remote }
	return remote
}

export function getFontAnalyzer() {
	return (analyzerPromise ??= createFontAnalyzer().catch((error) => {
		analyzerPromise = null
		throw error
	}))
}

export function getFontTransformer() {
	return (transformerPromise ??= createFontTransformer().catch((error) => {
		transformerPromise = null
		fontTransformerWrapper = null
		throw error
	}))
}

export function cancelTransform() {
	if (fontTransformerWrapper) {
		fontTransformerWrapper.raw.terminate()
		fontTransformerWrapper = null
		transformerPromise = null
	}
}
