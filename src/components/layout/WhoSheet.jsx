import { useState } from 'react'
import { Check } from 'lucide-react'
import { Sheet } from '../ui/Sheet'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Input } from '../ui/Field'
import { setMe, useMePerson } from '../../lib/identity'
import { addPerson, usePeople } from '../../lib/people'
import { cn } from '../../lib/cn'

/** "Quem és?" — igual ao GrindSET & Match: escolhe o teu nome (vale para o Hub inteiro). */
export function WhoSheet({ open, onOpenChange }) {
  const me = useMePerson()
  const { people } = usePeople()
  const [other, setOther] = useState('')

  const choose = (name) => {
    setMe(name)
    onOpenChange(false)
  }

  const submitOther = (e) => {
    e.preventDefault()
    const name = other.trim().slice(0, 24)
    if (!name) return
    addPerson(name).catch(() => {})
    setOther('')
    choose(name)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Quem és?"
      description="Assim toda a gente vê quem está online e quem registou cada resultado. Os teus jogos aparecem com TU."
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
      <form onSubmit={submitOther} className="mt-4 flex gap-2">
        <Input value={other} onChange={(e) => setOther(e.target.value)} maxLength={24} placeholder="Outro nome" autoComplete="off" />
        <Button type="submit" variant="secondary" disabled={!other.trim()}>Entrar</Button>
      </form>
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
