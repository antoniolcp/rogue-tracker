import { createContext, lazy, Suspense, useCallback, useContext, useRef, useState } from 'react'

const ConfirmDialog = lazy(() => import('./ConfirmDialog'))
const ConfirmContext = createContext(null)

/**
 * Promise-based confirm dialog: const ok = await confirm({ title, description, confirmText, danger, typeToConfirm })
 * O Radix AlertDialog só é descarregado na primeira vez que se pede uma confirmação.
 */
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null)
  const [seq, setSeq] = useState(0)
  const resolver = useRef(null)

  const confirm = useCallback((opts) => {
    setSeq((n) => n + 1)
    setState(opts)
    return new Promise((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const close = (value) => {
    resolver.current?.(value)
    resolver.current = null
    setState(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {seq > 0 && (
        <Suspense fallback={null}>
          <ConfirmDialog key={seq} state={state} onClose={close} />
        </Suspense>
      )}
    </ConfirmContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return ctx
}
