import { EditorWorkspace } from '@/modules/root/ui/EditorWorkspace'

import { GlyphGrid } from '../glyph-grid'
import s from './CharactersView.module.css'
import { Filters } from './Filters'

export function CharactersView() {
	return (
		<EditorWorkspace>
			<EditorWorkspace.Sidebar>
				<Filters />
			</EditorWorkspace.Sidebar>
			<EditorWorkspace.Content>
				<GlyphGrid class={s.glyphs} />
			</EditorWorkspace.Content>
		</EditorWorkspace>
	)
}
