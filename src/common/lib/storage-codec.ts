export interface StorageCodec<T> {
	decode(value: unknown): T | null
	encode(value: T): unknown
}

export function jsonCodec<T>(guard: (value: unknown) => value is T): StorageCodec<T> {
	return {
		decode: (value) => (guard(value) ? value : null),
		encode: (value) => value,
	}
}
