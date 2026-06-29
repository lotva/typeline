import s from './Intro.module.css'

export function Intro() {
	return (
		<header class="text-center">
			<h1 class={s.title}>Surgically optimize web fonts for production</h1>

			<p class={s.description}>
				Remove unused characters, toggle OpenType features, and clamp variable axes to reduce font
				payload. Works locally.
			</p>
		</header>
	)
}
