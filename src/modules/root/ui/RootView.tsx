import { useComputed, useSignal, useSignalEffect } from '@preact/signals'
import { useRef } from 'preact/hooks'

import { merge } from '@/common/lib/merge'
import { scheduleIdle } from '@/common/lib/scheduleIdle'

import { useEngineWarmup } from '../lib/useEngineWarmup'
import { workspaceStore } from '../model/workspace'
import { DropZone, Intro } from '../modules/file-uploader'
import { Footer, Header } from '../modules/inspector'
import { GlyphGrid } from '../modules/subsetter'
import { Filters } from '../modules/subsetter/ui/Filters'
import s from './RootView.module.css'

export function RootView() {
	useEngineWarmup()

	const sectionRef = useRef<HTMLElement>(null)

	const isReady = useSignal(false)
	const contentClassName = useComputed(() => merge(s.content, isReady.value && s._ready))

	useSignalEffect(function scrollIntoViewOnLoad() {
		const data = workspaceStore.fontData.value
		if (!data) return

		isReady.value = false

		const cancel = scheduleIdle(
			() => {
				sectionRef.current?.scrollIntoView()
				requestAnimationFrame(() => (isReady.value = true))
			},
			{ timeout: 300 },
		)

		return cancel
	})

	return (
		<div class={s.root}>
			<section class="min-h-100dvh pbs-8g">
				<Intro />
				<DropZone class="mt-3g" />
			</section>

			{workspaceStore.fontData.value && (
				<section
					class={contentClassName}
					ref={sectionRef}
				>
					<Header />

					<div class={merge(s.tabpanel, 'flex mt-2g gap-2g')}>
						<Filters />
						<GlyphGrid class="flex-grow-1" />
					</div>

					<Footer class="mt-3g" />
				</section>
			)}
		</div>
	)
}
