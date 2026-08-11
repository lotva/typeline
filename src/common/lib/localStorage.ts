export function readLocalStorage(key: string): unknown {
	try {
		const value = localStorage.getItem(key)

		return value === null ? null : JSON.parse(value)
	} catch (error) {
		console.error(`Failed to read localStorage key "${key}":`, error)

		return null
	}
}

export function writeLocalStorage(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value))
	} catch (error) {
		console.error(`Failed to write localStorage key "${key}":`, error)
	}
}
