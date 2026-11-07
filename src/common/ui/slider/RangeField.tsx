import { Fragment } from 'preact'
import { useId } from 'preact/hooks'

import { clamp } from '@/common/lib/clamp'

import { Input } from '../Input'
import { boundsOf } from './math'
import s from './RangeField.module.css'
import { Slider } from './Slider'

interface RangeFieldProps {
	label: string
	max: number
	min: number
	onChange(value: [number, number]): void
	onPinnedChange(pinned: boolean): void
	pinned: boolean
	precision?: number
	step?: number
	tag?: string
	value: [number, number]
}

export function RangeField({
	label,
	max,
	min,
	onChange,
	onPinnedChange,
	pinned,
	precision,
	step = 1,
	tag,
	value,
}: RangeFieldProps) {
	const id = useId()
	const [lower] = value
	const values = pinned ? [lower] : value
	const lockLabel = pinned
		? `Restore ${label.toLowerCase()} range`
		: `Pin ${label.toLowerCase()} to the font default`
	const bounds = { max, min, step }
	const formatValue = (current: number) =>
		precision === undefined ? String(current) : current.toFixed(precision)
	const slider = { formatValue, label, max, min, step, tag }

	function commit(index: number, raw: string) {
		const current = values[index]
		if (raw === '') return current

		const parsed = Number(raw.replace(',', '.'))
		if (!Number.isFinite(parsed)) return current

		const [lo, hi] = boundsOf(values, index, bounds)
		const next = clamp(Number(formatValue(parsed)), lo, hi)
		const nextValues = values.map((item, currentIndex) => (currentIndex === index ? next : item))

		onChange(pinned ? [next, next] : [nextValues[0], nextValues[1]])
		return next
	}

	const edgeLabels = values.length === 1 ? ['value'] : ['minimum value', 'maximum value']

	return (
		<fieldset class={s.root}>
			<legend class="visually-hidden">{label} range</legend>
			{pinned ? (
				<Slider
					{...slider}
					value={lower}
					onChange={(next) => onChange([next, next])}
				/>
			) : (
				<Slider
					{...slider}
					value={value}
					onChange={onChange}
				/>
			)}
			<div class={s.controls}>
				<div class={s.values}>
					{values.map((current, index) => {
						const [lo, hi] = boundsOf(values, index, bounds)
						const inputId = `${id}-${index}`

						return (
							<Fragment key={inputId}>
								<label
									class="visually-hidden"
									for={inputId}
								>
									{label} {edgeLabels[index]}
								</label>
								<Input
									id={inputId}
									key={current}
									class={s.number}
									type="text"
									inputMode="decimal"
									defaultValue={formatValue(current)}
									onFocus={(event) => event.currentTarget.select()}
									onBlur={(event) => {
										event.currentTarget.value = formatValue(
											commit(index, event.currentTarget.value),
										)
									}}
									onKeyDown={(event) => {
										if (event.key === 'Enter') event.currentTarget.blur()
									}}
								/>
							</Fragment>
						)
					})}
				</div>
				<button
					type="button"
					class={s.lock}
					aria-label={lockLabel}
					aria-pressed={pinned}
					title={lockLabel}
					onClick={() => onPinnedChange(!pinned)}
				>
					<span
						class={pinned ? 'i-ph-lock-bold' : 'i-ph-lock-open-bold'}
						aria-hidden="true"
					/>
				</button>
			</div>
		</fieldset>
	)
}
