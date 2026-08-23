import { AssertionError } from 'node:assert/strict'

export function assertApproxEqual(
	actual: number,
	expected: number,
	tolerance: number,
	message: string,
): void {
	if (Math.abs(actual - expected) <= tolerance) return

	throw new AssertionError({
		actual,
		expected,
		message,
		operator: 'strictEqual',
		stackStartFn: assertApproxEqual,
	})
}
