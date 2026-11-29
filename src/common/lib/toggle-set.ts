export function toggleSet<T>(values: ReadonlySet<T>, value: T) {
	const next = new Set(values)

	if (next.has(value)) next.delete(value)
	else next.add(value)

	return next
}
