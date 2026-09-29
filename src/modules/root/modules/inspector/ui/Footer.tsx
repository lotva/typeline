import { merge } from '@/common/lib/merge'
import { useDelayedValue } from '@/common/lib/useDelayedValue'
import { generatorStore } from '@/modules/root/model/workspace'

import { DownloadAction } from './DownloadAction'
import s from './Footer.module.css'
import { Stats } from './Stats'

export function Footer({ class: className }: { class?: string }) {
	const isGeneratingDelayed = useDelayedValue(generatorStore.isGenerating, {
		delayMs: 150,
		minHoldMs: 500,
	})

	return (
		<div class={merge(s.footer, className)}>
			<footer class={s.copy}>
				<span>Typeline</span>
				<span>
					<a href="https://github.com/lotva/typeline">GitHub</a>
				</span>
			</footer>

			<section
				class={s['status-bar']}
				aria-label="Character selection summary"
			>
				<Stats isGeneratingDelayed={isGeneratingDelayed} />
				<DownloadAction isGeneratingDelayed={isGeneratingDelayed} />
			</section>
		</div>
	)
}
