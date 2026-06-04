import { DropZone } from './DropZone'
import { Intro } from './Intro'

export function FileUploaderView() {
	return (
		<>
			<Intro />
			<DropZone class="mt-3g" />
		</>
	)
}
