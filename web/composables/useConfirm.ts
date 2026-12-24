export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel: string
  variant?: 'danger' | 'primary'
  onConfirm: () => Promise<void>
}

interface ConfirmState {
  request: ConfirmOptions | null
  loading: boolean
  error: string
  resolve?: (confirmed: boolean) => void
  returnFocus?: HTMLElement | null
}

export function useConfirm() {
  const { t } = useI18n()
  const notify = useNotify()
  const state = useState<ConfirmState>('app-confirm-dialog', () => ({
    request: null,
    loading: false,
    error: '',
  }))

  function confirm(options: ConfirmOptions): Promise<boolean> {
    if (state.value.request) return Promise.resolve(false)

    return new Promise(resolve => {
      state.value = {
        request: options,
        loading: false,
        error: '',
        resolve,
        returnFocus: import.meta.client && document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null,
      }
    })
  }

  async function close(confirmed: boolean) {
    const { resolve, returnFocus } = state.value
    state.value = { request: null, loading: false, error: '' }
    resolve?.(confirmed)
    await nextTick()
    returnFocus?.focus()
  }

  async function cancel() {
    if (state.value.loading || !state.value.request) return
    await close(false)
  }

  async function accept() {
    const request = state.value.request
    if (!request || state.value.loading) return

    state.value.loading = true
    state.value.error = ''
    try {
      await request.onConfirm()
      await close(true)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : t('common.actionError')
      state.value.loading = false
      state.value.error = message
      notify.error(message)
    }
  }

  return { state, confirm, cancel, accept }
}
