import { useState } from 'react'
import { toast } from 'sonner'
import { UserRoundCog } from 'lucide-react'
import { Card, CardBody, CardHeader } from '../ui/Card'
import { Select } from '../ui/Field'
import { linkTag, personOf, usePeople } from '../../lib/people'

/** Ferramentas → Pessoas: qual pessoa é dona de cada gamertag (partilhado por todos). */
export function PeopleLinks({ app, tags }) {
  const people = usePeople()
  const [busy, setBusy] = useState('')
  const sorted = [...tags].sort((a, b) => !!personOf(people, app, a) - !!personOf(people, app, b) || a.localeCompare(b))
  const missing = tags.filter((t) => !personOf(people, app, t)).length

  const change = async (tag, value) => {
    let person = value
    if (value === '__new') {
      person = (window.prompt(`Nome da pessoa de "${tag}"`) || '').trim().slice(0, 24)
      if (!person) return
    }
    setBusy(tag)
    try {
      await linkTag(app, tag, person)
      toast.success(person ? `${tag} → ${person}` : `${tag} sem pessoa`)
    } catch (e) {
      toast.error('Não foi possível guardar.', { description: e.message })
    } finally {
      setBusy('')
    }
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader
        icon={UserRoundCog}
        title="Pessoas"
        description={missing ? `${missing} gamertag${missing > 1 ? 's' : ''} sem pessoa — liga-os para aparecerem no perfil certo.` : 'Cada gamertag está ligado a uma pessoa.'}
      />
      <CardBody className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {sorted.map((tag) => {
          const person = personOf(people, app, tag)
          return (
            <div key={tag} className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-white/[0.03] p-2 pl-3">
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{tag}</span>
              <Select
                value={person}
                disabled={busy === tag}
                onChange={(e) => change(tag, e.target.value)}
                className={`h-9 text-[13px] ${person ? '' : 'border-gold/60'}`}
                wrapperClassName="w-40"
                aria-label={`Pessoa de ${tag}`}
              >
                <option value="">— ninguém —</option>
                {people.people.map((p) => <option key={p} value={p}>{p}</option>)}
                <option value="__new">+ Nova pessoa…</option>
              </Select>
            </div>
          )
        })}
      </CardBody>
    </Card>
  )
}
