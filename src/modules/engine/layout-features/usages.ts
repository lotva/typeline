import type { LayoutFeatureLookupTable, LayoutScriptTable, LayoutTable } from 'lib-font'

export type FeatureUsage = {
	table: LayoutFeatureLookupTable
	tableName: 'GSUB' | 'GPOS'
	script: string
	language: string
	priority: number
	lookups: number[]
	required: boolean
}

const BCP47_LANGUAGES: Record<string, string> = {
	'ARA ': 'ar',
	'DEU ': 'de',
	'ELL ': 'el',
	'ENG ': 'en',
	'ESP ': 'es',
	'FRA ': 'fr',
	'ITA ': 'it',
	'IWR ': 'he',
	'JAN ': 'ja',
	'KOR ': 'ko',
	'RUS ': 'ru',
	'TRK ': 'tr',
	'UKR ': 'uk',
	'ZHS ': 'zh-Hans',
	'ZHT ': 'zh-Hant',
}

export function collectFeatureUsages(
	table: LayoutTable | undefined,
	tableName: FeatureUsage['tableName'],
) {
	const usages = new Map<string, FeatureUsage[]>()
	if (!table?.getSupportedScripts) return usages

	let scripts: string[]
	try {
		scripts = table.getSupportedScripts()
	} catch {
		return usages
	}

	for (const script of scripts) {
		let scriptTable: LayoutScriptTable
		try {
			if (!table.getScriptTable) continue
			scriptTable = table.getScriptTable(script)
		} catch {
			continue
		}

		let languages: string[]
		try {
			if (!table.getSupportedLangSys) continue
			languages = table.getSupportedLangSys(scriptTable)
		} catch {
			continue
		}

		for (const language of languages) {
			try {
				if (!table.getLangSysTable) continue
				const langSys = table.getLangSysTable(scriptTable, language)
				const requiredFeatureIndex = langSys.requiredFeatureIndex
				const features = langSys.featureIndices.map((index: number) => ({
					feature: table.getFeature(index),
					required: index === requiredFeatureIndex,
				}))

				if (
					requiredFeatureIndex !== 0xffff &&
					!langSys.featureIndices.includes(requiredFeatureIndex)
				) {
					features.push({
						feature: table.getFeature(requiredFeatureIndex),
						required: true,
					})
				}

				const priority = usagePriority(script, language)

				for (const { feature, required } of features) {
					if (!feature?.featureTag) continue
					const list = usages.get(feature.featureTag) ?? []
					list.push({
						language,
						lookups: feature.lookupListIndices ?? [],
						priority,
						required,
						script,
						table,
						tableName,
					})
					usages.set(feature.featureTag, list)
				}
			} catch {
				continue
			}
		}
	}

	return usages
}

function usagePriority(script: string, language: string) {
	if (script === 'latn' && language === 'dflt') return 0
	if (script !== 'DFLT' && language === 'dflt') return 1
	if (script !== 'DFLT') return 2
	return 3
}

export function bcp47Language(language: string) {
	return BCP47_LANGUAGES[language] ?? null
}
