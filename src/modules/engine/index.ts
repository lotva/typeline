import * as Comlink from 'comlink'

import type { FontEngine } from './worker'

let workerInstance: Comlink.Remote<FontEngine> | null = null

export type { FontEngine }

export async function getFontEngine() {
	if (workerInstance) return workerInstance

	const WorkerConstructor = await import('./worker?worker')
	const rawWorker = new WorkerConstructor.default()

	workerInstance = Comlink.wrap<FontEngine>(rawWorker)

	return workerInstance
}
