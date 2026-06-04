import type { FontEngine } from '@/modules/engine'
import { signal } from '@preact/signals'

export type FontInfo = Awaited<ReturnType<FontEngine['getInfo']>>

export const processedFont = signal<Uint8Array | null>(null)

export const fontInfo = signal<FontInfo | null>(null)
export const fontName = signal<string>('font.woff2')

export const isLoading = signal(false)
