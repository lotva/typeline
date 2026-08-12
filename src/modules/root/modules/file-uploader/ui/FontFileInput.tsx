import { workspaceStore } from '@/modules/root/model/workspace'

import type { FilePickerController } from '../lib/useFilePicker'

export function FontFileInput({ filePicker }: { filePicker: FilePickerController }) {
	return (
		<input
			ref={filePicker.inputRef}
			type="file"
			class="hidden"
			onChange={workspaceStore.handleFileChange}
			accept=".ttf,.otf,.woff2"
		/>
	)
}
