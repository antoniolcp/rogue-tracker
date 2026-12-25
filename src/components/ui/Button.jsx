import { forwardRef } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '../../lib/cn'

const variants = {
  primary:
    'bg-accent text-accent-fg font-semibold shadow-[0_0_0_1px_rgb(255_255_255/0.08)_inset,0_8px_24px_-8px_var(--accent)] hover:brightness-110 active:brightness-95',
  secondary: 'bg-white/[0.08] text-fg ring-1 ring-line-strong hover:bg-white/[0.12]',
  outline: 'bg-white/[0.04] ring-1 ring-line-strong text-fg hover:bg-white/[0.08] hover:ring-white/25',
  ghost: 'text-muted hover:text-fg hover:bg-white/5',
  danger: 'bg-loss/15 text-loss border border-loss/30 hover:bg-loss/25',
}

const sizes = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-xl',
  md: 'h-10 px-4 text-sm gap-2 rounded-2xl',
  lg: 'h-13 px-6 text-base gap-2.5 rounded-[18px]',
  icon: 'size-9 rounded-lg',
  'icon-sm': 'size-7 rounded-md',
}

export const Button = forwardRef(function Button(
  { as: Comp = 'button', variant = 'secondary', size = 'md', loading = false, className, children, disabled, ...props },
  ref,
) {
  return (
    <Comp
      ref={ref}
      disabled={Comp === 'button' ? disabled || loading : undefined}
      aria-disabled={disabled || loading || undefined}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap font-bold transition-all duration-150 select-none active:scale-[0.97]',
        'disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </Comp>
  )
})
