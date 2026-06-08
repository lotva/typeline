import { useEffect } from 'preact/hooks'

import { scheduleIdle } from '@/common/lib/scheduleIdle'
import { getFontAnalyzer } from '@/modules/engine'

export function useEngineWarmup() {
	useEffect(() => {
		const cancelIdle = scheduleIdle(() => {
			void getFontAnalyzer().catch((error) => {
				console.error('Engine warmup failed:', error)
			})
		})

		return cancelIdle
	}, [])
}
