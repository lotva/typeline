import { useEngineWarmup } from '../lib/useEngineWarmup'
import { DropZone, FloatingAction, Intro } from '../modules/file-uploader'
import { GlyphGrid } from '../modules/subsetter'

export function RootView() {
	useEngineWarmup()

	return (
		<div>
			<Intro />
			<DropZone class="mt-3g" />

			<div class="mt-20vb flex flex-col">
				<GlyphGrid />
				<FloatingAction class="sticky bottom-3g z-1 self-end w-fit" />
			</div>
		</div>
	)
}
