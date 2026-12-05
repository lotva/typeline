import { effect, type ReadonlySignal } from '@preact/signals'

import type { StorageCodec } from '@/common/lib/storage-codec'

export type StoragePort = Pick<Storage, 'getItem' | 'setItem'>

export function syncStorage<T>(
	storage: StoragePort,
	key: string,
	settings: ReadonlySignal<T | null>,
	apply: (value: T) => void,
	codec: StorageCodec<T>,
) {
	try {
		const value = codec.decode(JSON.parse(storage.getItem(key) ?? 'null'))

		if (value !== null) apply(value)
	} catch (error) {
		console.error(`Failed to read storage key "${key}":`, error)
	}

	return effect(() => {
		const value = settings.value
		if (value === null) return

		try {
			storage.setItem(key, JSON.stringify(codec.encode(value)))
		} catch (error) {
			console.error(`Failed to write storage key "${key}":`, error)
		}
	})
}
