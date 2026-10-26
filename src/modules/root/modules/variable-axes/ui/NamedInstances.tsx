import type { VariationStore } from '../model/variation'

import s from './NamedInstances.module.css'
import section from './section.module.css'

export function NamedInstances({ variation }: { variation: VariationStore }) {
	const instances = variation.instances.value
	if (!instances.length) return null

	return (
		<section
			class={section.section}
			aria-labelledby="named-instances-heading"
		>
			<h2
				id="named-instances-heading"
				class={section.caption}
			>
				Named instances
			</h2>

			<div class={s.instances}>
				{instances.map((instance, index) => (
					<button
						key={`${instance.name}:${JSON.stringify(instance.coordinates)}`}
						type="button"
						class={s.instance}
						aria-pressed={variation.activeInstance.value === index}
						onClick={() => variation.toggleInstance(index)}
					>
						<span>{instance.name}</span>
					</button>
				))}
			</div>
		</section>
	)
}
