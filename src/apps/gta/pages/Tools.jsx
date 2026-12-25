import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, Flag, GitMerge, Trash2, UserX, Wrench } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader, Label, PageHeader, PageSkeleton, Select, useConfirm } from '../../../components/ui'
import { useGtaData } from '../data'
import { PeopleLinks } from '../../../components/layout/PeopleLinks'
import { AdminGate } from '../../../components/layout/AdminGate'
import { computeGtaStats, formatPlaylistDate } from '../utils/stats'

export default function GtaToolsPage() {
  return (
    <AdminGate>
      <GtaTools />
    </AdminGate>
  )
}

function GtaTools() {
  const { players, playlists, races, loading } = useGtaData()
  const confirm = useConfirm()
  const [busy, setBusy] = useState('')
  const [keep, setKeep] = useState('')
  const [drop, setDrop] = useState('')

  const stats = useMemo(() => computeGtaStats(races), [races])
  const emptyChamps = useMemo(() => playlists.filter((p) => !races.some((r) => r.playlistId === p.id)), [playlists, races])
  const unused = useMemo(() => players.filter((p) => !stats.has(p.id)), [players, stats])
  const duplicates = useMemo(() => {
    const groups = new Map()
    players.filter((p) => stats.has(p.id)).forEach((p) => {
      const k = p.name.trim().toLowerCase()
      groups.set(k, [...(groups.get(k) || []), p])
    })
    return [...groups.values()].filter((g) => g.length > 1)
  }, [players, stats])
  const active = useMemo(() => players.filter((p) => stats.has(p.id)).sort((a, b) => a.name.localeCompare(b.name)), [players, stats])

  if (loading) return <PageSkeleton />

  const run = async (key, fn, success) => {
    setBusy(key)
    try {
      const result = await fn()
      toast.success(typeof success === 'function' ? success(result) : success)
    } catch (e) {
      toast.error('Não foi possível.', { description: e.message })
    } finally {
      setBusy('')
    }
  }

  const deleteEmpty = async () => {
    const ok = await confirm({ title: `Apagar ${emptyChamps.length} campeonatos vazios?`, description: 'Não têm nenhuma corrida (gravações que falharam a meio).', confirmText: 'Apagar', danger: true })
    if (!ok) return
    run('empty', async () => {
      const { deleteChampionship } = await import('../services/mutations')
      for (const p of emptyChamps) await deleteChampionship(p.id, races)
    }, 'Campeonatos vazios apagados.')
  }

  const deleteUnused = async () => {
    const ok = await confirm({ title: `Apagar ${unused.length} pilotos sem corridas?`, description: 'Registos sem nenhum resultado (por exemplo, criados pela antiga foto simulada).', confirmText: 'Apagar', danger: true })
    if (!ok) return
    run('unused', async () => {
      const { deleteUnusedPlayers } = await import('../services/mutations')
      return deleteUnusedPlayers(unused.map((p) => p.id), races)
    }, (n) => `${n} pilotos apagados.`)
  }

  const merge = async () => {
    const k = players.find((p) => p.id === keep)
    const d = players.find((p) => p.id === drop)
    const ok = await confirm({ title: `Juntar "${d.name}" a "${k.name}"?`, description: 'As corridas de um passam para o outro e o registo duplicado é apagado.', confirmText: 'Juntar', danger: true })
    if (!ok) return
    run('merge', async () => {
      const { mergeGtaPlayers } = await import('../services/mutations')
      const n = await mergeGtaPlayers(keep, drop, players, races)
      setKeep('')
      setDrop('')
      return n
    }, (n) => `Juntos: ${n} corridas atualizadas.`)
  }

  const reset = async () => {
    const ok = await confirm({
      title: 'Apagar TODOS os dados do GTA?',
      description: 'Pilotos, campeonatos e corridas serão apagados. Esta ação é irreversível!',
      confirmText: 'Apagar tudo',
      danger: true,
      typeToConfirm: 'APAGAR',
    })
    if (!ok) return
    run('reset', async () => {
      const { gtaService } = await import('../services/gtaService')
      await gtaService.resetDatabase()
    }, 'Base de dados do GTA apagada.')
  }

  return (
    <>
      <PageHeader eyebrow="Manutenção" icon={Wrench} title="Ferramentas" description="Limpa registos vazios e junta pilotos repetidos." />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <PeopleLinks app="gta" tags={active.map((p) => p.name)} />

        <Card>
          <CardHeader icon={Flag} title="Campeonatos vazios" description="Sem nenhuma corrida gravada." />
          <CardBody className="space-y-3">
            {emptyChamps.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-win"><CheckCircle2 className="size-4" /> Nenhum.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {emptyChamps.map((p) => <Badge key={p.id}>{p.name} · {formatPlaylistDate(p.date, { day: 'numeric', month: 'short' })}</Badge>)}
                </div>
                <Button variant="danger" onClick={deleteEmpty} loading={busy === 'empty'}><Trash2 className="size-4" /> Apagar {emptyChamps.length}</Button>
              </>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader icon={UserX} title="Pilotos sem corridas" description="Não aparecem em classificação nenhuma." />
          <CardBody className="space-y-3">
            {unused.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-win"><CheckCircle2 className="size-4" /> Nenhum.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">{unused.map((p) => <Badge key={p.id}>{p.name}</Badge>)}</div>
                <Button variant="danger" onClick={deleteUnused} loading={busy === 'unused'}><Trash2 className="size-4" /> Apagar {unused.length}</Button>
              </>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader icon={GitMerge} title="Juntar pilotos" description="A mesma pessoa com dois registos." />
          <CardBody className="space-y-3">
            {duplicates.length > 0 && (
              <p className="text-sm text-gold">Nomes repetidos: {duplicates.map((g) => g[0].name).join(', ')}</p>
            )}
            <div>
              <Label>Manter</Label>
              <Select value={keep} onChange={(e) => setKeep(e.target.value)}>
                <option value="">Escolhe…</option>
                {active.map((p) => <option key={p.id} value={p.id}>{p.name} ({stats.get(p.id)?.races || 0} corridas)</option>)}
              </Select>
            </div>
            <div>
              <Label>Juntar (será apagado)</Label>
              <Select value={drop} onChange={(e) => setDrop(e.target.value)}>
                <option value="">Escolhe…</option>
                {active.filter((p) => p.id !== keep).map((p) => <option key={p.id} value={p.id}>{p.name} ({stats.get(p.id)?.races || 0} corridas)</option>)}
              </Select>
            </div>
            <Button variant="primary" onClick={merge} disabled={!keep || !drop} loading={busy === 'merge'}>Juntar</Button>
          </CardBody>
        </Card>

        <Card className="border-loss/25">
          <CardHeader icon={Trash2} title="Zona perigosa" description="Apaga todos os dados do GTA." />
          <CardBody>
            <Button variant="danger" onClick={reset} loading={busy === 'reset'}>Apagar tudo</Button>
          </CardBody>
        </Card>
      </div>
    </>
  )
}
