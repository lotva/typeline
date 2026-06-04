import { scheduleIdle } from '@/common/lib/scheduleIdle'
import { getFontEngine } from '@/modules/engine'
import { useEffect } from 'preact/hooks'

export function useEngineWarmup() {
	useEffect(() => {
		const cancelIdle = scheduleIdle(() => {
			void getFontEngine().catch((error) => {
				console.error('Engine warmup failed:', error)
			})
		})

		return cancelIdle
	}, [])
}
