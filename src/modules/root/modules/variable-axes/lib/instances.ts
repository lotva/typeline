import type { FontMeta, NamedInstance } from '@/modules/engine'

import { clamp } from '@/common/lib/clamp'

export function withDefaultInstance(
	axes: FontMeta['variableAxes'],
	instances: NamedInstance[],
): NamedInstance[] {
	if (axes.length === 0 || instances.some((instance) => matchesDefaults(instance, axes))) {
		return instances
	}

	return [
		{
			coordinates: Object.fromEntries(axes.map((axis) => [axis.tag, axis.default])),
			name: 'Default',
		},
		...instances,
	]
}

function matchesDefaults(instance: NamedInstance, axes: FontMeta['variableAxes']) {
	return axes.every((axis) => {
		const value = clamp(instance.coordinates[axis.tag] ?? axis.default, axis.min, axis.max)

		return value === axis.default
	})
}
