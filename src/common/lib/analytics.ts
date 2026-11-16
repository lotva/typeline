export type EventData = Record<string, boolean | number | string>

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

export function trackFailure(code: string, cause: unknown, context: EventData = {}) {
	let errorType: string = typeof cause

	if (cause === null) errorType = 'null'
	else if (cause instanceof Error) errorType = cause.name
	else if (typeof cause === 'object' && 'name' in cause && typeof cause.name === 'string') {
		errorType = cause.name
	}

	trackEvent('operation-failed', { ...context, code, errorType })
}
