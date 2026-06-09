import { useEngineWarmup } from '../lib/useEngineWarmup'
import { DropZone, FloatingAction, Intro } from '../modules/file-uploader'
import { GlyphGrid } from '../modules/subsetter'

export function RootView() {
	useEngineWarmup()

	return (
		<div>
			<Intro />
			<DropZone class="mt-3g" />

			<div class="flex flex-col">
				<GlyphGrid class="mt-20vb" />
				<FloatingAction class="sticky bottom-3g z-1 self-end w-fit" />
			</div>
		</div>
	)
}
