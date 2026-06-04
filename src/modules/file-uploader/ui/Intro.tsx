import s from './Intro.module.css'

export function Intro() {
	return (
		<header class="text-center">
			<h1 class={s.title}>Ship smaller fonts. Improve rendering time</h1>

			<p class={s.description}>
				Typeline is a focused toolkit for preparing web fonts: subsetting, OpenType tweaks,
				CSS unicode-range, and local fallbacks.
			</p>
		</header>
	)
}
