import { Check } from 'lucide-react'
import { Sheet } from '../ui/Sheet'
import { Avatar } from '../ui/Avatar'
import { setMe, useMePerson } from '../../lib/identity'
import { usePeople } from '../../lib/people'
import { cn } from '../../lib/cn'

/** "Quem és?" — igual ao GrindSET & Match: escolhe o teu nome (vale para o Hub inteiro). */
export function WhoSheet({ open, onOpenChange }) {
  const me = useMePerson()
  const { active } = usePeople()
  // Só quem tem jogos (gamertag ligado). Quem joga pela primeira vez aparece depois de ligado em Ferramentas → Pessoas.
  const people = me && !active.includes(me) ? [...active, me] : active

  const choose = (name) => {
    setMe(name)
    onOpenChange(false)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Quem és?"
      description="Escolhe o teu nome. Se não estás na lista, pede para ligarem o teu gamertag em Ferramentas → Pessoas."
    >
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {people.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={me === n}
            onClick={() => choose(n)}
            className={cn(
              'flex cursor-pointer flex-col items-center gap-2 rounded-[20px] border px-1.5 py-3 text-center transition-colors',
              me === n ? 'border-accent bg-accent/12' : 'border-line bg-white/[0.04] hover:bg-white/[0.08]',
            )}
          >
            <div className="relative">
              <Avatar name={n} size="md" />
              {me === n && (
                <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-accent text-accent-fg">
                  <Check className="size-3" />
                </span>
              )}
            </div>
            <span className="w-full truncate text-[13px] font-extrabold">{n}</span>
          </button>
        ))}
      </div>
      {me && (
        <div className="mt-3 flex justify-center">
          <button type="button" onClick={() => choose('')} className="cursor-pointer p-2 text-sm font-bold text-muted hover:text-fg">
            Sair (não sou ninguém da lista)
          </button>
        </div>
      )}
    </Sheet>
  )
}
