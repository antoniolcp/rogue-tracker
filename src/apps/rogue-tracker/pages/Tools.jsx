import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertTriangle, ArrowRight, CheckCircle2, Download, GitMerge, RefreshCw, Wrench } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader, Input, Label, PageHeader, PageSkeleton, Select, useConfirm } from '../../../components/ui'
import { useRogueData } from '../data'
import { PeopleLinks } from '../../../components/layout/PeopleLinks'
import { AdminGate } from '../../../components/layout/AdminGate'
import { battleDate, battleIssues, battleSignature, computePlayerStats } from '../utils/stats'

const FIELDS = ['totalGames', 'totalWins', 'totalRounds', 'totalDowns', 'totalDamage']

export default function ToolsPage() {
  return (
    <AdminGate>
      <Tools />
    </AdminGate>
  )
}

function Tools() {
  const { battles, players, loading } = useRogueData()
  const confirm = useConfirm()
  const [docs, setDocs] = useState(null)
  const [busy, setBusy] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const loadDocs = () =>
    import('../firebase/players')
      .then(({ getPlayers }) => getPlayers())
      .then(setDocs)
      .catch((e) => toast.error('Não foi possível ler os jogadores.', { description: e.message }))

  useEffect(() => {
    loadDocs()
  }, [])

  // Documentos `players` desatualizados face às batalhas
  const drift = useMemo(() => {
    if (!docs) return []
    const derived = new Map(computePlayerStats(battles).map((s) => [s.name, s]))
    return docs
      .map((d) => {
        const s = derived.get(d.name || d.id) || {}
        const diff = FIELDS.filter((f) => (d[f] || 0) !== (s[f] || 0))
        return diff.length ? { name: d.name || d.id, games: [d.totalGames || 0, s.totalGames || 0] } : null
      })
      .filter(Boolean)
  }, [docs, battles])

  const issues = useMemo(() => battles.map((b) => ({ b, list: battleIssues(b) })).filter((x) => x.list.length), [battles])

  const duplicates = useMemo(() => {
    const groups = new Map()
    battles.forEach((b) => {
      const k = battleSignature(b)
      groups.set(k, [...(groups.get(k) || []), b])
    })
    return [...groups.values()].filter((g) => g.length > 1)
  }, [battles])

  const names = useMemo(() => players.map((p) => p.name).sort((a, b) => a.localeCompare(b)), [players])

  if (loading) return <PageSkeleton />

  const sync = async () => {
    const ok = await confirm({
      title: 'Sincronizar estatísticas?',
      description: `Os ${docs.length} documentos de jogadores passam a ter exatamente os números calculados a partir dos ${battles.length} jogos.`,
      confirmText: 'Sincronizar',
    })
    if (!ok) return
    setBusy('sync')
    try {
      const { syncAllPlayers } = await import('../firebase/mutations')
      await syncAllPlayers(battles, docs.map((d) => d.name || d.id))
      toast.success('Estatísticas sincronizadas.')
      await loadDocs()
    } catch (e) {
      toast.error('Falhou a sincronização.', { description: e.message })
    } finally {
      setBusy('')
    }
  }

  const rename = async () => {
    const merging = names.includes(to.trim())
    const ok = await confirm({
      title: merging ? `Juntar "${from}" a "${to}"?` : `Renomear "${from}" para "${to}"?`,
      description: merging
        ? 'Todos os jogos de um passam para o outro (mesma pessoa com duas contas).'
        : 'O nome muda em todos os jogos.',
      confirmText: merging ? 'Juntar' : 'Renomear',
      danger: true,
    })
    if (!ok) return
    setBusy('rename')
    try {
      const { renamePlayer } = await import('../firebase/mutations')
      const n = await renamePlayer(from, to, battles)
      toast.success(`Feito: ${n} jogos atualizados.`)
      setFrom('')
      setTo('')
      loadDocs()
    } catch (e) {
      toast.error('Não foi possível.', { description: e.message })
    } finally {
      setBusy('')
    }
  }

  const exportJson = () => {
    const data = battles.map(({ id, createdAt, updatedAt, ...b }) => ({
      id,
      ...b,
      createdAt: battleDate({ createdAt }).toISOString(),
      updatedAt: updatedAt?.toDate ? updatedAt.toDate().toISOString() : updatedAt,
    }))
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rogue-tracker-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHeader eyebrow="Manutenção" icon={Wrench} title="Ferramentas" description="Verifica se os dados estão saudáveis e corrige o que estiver mal." />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <PeopleLinks app="rogue" tags={names} />

        <Card>
          <CardHeader icon={RefreshCw} title="Estatísticas guardadas" description="Cópia dos totais de cada jogador usada por outras apps." />
          <CardBody className="space-y-3">
            {!docs ? (
              <p className="text-sm text-muted">A verificar…</p>
            ) : drift.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-win"><CheckCircle2 className="size-4" /> Tudo certo com os {docs.length} jogadores.</p>
            ) : (
              <>
                <p className="flex items-start gap-2 text-sm text-gold">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  {drift.length} jogadores têm totais diferentes dos jogos registados (jogos apagados ou gravações a meio no passado). As páginas desta app já usam os números certos.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {drift.map((d) => (
                    <Badge key={d.name}>{d.name}: {d.games[0]} → {d.games[1]} jogos</Badge>
                  ))}
                </div>
                <Button variant="primary" onClick={sync} loading={busy === 'sync'}>Sincronizar agora</Button>
              </>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader icon={AlertTriangle} title="Jogos com problemas" description="Resultados impossíveis ou repetidos." />
          <CardBody className="space-y-2">
            {issues.length === 0 && duplicates.length === 0 && (
              <p className="flex items-center gap-2 text-sm text-win"><CheckCircle2 className="size-4" /> Nenhum problema encontrado.</p>
            )}
            {issues.map(({ b, list }) => (
              <Link key={b.id} to={`/rogue/jogos/${b.id}/editar`} className="flex items-center gap-3 rounded-2xl border border-line bg-white/[0.03] p-3 text-sm hover:bg-white/[0.06]">
                <span className="font-bold">{b.map || 'Sem mapa'}</span>
                <span className="text-muted">{battleDate(b).toLocaleDateString('pt-PT')}</span>
                <span className="min-w-0 flex-1 truncate text-gold">{list.join(', ')}</span>
                <ArrowRight className="size-4 text-muted" />
              </Link>
            ))}
            {duplicates.map((g) => (
              <div key={g[0].id} className="rounded-2xl border border-line bg-white/[0.03] p-3 text-sm">
                <span className="font-bold text-gold">Possível repetido:</span> {g[0].map} ·{' '}
                {g.map((b) => (
                  <Link key={b.id} to={`/rogue/jogos/${b.id}`} className="mr-2 underline">{battleDate(b).toLocaleDateString('pt-PT')}</Link>
                ))}
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader icon={GitMerge} title="Renomear ou juntar jogador" description="Quando alguém muda de gamertag ou joga com duas contas." />
          <CardBody className="space-y-3">
            <div>
              <Label>Jogador</Label>
              <Select value={from} onChange={(e) => setFrom(e.target.value)}>
                <option value="">Escolhe…</option>
                {names.map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
            </div>
            <div>
              <Label>Novo nome (ou jogador existente para juntar)</Label>
              <Input list="tools-names" value={to} onChange={(e) => setTo(e.target.value)} placeholder="Nome final" />
              <datalist id="tools-names">{names.filter((n) => n !== from).map((n) => <option key={n} value={n} />)}</datalist>
            </div>
            <Button variant="primary" onClick={rename} disabled={!from || !to.trim() || from === to.trim()} loading={busy === 'rename'}>
              {names.includes(to.trim()) ? 'Juntar' : 'Renomear'}
            </Button>
          </CardBody>
        </Card>

        <Card>
          <CardHeader icon={Download} title="Cópia de segurança" description="Descarrega todos os jogos num ficheiro JSON." />
          <CardBody>
            <Button variant="outline" onClick={exportJson}><Download className="size-4" /> Exportar {battles.length} jogos</Button>
          </CardBody>
        </Card>
      </div>
    </>
  )
}
