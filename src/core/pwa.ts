import { registerSW } from 'virtual:pwa-register'

registerSW({
	immediate: true,
	onOfflineReady() {
		console.log('PWA is ready to work offline')
	},
})
