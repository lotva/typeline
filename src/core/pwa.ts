import { signal } from '@preact/signals'
import { registerSW } from 'virtual:pwa-register'

import { trackEvent } from '@/common/lib/analytics'

export const pwaUpdateAvailable = signal(false)

let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined

if (!import.meta.env.DEV) {
	updateSW = registerSW({
		immediate: true,
		onNeedRefresh() {
			pwaUpdateAvailable.value = true
		},
		onOfflineReady() {
			console.log('PWA is ready to work offline')
		},
	})
}

export function applyPwaUpdate() {
	pwaUpdateAvailable.value = false
	trackEvent('pwa-update-requested')

	void updateSW?.(true)
}
