import type { VNode } from 'preact'

import { merge } from '@/common/lib/merge'

import s from './Slider.module.css'
import { useSliderController } from './useSliderController'

interface BaseSliderProps {
	ariaLabel?: string
	class?: string
	disabled?: boolean
	formatValue?(value: number): string
	label: string
	max?: number
	min?: number
	readout?: boolean
	step?: number
	tag?: string
}

type SingleSliderProps = BaseSliderProps & {
	value: number
	onChange(value: number): void
}
type DualSliderProps = BaseSliderProps & {
	value: [number, number]
	onChange(value: [number, number]): void
}
type SliderProps = SingleSliderProps | DualSliderProps

function isDualSlider(props: SliderProps): props is DualSliderProps {
	return Array.isArray(props.value)
}

export function Slider(props: SingleSliderProps): VNode
export function Slider(props: DualSliderProps): VNode
export function Slider(props: SliderProps) {
	const {
		ariaLabel,
		class: className,
		disabled = false,
		formatValue = String,
		label,
		max = 100,
		min = 0,
		readout = false,
		step = 1,
		tag,
	} = props

	const isRange = isDualSlider(props)
	const values = isRange ? props.value : [props.value]

	const emitChange = isRange
		? (next: number[]) => props.onChange([next[0], next[1]])
		: (next: number[]) => props.onChange(next[0])

	const controller = useSliderController({
		disabled,
		formatValue,
		max,
		min,
		onChange: emitChange,
		step,
		values,
	})

	const edges = isRange ? (['lower', 'upper'] as const) : (['upper'] as const)

	return (
		<div
			class={merge(s.slider, className)}
			data-disabled={disabled || undefined}
		>
			<span
				ref={controller.tooltipRef}
				class={s.tooltip}
				aria-hidden="true"
			/>

			<div
				ref={controller.trackRef}
				class={s.track}
				style={{
					'--range-lower': `${controller.lowerPosition}%`,
					'--range-upper': `${controller.upperPosition}%`,
				}}
				{...controller.trackHandlers}
			>
				<span
					class={s.label}
					aria-hidden="true"
				>
					<span>
						<span>{label}</span> {tag && <span class={s.tag}>{tag}</span>}
					</span>
				</span>

				{readout && (
					<span
						class={s.readout}
						aria-hidden="true"
					>
						{values.map(formatValue).join(' – ')}
					</span>
				)}

				<div class={s.fill} />

				{edges.map((edge) => (
					<div
						key={edge}
						class={s.handle}
						data-edge={edge}
					/>
				))}

				{values.map((current, index) => {
					const [lower, upper] = controller.boundsOf(index)

					return (
						<input
							key={edges[index]}
							type="range"
							class={s['native-range']}
							aria-label={
								isRange
									? `${ariaLabel ?? label} ${index === 0 ? 'minimum' : 'maximum'}`
									: (ariaLabel ?? label)
							}
							aria-valuetext={formatValue(current)}
							disabled={disabled}
							min={lower}
							max={upper}
							step={step}
							value={current}
							onInput={(event) =>
								controller.onInput(
									index,
									Number(event.currentTarget.value),
									event.currentTarget.matches(':focus-visible'),
								)
							}
							onFocus={(event) =>
								controller.onFocus(index, event.currentTarget.matches(':focus-visible'))
							}
							onBlur={controller.hideTooltip}
						/>
					)
				})}
			</div>
		</div>
	)
}
