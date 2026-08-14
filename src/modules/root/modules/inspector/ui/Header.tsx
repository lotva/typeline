import type { ComponentChildren } from 'preact'

import { useComputed } from '@preact/signals'

import { merge } from '@/common/lib/merge'
import { workspaceStore } from '@/modules/root/model/workspace'

import s from './Header.module.css'

export function Header({
	class: className,
	leading,
}: {
	class?: string
	leading?: ComponentChildren
}) {
	const meta = useComputed(() => workspaceStore.fontMeta.value)

	if (!meta.value) return

	return (
		<header class={merge(s.header, className)}>
			<div class={s.meta}>
				<span class={s.title}>{meta.value.fullName ?? workspaceStore.fontName.value}</span>

				{meta.value.isVariable ? (
					<span>Variable</span>
				) : (
					<span>
						{meta.value.weight != null && `Weight ${meta.value.weight}`}
						{meta.value.width != null &&
							meta.value.width !== 100 &&
							` · Width ${meta.value.width}%`}
					</span>
				)}

				<span>{meta.value.format}</span>
			</div>

			{leading}

			<div class={s.scroller}>
				<div
					class={s.control}
					role="tablist"
				>
					<button
						class={s.trigger}
						type="button"
						role="tab"
						aria-selected={true}
					>
						Subset
					</button>
					<button
						class={s.trigger}
						type="button"
						role="tab"
					>
						Layout features
					</button>
					<button
						class={s.trigger}
						type="button"
						role="tab"
					>
						Variable instances
					</button>
					<button
						class={s.trigger}
						type="button"
						role="tab"
					>
						CSS
					</button>
				</div>
			</div>
		</header>
	)
}
