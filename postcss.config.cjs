const { gap, gapRelative } = require('./src/core/styles/functions')

module.exports = {
	plugins: [
		require('@csstools/postcss-global-data')({
			files: ['src/core/styles/globals/custom-media.pcss'],
		}),
		require('postcss-custom-media')(),
		require('postcss-mixins')({
			mixinsFiles: 'src/core/styles/globals/mixins.pcss',
		}),
		require('postcss-functions')({
			functions: {
				gap,
				gapRelative,
			},
		}),
	],
}
