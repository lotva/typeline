import { useEngineWarmup } from '../lib/useEngineWarmup'
import { DropZone, Intro } from '../modules/file-uploader'
import { GlyphGrid } from '../modules/subsetter'

export function RootView() {
	useEngineWarmup()

	return (
		<div>
			<Intro />
			<DropZone class="mt-3g" />

			<div class="mt-20vb flex flex-col">
				<GlyphGrid />
			</div>
		</div>
	)
}
