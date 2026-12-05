import { createModel, signal, type ReadonlySignal } from '@preact/signals'

interface ManualSelection {
	includes: ReadonlySignal<ReadonlySet<number>>
	excludes: ReadonlySignal<ReadonlySet<number>>

	set(codePoints: Iterable<number>, include: boolean): void
	remove(codePoints: Iterable<number>): void
	restore(includes: Iterable<number>, excludes: Iterable<number>): void
	clear(): void
}

export const ManualSelectionModel = createModel<ManualSelection>(() => {
	const includes = signal<ReadonlySet<number>>(new Set())
	const excludes = signal<ReadonlySet<number>>(new Set())

	function restore(nextIncludes: Iterable<number>, nextExcludes: Iterable<number>) {
		includes.value = new Set(nextIncludes)
		excludes.value = new Set(nextExcludes)
	}

	// createModel wraps returned methods in actions, batching their signal writes.
	return {
		excludes,
		includes,

		restore,

		clear() {
			restore([], [])
		},

		set(codePoints, include) {
			const nextIncludes = new Set(includes.value)
			const nextExcludes = new Set(excludes.value)

			for (const cp of codePoints) {
				if (include) {
					nextExcludes.delete(cp)
					nextIncludes.add(cp)
				} else {
					nextIncludes.delete(cp)
					nextExcludes.add(cp)
				}
			}

			includes.value = nextIncludes
			excludes.value = nextExcludes
		},

		remove(codePoints) {
			const nextIncludes = new Set(includes.value)
			const nextExcludes = new Set(excludes.value)

			for (const cp of codePoints) {
				nextIncludes.delete(cp)
				nextExcludes.delete(cp)
			}

			includes.value = nextIncludes
			excludes.value = nextExcludes
		},
	}
})
