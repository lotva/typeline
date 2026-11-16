import { useSignal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

import { trackEvent, trackFailure } from '@/common/lib/analytics'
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

	const selectRef = useRef<HTMLSelectElement>(null)

	useEffect(() => {
		let status: PermissionStatus | null = null
		navigator.permissions
			// @ts-ignore
			?.query({ name: 'local-fonts' })
			.then((s) => {
				status = s
				permission.value = s.state

				if (s.state === 'granted') void loadFonts(false)

				s.onchange = (event) => {
					if (!(event.target instanceof PermissionStatus)) return

					permission.value = event.target.state || 'prompt'

					if (event.target.state === 'granted') void loadFonts(false)
					else fonts.value = []
				}
			})
			.catch(() => {})

		return () => {
			if (status) status.onchange = null
		}
	}, [])

	const loadFonts = async (shouldOpenPicker = false) => {
		try {
			// @ts-ignore
			const localFonts: FontMetadata[] = await window.queryLocalFonts()

			fonts.value = localFonts

			if (shouldOpenPicker) {
				setTimeout(() => {
					try {
						selectRef.current?.showPicker()
					} catch {
						selectRef.current?.focus()
					}
				}, 0)
			}
		} catch (error: any) {
			if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
				permission.value = 'denied'
				trackEvent('system-font-access-denied', {
					errorType: error.name,
					stage: 'query-local-fonts',
				})
			} else {
				trackFailure('system-font-query', error, {
					operation: 'system-font-picker',
					stage: 'query-local-fonts',
				})
			}
			console.error('Failed to load system fonts:', error)
		} finally {
			isLoading.value = false
		}
	}

	const handleMouseDown = async (e: MouseEvent) => {
		onMouseDown?.(e)

		if (permission.value === 'denied' || fonts.value.length > 0 || isLoading.value) return

		isLoading.value = true

		e.preventDefault()

		await loadFonts(true)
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
				ref={selectRef}
				aria-label="Browse system fonts"
				disabled={permission.value === 'denied'}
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
					Browse system fonts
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
