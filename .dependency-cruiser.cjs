const fs = require('node:fs')
const path = require('node:path')

const ENTRY = 'index(?:\\.ui)?\\.tsx?$'
const layers = ['common', 'core', 'modules', 'pages']
const escapePath = (value) => value.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&')

const discover = (root) => {
	const directory = path.join(__dirname, root, 'modules')
	if (!fs.existsSync(directory)) return []

	const modules = []
	for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
		if (!entry.isDirectory() || entry.name.startsWith('.')) continue

		const moduleRoot = `${root}/modules/${entry.name}`
		modules.push(moduleRoot, ...discover(moduleRoot))
	}

	return modules
}

const modules = discover('src')
const rules = []

for (const moduleRoot of modules) {
	const modulePath = escapePath(moduleRoot)
	const entryPoint = `^${modulePath}/${ENTRY}`

	rules.push({
		from: {
			path: '^src/',
			pathNot: `^${modulePath}/`,
		},
		name: `internals-${moduleRoot.replaceAll('/', '-')}`,
		severity: 'error',
		to: {
			path: `^${modulePath}/`,
			pathNot: entryPoint,
		},
	})
}

const layerRules = layers.slice(0, -1).map((layer, index) => ({
	from: { path: `^src/${layer}/` },
	name: `layer-${layer}`,
	severity: 'error',
	to: {
		path: `^src/(?:${layers
			.slice(index + 1)
			.map(escapePath)
			.join('|')})/`,
	},
}))

module.exports = {
	forbidden: [
		...layerRules,
		...rules,
		{
			from: {},
			name: 'no-circular',
			severity: 'warn',
			to: { circular: true },
		},
	],
	options: {
		doNotFollow: { path: 'node_modules' },
		includeOnly: '^src/',
		tsConfig: { fileName: 'tsconfig.json' },
	},
}
