import { defineConfig } from 'oxlint'

export default defineConfig({
	categories: {
		correctness: 'warn',
		perf: 'warn',
		suspicious: 'warn',
	},

	options: {
		typeAware: true,
	},

	plugins: ['eslint', 'typescript', 'unicorn', 'react', 'oxc', 'import', 'jsx-a11y'],

	rules: {
		'import/no-unassigned-import': 'off',

		'consistent-return': 'off',
		'constructor-super': 'error',
		curly: ['warn', 'multi-line'],
		'no-caller': 'error',
		'no-const-assign': 'error',
		'no-delete-var': 'error',
		'no-dupe-class-members': 'error',
		'no-dupe-keys': 'error',
		'no-duplicate-imports': 'error',
		'no-else-return': 'error',
		'no-empty': 'off',
		'no-empty-pattern': 'off',
		'no-iterator': 'error',
		'no-lonely-if': 'error',
		'no-multi-str': 'warn',
		'no-new-wrappers': 'error',
		'no-proto': 'error',
		'no-redeclare': 'error',
		'no-shadow': 'off',
		'no-shadow-restricted-names': 'error',
		'no-this-before-super': 'error',
		'no-underscore-dangle': 'off',
		'no-unneeded-ternary': 'error',
		'no-unused-vars': [
			'warn',
			{
				args: 'after-used',
				argsIgnorePattern: '^_',
				ignoreRestSiblings: true,
				varsIgnorePattern: '^_',
			},
		],
		'no-useless-call': 'warn',
		'no-useless-computed-key': 'warn',
		'no-useless-concat': 'warn',
		'no-useless-constructor': 'warn',
		'no-useless-escape': 'warn',
		'no-useless-rename': 'warn',
		'no-var': 'warn',
		'no-with': 'error',
		'object-shorthand': 'warn',
		'prefer-rest-params': 'warn',
		'prefer-spread': 'warn',
		'prefer-template': 'warn',
		radix: 'warn',
		'sort-imports': 'off',
		'sort-keys': ['warn', 'asc', { allowLineSeparatedGroups: true, natural: true }],
		'unicode-bom': 'error',

		'react/display-name': ['warn', { ignoreTranspilerName: false }],
		'react/jsx-key': ['error', { checkFragmentShorthand: true }],
		'react/jsx-no-comment-textnodes': 'error',
		'react/jsx-no-duplicate-props': 'error',
		'react/jsx-no-target-blank': 'error',
		'react/jsx-no-undef': 'error',
		'react/no-danger': 'warn',
		'react/no-did-mount-set-state': 'error',
		'react/no-did-update-set-state': 'error',
		'react/no-find-dom-node': 'error',
		'react/no-is-mounted': 'error',
		'react/no-string-refs': 'error',
		'react/prefer-es6-class': 'error',
		'react/prefer-function-component': 'warn',
		'react/react-in-jsx-scope': 'off',
		'react/require-render-return': 'error',
		'react/self-closing-comp': 'error',

		'unicorn/no-null': 'off',

		'typescript/consistent-return': 'off',
		'typescript/dot-notation': [
			'error',
			{
				allowKeywords: true,
			},
		],
		'typescript/explicit-module-boundary-types': 'off',
		'typescript/no-deprecated': 'error',
		'typescript/no-dupe-class-members': 'error',
		'typescript/no-dynamic-delete': 'off',
		'typescript/no-import-type-side-effects': 'error',
		'typescript/no-invalid-void-type': 'off',
		'typescript/no-misused-promises': 'off',
		'typescript/no-non-null-assertion': 'off',
		'typescript/no-redeclare': 'error',
		'typescript/no-unnecessary-type-conversion': 'error',
		'typescript/no-unnecessary-type-parameters': 'off',
		'typescript/no-unsafe-type-assertion': 'error',
		'typescript/no-unused-expressions': [
			'error',
			{
				allowShortCircuit: true,
				allowTaggedTemplates: true,
				allowTernary: true,
			},
		],
		'typescript/no-var-requires': 'error',
		'typescript/prefer-optional-chain': 'error',
		'typescript/restrict-template-expressions': [
			'error',
			{
				allowNumber: true,
			},
		],
		'typescript/unbound-method': 'off',
	},

	overrides: [
		{
			files: ['**/*.test.ts'],
			rules: {
				'typescript/no-floating-promises': 'off',
			},
		},
	],

	ignorePatterns: ['public/'],
})
