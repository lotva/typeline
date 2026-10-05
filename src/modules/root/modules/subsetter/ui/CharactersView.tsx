import { EditorWorkspace } from '@/modules/root/ui/EditorWorkspace'

import { Filters } from './Filters'
import { GlyphGrid } from './GlyphGrid'

export function CharactersView() {
	return (
		<EditorWorkspace>
			<EditorWorkspace.Sidebar>
				<Filters />
			</EditorWorkspace.Sidebar>
			<EditorWorkspace.Content>
				<GlyphGrid />
			</EditorWorkspace.Content>
		</EditorWorkspace>
	)
}
