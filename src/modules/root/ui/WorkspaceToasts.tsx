import { Toast } from '@/common/ui/Toast'
import { applyPwaUpdate, pwaUpdateAvailable } from '@/core/pwa'

import { FAILURE_DEFINITIONS } from '../model/failure'
import { workspaceStore } from '../model/workspace'

export function WorkspaceToasts() {
	const hasFont = workspaceStore.fontData.value !== null
	const failure = workspaceStore.failure.value
	const updateAvailable = pwaUpdateAvailable.value

	return (
		<>
			<Toast
				message={failure ? FAILURE_DEFINITIONS[failure].message : null}
				modifier="error"
				placement={hasFont ? 'bottom-right' : 'bottom-center'}
				raised={hasFont}
				onDismiss={workspaceStore.clearFailure}
			/>

			<Toast
				actionLabel="Reload"
				message={
					updateAvailable && !failure && !hasFont
						? 'A new version is available. Reload to update.'
						: null
				}
				placement={hasFont ? 'bottom-right' : 'bottom-center'}
				raised={hasFont}
				onDismiss={applyPwaUpdate}
			/>
		</>
	)
}
