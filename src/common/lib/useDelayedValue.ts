import { useSignal, type ReadonlySignal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

interface Options {
	delayMs: number
	minHoldMs?: number
}

export function useDelayedValue(
	source: ReadonlySignal<boolean>,
	{ delayMs, minHoldMs = 0 }: Options,
) {
	const delayed = useSignal(false)

	const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
	const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
	const activatedAtRef = useRef<number>(0)

	useEffect(() => {
		if (source.value) {
			if (delayTimerRef.current === null) {
				delayTimerRef.current = setTimeout(() => {
					delayed.value = true
					activatedAtRef.current = Date.now()
					delayTimerRef.current = null
				}, delayMs)
			}

			if (holdTimerRef.current !== null) {
				clearTimeout(holdTimerRef.current)
				holdTimerRef.current = null
			}
		} else {
			if (delayTimerRef.current !== null) {
				clearTimeout(delayTimerRef.current)
				delayTimerRef.current = null
			}

			if (delayed.value && minHoldMs > 0) {
				if (holdTimerRef.current === null) {
					const elapsed = Date.now() - activatedAtRef.current
					const remaining = minHoldMs - elapsed

					if (remaining > 0) {
						holdTimerRef.current = setTimeout(() => {
							delayed.value = false
							holdTimerRef.current = null
						}, remaining)
					} else {
						delayed.value = false
					}
				}
			} else {
				delayed.value = false
			}
		}

		return () => {
			if (delayTimerRef.current !== null) {
				clearTimeout(delayTimerRef.current)
				delayTimerRef.current = null
			}
			if (holdTimerRef.current !== null) {
				clearTimeout(holdTimerRef.current)
				holdTimerRef.current = null
			}
		}
	}, [source.value, delayMs, minHoldMs])

	return delayed
}
