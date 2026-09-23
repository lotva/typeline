import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const PYTHON = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3')
const GFL_HELPER = fileURLToPath(new URL('./gfl_export.py', import.meta.url))
const UNICODE_HELPER = fileURLToPath(new URL('./unicode_index.py', import.meta.url))
const UNICODE_VERSION = '18.0.0'

function loadLanguages() {
	console.log('🌐 Loading languages from gflanguages…')
	try {
		const out = execFileSync(PYTHON, [GFL_HELPER, '0'], {
			encoding: 'utf8',
			maxBuffer: 64 * 1024 * 1024,
		})
		const data = JSON.parse(out)
		console.log(`   ${Object.keys(data).length} language entries loaded`)
		return data
	} catch (error) {
		console.error('❌ Failed to load gflanguages')
		console.error(error.stderr?.toString() || error.message)
		process.exit(1)
	}
}

// ─── Unicode codepoint index ──────────────────────────────────────────────────

function buildUnicodeRecords() {
	console.log(`🔢 Indexing Unicode ${UNICODE_VERSION} codepoints…`)
	try {
		const out = execFileSync(PYTHON, [UNICODE_HELPER], {
			encoding: 'utf8',
			maxBuffer: 128 * 1024 * 1024,
		})
		return JSON.parse(out)
	} catch (e) {
		console.error('❌ Unicode indexing failed:', e.stderr?.toString() || e.message)
		process.exit(1)
	}
}

export { loadLanguages, buildUnicodeRecords }
