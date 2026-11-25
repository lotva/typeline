import { useComputed, type ReadonlySignal } from '@preact/signals'

import { merge } from '../lib/merge'
import s from './Specimen.module.css'

export function Specimen({
	class: className,
	fontFamily,
	fontFeatureSettings,
	fontVariationSettings,
	layout = 'wrap',
	lang,
	writingMode,
	text,
}: {
	class?: string
	fontFamily: ReadonlySignal<string | null>
	fontFeatureSettings?: ReadonlySignal<string | undefined>
	fontVariationSettings?: ReadonlySignal<string | undefined>
	layout?: 'nowrap' | 'wrap'
	lang?: string | null
	writingMode?: 'vertical-rl'
	text: string
}) {
	const style = useComputed(() => {
		const family = fontFamily.value

		return {
			fontFamily: family ? `${JSON.stringify(family)}, sans-serif` : undefined,
			fontFeatureSettings: fontFeatureSettings?.value,
			fontVariationSettings: fontVariationSettings?.value,
			writingMode,
		}
	})

	return (
		<p
			class={merge(s.specimen, layout === 'nowrap' ? s._nowrap : s._wrap, className)}
			dir="auto"
			lang={lang ?? undefined}
			style={style.value}
			onCopy={(event) => event.preventDefault()}
		>
			{text}
		</p>
	)
}
