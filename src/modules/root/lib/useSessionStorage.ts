import { useEffect } from 'preact/hooks'

import { workspaceStore } from '../model/workspace'
import { syncSettingsStorage } from './persistence'

export function useSessionStorage() {
	useEffect(() => syncSettingsStorage(workspaceStore, sessionStorage), [])
}
