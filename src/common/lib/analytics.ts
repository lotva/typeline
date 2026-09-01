type EventData = Record<string, boolean | number | string>

interface Umami {
	track(name: string, data?: EventData): unknown
}

declare global {
	interface Window {
		umami?: Umami
	}
}

export function trackEvent(name: string, data?: EventData) {
	if (!import.meta.env?.PROD || !import.meta.env.PUBLIC_UMAMI_WEBSITE_ID) return

	try {
		window.umami?.track(name, data)
	} catch {}
}
