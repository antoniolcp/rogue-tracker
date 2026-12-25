import { useState } from 'react'
import * as AD from '@radix-ui/react-alert-dialog'
import { AlertTriangle } from 'lucide-react'
import { Button } from './Button'
import { Input } from './Field'

/** Diálogo Radix (carregado só quando é preciso confirmar algo). */
export default function ConfirmDialog({ state, onClose }) {
  const [typed, setTyped] = useState('')
  const blocked = state?.typeToConfirm && typed !== state.typeToConfirm

  return (
    <AD.Root open={!!state} onOpenChange={(o) => !o && onClose(false)}>
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-[60] bg-black/70" />
        <AD.Content className="fixed top-1/2 left-1/2 z-[60] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line-strong bg-surface p-6 shadow-2xl outline-none">
          <div className="flex gap-4">
            {state?.danger && (
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-loss/15 text-loss">
                <AlertTriangle className="size-5" />
              </div>
            )}
            <div className="min-w-0">
              <AD.Title className="font-display text-lg font-semibold">{state?.title}</AD.Title>
              {state?.description && (
                <AD.Description className="mt-1.5 text-sm whitespace-pre-line text-muted">{state.description}</AD.Description>
              )}
            </div>
          </div>
          {state?.typeToConfirm && (
            <div className="mt-4">
              <p className="mb-2 text-xs text-muted">
                Escreve <span className="font-mono font-semibold text-fg">{state.typeToConfirm}</span> para confirmar.
              </p>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
            </div>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <AD.Cancel asChild>
              <Button variant="ghost">{state?.cancelText || 'Cancelar'}</Button>
            </AD.Cancel>
            <Button variant={state?.danger ? 'danger' : 'primary'} disabled={blocked} onClick={() => onClose(true)}>
              {state?.confirmText || 'Confirmar'}
            </Button>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  )
}
