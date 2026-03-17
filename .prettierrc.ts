import type { Config } from 'prettier'

const config: Config = {
	semi: false,
	singleQuote: true,
	trailingComma: 'all',

	htmlWhitespaceSensitivity: 'ignore',
	singleAttributePerLine: true,

	plugins: ['prettier-plugin-astro'],

	overrides: [
		{
			files: '*.astro',
			options: {
				parser: 'astro',
			},
		},
	],
}

export default config
