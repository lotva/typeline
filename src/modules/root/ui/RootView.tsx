import { useEngineWarmup } from '../lib/useEngineWarmup'
import { workspaceStore } from '../model/workspace'
import { DropZone, FloatingAction, Intro } from '../modules/file-uploader'
import { GlyphGrid } from '../modules/subsetter'
import { Filters } from '../modules/subsetter/ui/Filters'

export function RootView() {
	useEngineWarmup()

	return (
		<div>
			<section>
				<Intro />
				<DropZone class="mt-3g" />
			</section>

			<section class="flex flex-col">
				{workspaceStore.fontData.value && (
					<div class="flex mt-20vb gap-2g">
						<Filters />
						<GlyphGrid class="flex-grow-1" />
					</div>
				)}

				<FloatingAction class="sticky bottom-3g z-1 self-end w-fit" />
			</section>
		</div>
	)
}
