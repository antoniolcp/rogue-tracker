import * as RD from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '../../lib/cn'

/**
 * Folha que sobe de baixo no telemóvel e aparece ao centro no computador
 * (como os "sheets" do FantasyPL / GrindSetHub).
 */
export function Sheet({ open, onOpenChange, title, description, children, className }) {
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-[fade-in_0.2s_ease-out]" />
        <RD.Content
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] overflow-y-auto rounded-t-[28px] border border-line-strong bg-surface p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none',
            'data-[state=open]:animate-[sheet-up_0.28s_cubic-bezier(0.22,1,0.36,1)]',
            'sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[calc(100vw-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px] sm:pb-5',
            className,
          )}
        >
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-white/15 sm:hidden" />
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <RD.Title className="font-display text-xl font-extrabold tracking-tight">{title}</RD.Title>
              {description ? (
                <RD.Description className="mt-1 text-sm text-muted">{description}</RD.Description>
              ) : (
                <RD.Description className="sr-only">{title}</RD.Description>
              )}
            </div>
            <RD.Close className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-white/5 text-muted hover:bg-white/10 hover:text-fg">
              <X className="size-4" />
              <span className="sr-only">Fechar</span>
            </RD.Close>
          </div>
          {children}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
