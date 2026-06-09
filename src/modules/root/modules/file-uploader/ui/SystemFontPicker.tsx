import { useSignal } from '@preact/signals'
import { useEffect } from 'preact/hooks'

import { merge } from '@/common/lib/merge'
import { Select } from '@/common/ui/Select'
import { workspaceStore } from '@/modules/root/model/workspace'

import s from './SystemFontPicker.module.css'

interface FontMetadata {
	family: string
	fullName: string
	postscriptName: string
	style: string
	blob(): Promise<Blob>
}

export interface SystemFontPickerProps {
	class?: string
	onClick?: (e: MouseEvent) => void
	onMouseDown?: (e: MouseEvent) => void
}

export function SystemFontPicker({
	class: className,
	onClick,
	onMouseDown,
}: SystemFontPickerProps) {
	const permission = useSignal<PermissionState | 'prompt'>('prompt')
	const fonts = useSignal<FontMetadata[]>([])
	const isLoading = useSignal(false)

	useEffect(() => {
		if (navigator.permissions?.query) {
			navigator.permissions
				// @ts-ignore
				.query({ name: 'local-fonts' })
				.then((status) => {
					permission.value = status.state
					if (status.state === 'granted') {
						void loadFonts()
					}

					status.onchange = () => {
						permission.value = status.state
						if (status.state === 'granted') void loadFonts()
					}
				})
				.catch(() => {})
		}
	}, [])

	const loadFonts = async () => {
		isLoading.value = true

		try {
			// @ts-ignore
			const localFonts: FontMetadata[] = await window.queryLocalFonts()

			fonts.value = localFonts
			permission.value = 'granted'
		} catch (error: any) {
			if (error.name === 'NotAllowedError') {
				permission.value = 'denied'
			} else {
				console.error('Failed to load system fonts:', error)
			}
		} finally {
			isLoading.value = false
		}
	}

	const handleMouseDown = async (e: MouseEvent) => {
		onMouseDown?.(e)

		if (permission.value === 'denied' || fonts.value.length > 0 || isLoading.value) return

		e.preventDefault()
		await loadFonts()
	}

	const handleChange = (e: Event) => {
		if (!(e.target instanceof HTMLSelectElement)) return

		const target = e.target
		const selectedFont = fonts.value.find((f) => f.postscriptName === target.value)

		if (selectedFont) {
			void workspaceStore.processSystemFont(selectedFont)
		}

		target.value = ''
	}

	return (
		<div
			class={merge(s.root, className)}
			onMouseDown={(e) => e.stopPropagation()}
			onClick={(e) => e.stopPropagation()}
		>
			<Select
				disabled={permission.value === 'denied' || isLoading.value}
				onMouseDown={handleMouseDown}
				onClick={onClick}
				onChange={handleChange}
				value=""
				title={(permission.value === 'denied' && 'Local fonts denied') || undefined}
			>
				<Select.Option
					value=""
					disabled
				>
					{permission.value !== 'denied' ? 'Browse system fonts' : 'Access denied'}
				</Select.Option>

				{fonts.value.map((font) => (
					<Select.Option
						key={font.postscriptName}
						value={font.postscriptName}
					>
						{font.fullName}
					</Select.Option>
				))}
			</Select>
		</div>
	)
}
