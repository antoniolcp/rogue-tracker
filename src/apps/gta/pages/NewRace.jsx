import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, m as motion } from 'motion/react';
import { toast } from 'sonner';
import { AlertTriangle, Ban, Camera, ImagePlus, Inbox, KeyRound, Minus, Plus, Save, Sparkles, Trash2, Upload, UserPlus, X } from 'lucide-react';
import { Avatar, Badge, Button, Card, Input, Label, PageHeader, useConfirm } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { matchKnownName, prepareImage, scanImages, ScanError, setAccessCode } from '../../../lib/scan';
import { useGtaData } from '../data';
import { useMePerson } from '../../../lib/identity';
import { onCapture, takeCaptures } from '../../../lib/captureQueue';
import { TEAM_COLORS } from '../utils/stats';

const sum = (arr) => arr.reduce((a, b) => a + (Number(b) || 0), 0);
const MAX_PHOTOS = 6;

export default function NewRace() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { players, races } = useGtaData();
  const by = useMePerson();

  // Linhas = pilotos, colunas = corridas
  const [rows, setRows] = useState([]); // [{ key, playerName, races: [], color }]
  const [numRaces, setNumRaces] = useState(3);
  const [name, setName] = useState('');
  const [photos, setPhotos] = useState([]); // [{ key, file, preview, prepared }]
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanInfo, setScanInfo] = useState(null); // { confidence, warnings }
  const [needCode, setNeedCode] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const keySeq = useRef(0);

  const knownNames = useMemo(() => players.map((p) => p.name), [players]);
  const [autoRead, setAutoRead] = useState(false);
  const nextKey = () => `r${keySeq.current++}`;

  const loadRows = (list, raceCount) => {
    setNumRaces(raceCount);
    setRows(
      list.map((r) => {
        const known = matchKnownName(r.name, knownNames);
        const points = Array.from({ length: raceCount }, (_, i) => Number(r.points?.[i]) || 0);
        return { key: nextKey(), playerName: known || r.name.trim(), isNew: !known, races: points, color: r.color || null };
      }),
    );
  };

  // ------------------------------------------------------------------ fotos

  const addPhotos = async (files) => {
    const list = files.filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
    if (!list.length) return;
    const room = MAX_PHOTOS - photos.length;
    if (list.length > room) toast.info(`Máximo de ${MAX_PHOTOS} fotos por campeonato.`);
    const prepared = [];
    for (const file of list.slice(0, room)) {
      try {
        const p = await prepareImage(file);
        prepared.push({ key: nextKey(), file, preview: p.preview, prepared: p });
      } catch (e) {
        toast.error(e.message);
      }
    }
    setPhotos((prev) => [...prev, ...prepared]);
  };

  const readPhotos = async () => {
    if (!photos.length) return;
    setReading(true);
    try {
      const data = await scanImages('gta', photos.map((p) => p.prepared), knownNames);
      if (!data.isRaceResults || !data.players?.length) {
        toast.error('Não encontrei resultados de corridas nestas fotos.');
        return;
      }
      const raceCount = Math.max(1, data.races || Math.max(...data.players.map((p) => p.points.length)));
      loadRows(data.players, raceCount);
      setScanInfo({ confidence: data.confidence, warnings: data.warnings || [] });
      setPhotos([]);
      toast.success(`${data.players.length} pilotos · ${raceCount} corridas lidos`);
    } catch (e) {
      if (e instanceof ScanError && e.code === 'access_code') setNeedCode(true);
      toast.error(e instanceof ScanError && e.code === 'not_configured' ? 'A leitura automática ainda não está configurada.' : 'Não foi possível ler as fotos.', {
        description: e.message,
      });
    } finally {
      setReading(false);
    }
  };

  // Fotos do botão da câmara (barra de baixo): junta e lê logo
  useEffect(() => {
    const run = async () => {
      const files = takeCaptures('gta');
      if (!files.length) return;
      await addPhotos(files);
      setAutoRead(true);
    };
    run();
    return onCapture((app) => app === 'gta' && run());
    // addPhotos usa o estado atual das fotos através do setState funcional
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autoRead || !photos.length || reading) return;
    setAutoRead(false);
    readPhotos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRead, photos.length, reading]);

  // ------------------------------------------------------------------ JSON

  const loadJSON = (data) => {
    if (!Array.isArray(data) || !data.length || !data[0].races?.length) {
      toast.error('JSON inválido: esperava [{ playerName, races: [...] }].');
      return;
    }
    loadRows(data.map((r) => ({ name: r.playerName, points: r.races, color: r.color })), data[0].races.length);
    setScanInfo(null);
    toast.success(`${data.length} pilotos carregados`);
  };

  const loadPendingJSON = async () => {
    const { default: data } = await import('../data/pending_races.json');
    loadJSON(data);
  };

  const loadJSONFile = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    file.text().then((t) => {
      try {
        loadJSON(JSON.parse(t));
      } catch (err) {
        toast.error('Erro ao ler o ficheiro JSON.', { description: err.message });
      }
    });
  };

  // ------------------------------------------------------------------ grelha

  const updateRow = (key, patch) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const updatePoints = (key, idx, value) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, races: r.races.map((p, i) => (i === idx ? Math.max(0, parseInt(value) || 0) : p)) } : r)));

  const setRaceCount = (n) => {
    const count = Math.max(1, Math.min(20, n));
    setNumRaces(count);
    setRows((prev) => prev.map((r) => ({ ...r, races: Array.from({ length: count }, (_, i) => r.races[i] || 0) })));
  };

  const addRow = (value) => {
    const playerName = value.trim();
    if (!playerName) return;
    if (rows.some((r) => r.playerName.toLowerCase() === playerName.toLowerCase())) return toast.error('Esse piloto já está na tabela.');
    const known = matchKnownName(playerName, knownNames);
    setRows((prev) => [...prev, { key: nextKey(), playerName: known || playerName, isNew: !known, races: Array(numRaces).fill(0), color: null }]);
  };

  const clearAll = async () => {
    const ok = await confirm({ title: 'Limpar tudo?', description: 'Perdes os resultados que ainda não gravaste.', confirmText: 'Limpar', danger: true });
    if (!ok) return;
    setRows([]);
    setName('');
    setNumRaces(3);
    setScanInfo(null);
  };

  const save = async () => {
    if (!rows.length) return;
    const names = rows.map((r) => r.playerName.trim().toLowerCase());
    if (names.some((n) => !n)) return toast.error('Há pilotos sem nome.');
    if (new Set(names).size !== names.length) return toast.error('Há pilotos repetidos.');
    setSaving(true);
    try {
      const { saveChampionship, deleteChampionship } = await import('../services/mutations');
      const id = await saveChampionship({ name, rows, numRaces, by }, players, races);
      toast.success('Campeonato guardado!', {
        duration: 9000,
        action: {
          label: 'Anular',
          onClick: () =>
            deleteChampionship(id, races)
              .then(() => {
                toast('Campeonato anulado.');
                navigate('/gta/campeonatos');
              })
              .catch((e) => toast.error('Não foi possível anular.', { description: e.message })),
        },
      });
      navigate(`/gta/campeonatos/${id}`);
    } catch (error) {
      console.error('Erro ao guardar campeonato:', error);
      toast.error('Erro ao guardar. Nada foi gravado.', { description: error.message });
    } finally {
      setSaving(false);
    }
  };

  const ranked = [...rows].map((r) => ({ key: r.key, total: sum(r.races) })).sort((a, b) => b.total - a.total);
  const position = new Map(ranked.map((r, i) => [r.key, i + 1]));
  const suggestions = knownNames.filter((n) => !rows.some((r) => r.playerName === n)).sort((a, b) => a.localeCompare(b));

  return (
    <>
      <PageHeader
        backTo="/gta"
        backLabel="GTA"
        eyebrow="Novo campeonato"
        title="Nova corrida"
        description="Mal acabe, tira uma foto ao monitor (a tabela final ou uma por corrida). A app lê os pontos; confirmas e gravas."
      />

      <AnimatePresence mode="wait">
        {!rows.length ? (
          <motion.div key="import" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <Card className="relative overflow-hidden p-6">
              <div className="absolute -top-20 -right-16 size-56 rounded-full opacity-25 blur-3xl" style={{ background: 'var(--accent)' }} />
              <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
                <button
                  type="button"
                  onClick={() => document.getElementById('gta-camera')?.click()}
                  className="grid size-20 shrink-0 cursor-pointer place-items-center rounded-[26px] bg-accent text-accent-fg shadow-[0_14px_40px_-10px_var(--accent)] transition-transform active:scale-95"
                  aria-label="Tirar foto dos resultados"
                >
                  <Camera className="size-9" />
                </button>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-extrabold tracking-tight">Fotos dos resultados</h2>
                  <p className="mt-1 text-sm text-muted">Até {MAX_PHOTOS} fotos, pela ordem das corridas. Podes tirar várias seguidas.</p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                    <Button variant="outline" size="sm" onClick={() => document.getElementById('gta-gallery')?.click()}>
                      <ImagePlus className="size-4" /> Escolher imagens
                    </Button>
                  </div>
                </div>
              </div>
              <input id="gta-camera" type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { addPhotos([...e.target.files]); e.target.value = ''; }} />
              <input id="gta-gallery" type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addPhotos([...e.target.files]); e.target.value = ''; }} />

              {photos.length > 0 && (
                <div className="relative mt-5 border-t border-line pt-5">
                  <div className="flex flex-wrap gap-3">
                    {photos.map((p, i) => (
                      <div key={p.key} className="relative">
                        <img src={p.preview} alt={`Foto ${i + 1}`} className="h-24 w-32 rounded-2xl object-cover ring-1 ring-line" />
                        <span className="absolute top-1.5 left-1.5 rounded-lg bg-black/70 px-1.5 text-xs font-bold">C{i + 1}</span>
                        <button
                          type="button"
                          onClick={() => setPhotos((prev) => prev.filter((x) => x.key !== p.key))}
                          className="absolute -top-2 -right-2 grid size-6 cursor-pointer place-items-center rounded-full bg-surface-3 ring-1 ring-line-strong"
                          aria-label="Remover foto"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <Button variant="primary" className="mt-4" onClick={readPhotos} loading={reading}>
                    {!reading && <Sparkles className="size-4" />}
                    {reading ? 'A ler as fotos…' : `Ler ${photos.length} foto${photos.length > 1 ? 's' : ''}`}
                  </Button>
                </div>
              )}
            </Card>

            <AnimatePresence>
              {needCode && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <Label htmlFor="code"><KeyRound className="mr-1 inline size-3" />Código de acesso da malta</Label>
                      <Input id="code" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} />
                    </div>
                    <Button
                      variant="primary"
                      disabled={!codeInput.trim()}
                      onClick={() => {
                        setAccessCode(codeInput.trim());
                        setNeedCode(false);
                        toast.success('Código guardado. Lê as fotos outra vez.');
                      }}
                    >
                      Guardar código
                    </Button>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ImportCard icon={Upload} title="Ficheiro JSON" desc="[{ playerName, races: […], color? }]" input={<input type="file" onChange={loadJSONFile} hidden accept=".json" />} />
              <ImportCard icon={Inbox} title="Dados pendentes" desc="pending_races.json do projeto" onClick={loadPendingJSON} />
              <ImportCard icon={UserPlus} title="À mão" desc="Escreve os pilotos e os pontos" onClick={() => setRows([{ key: nextKey(), playerName: '', races: Array(3).fill(0), color: null }])} />
            </div>
          </motion.div>
        ) : (
          <motion.div key="grid" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
            {scanInfo && (
              <Card className="flex flex-wrap items-center gap-2 p-4">
                <Badge tone="accent"><Sparkles className="size-3" /> Lido da foto</Badge>
                <Badge tone={scanInfo.confidence === 'high' ? 'win' : scanInfo.confidence === 'medium' ? 'gold' : 'loss'}>
                  confiança {scanInfo.confidence === 'high' ? 'alta' : scanInfo.confidence === 'medium' ? 'média' : 'baixa'}
                </Badge>
                <span className="text-sm text-muted">Confirma os pontos antes de gravar.</span>
                {scanInfo.warnings.map((w, i) => (
                  <p key={i} className="flex w-full items-start gap-2 text-sm text-gold"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {w}</p>
                ))}
              </Card>
            )}

            <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label htmlFor="champ">Nome do campeonato</Label>
                <Input id="champ" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Jamais, Temporada 2026…" />
              </div>
              <div>
                <Label>Corridas</Label>
                <div className="flex items-center rounded-2xl border border-line-strong bg-surface-2">
                  <button type="button" aria-label="Menos corridas" onClick={() => setRaceCount(numRaces - 1)} className="grid size-10 cursor-pointer place-items-center text-muted hover:text-fg"><Minus className="size-4" /></button>
                  <span className="w-8 text-center font-display text-lg font-extrabold tabular">{numRaces}</span>
                  <button type="button" aria-label="Mais corridas" onClick={() => setRaceCount(numRaces + 1)} className="grid size-10 cursor-pointer place-items-center text-muted hover:text-fg"><Plus className="size-4" /></button>
                </div>
              </div>
            </Card>

            <div className="scrollbar-thin overflow-x-auto rounded-[24px] border border-line bg-surface">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-white/[0.03] text-[11px] tracking-wider text-muted uppercase">
                    <th className="px-3 py-2.5 text-left font-bold">#</th>
                    <th className="px-3 py-2.5 text-left font-bold">Piloto</th>
                    <th className="px-3 py-2.5 text-left font-bold">Equipa</th>
                    {Array.from({ length: numRaces }).map((_, i) => <th key={i} className="px-1 py-2.5 text-center font-bold">C{i + 1}</th>)}
                    <th className="px-3 py-2.5 text-right font-bold text-accent">Total</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key} className="border-b border-line last:border-0" style={row.color ? { boxShadow: `inset 3px 0 0 ${row.color === '#000000' ? '#9ca3af' : row.color}` } : undefined}>
                      <td className="px-3 py-2.5 text-xs text-muted tabular">{position.get(row.key)}º</td>
                      <td className="px-3 py-2.5">
                        <div className="flex min-w-[12rem] items-center gap-2">
                          <Avatar name={row.playerName || '?'} size="sm" />
                          <Input
                            list="gta-known-players"
                            value={row.playerName}
                            onChange={(e) => updateRow(row.key, { playerName: e.target.value })}
                            onBlur={(e) => {
                              const known = matchKnownName(e.target.value, knownNames);
                              updateRow(row.key, { playerName: known || e.target.value.trim(), isNew: !known });
                            }}
                            placeholder="Gamertag"
                            className={cn('h-9 border-transparent bg-transparent px-2 font-bold hover:border-line-strong', row.isNew && row.playerName && 'border-gold/50')}
                            aria-label="Piloto"
                          />
                          {row.isNew && row.playerName && <Badge tone="gold">novo</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex w-[8.75rem] flex-wrap gap-1">
                          <button
                            type="button"
                            title="Sem equipa"
                            onClick={() => updateRow(row.key, { color: null })}
                            className={cn('grid size-[18px] cursor-pointer place-items-center rounded-full bg-white/10 text-muted', !row.color && 'ring-2 ring-fg ring-offset-2 ring-offset-surface')}
                          >
                            <Ban className="size-3" />
                          </button>
                          {TEAM_COLORS.map((c) => (
                            <button
                              key={c.value}
                              type="button"
                              title={c.label}
                              onClick={() => updateRow(row.key, { color: c.value })}
                              className={cn('size-[18px] cursor-pointer rounded-full ring-1 ring-white/20 transition-transform hover:scale-110', row.color === c.value && 'ring-2 ring-fg ring-offset-2 ring-offset-surface')}
                              style={{ background: c.value }}
                            />
                          ))}
                        </div>
                      </td>
                      {row.races.map((points, i) => (
                        <td key={i} className="px-1 py-2.5 text-center">
                          <Input type="number" inputMode="numeric" min="0" value={points} onFocus={(e) => e.target.select()} onChange={(e) => updatePoints(row.key, i, e.target.value)} className="mx-auto h-10 w-14 px-1 text-center tabular" aria-label={`Corrida ${i + 1}`} />
                        </td>
                      ))}
                      <td className="px-3 py-2.5 text-right font-display text-lg font-extrabold text-accent tabular">{sum(row.races)}</td>
                      <td className="pr-3">
                        <Button variant="ghost" size="icon-sm" title="Remover piloto" onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}><X className="size-3.5" /></Button>
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td />
                    <td className="px-3 py-2.5" colSpan={numRaces + 4}>
                      <Input
                        list="gta-known-players"
                        placeholder="+ Adicionar piloto (Enter)"
                        className="h-9 max-w-xs border-transparent bg-transparent hover:border-line-strong"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            addRow(e.currentTarget.value);
                            e.currentTarget.value = '';
                          }
                        }}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <datalist id="gta-known-players">{suggestions.map((n) => <option key={n} value={n} />)}</datalist>

            <div className="sticky bottom-28 z-20 flex flex-wrap items-center gap-2 rounded-[24px] border border-line-strong bg-surface/95 p-3 shadow-2xl backdrop-blur-xl md:bottom-4">
              <Button variant="ghost" onClick={clearAll} disabled={saving}><Trash2 className="size-4" /> Limpar</Button>
              <div className="ml-auto flex gap-2">
                <Button variant="ghost" onClick={() => navigate('/gta')} disabled={saving}>Cancelar</Button>
                <Button variant="primary" onClick={save} loading={saving}>
                  {!saving && <Save className="size-4" />}
                  {saving ? 'A guardar…' : `Guardar (${numRaces} corridas)`}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ImportCard({ icon: Icon, title, desc, input, onClick }) {
  const Comp = input ? 'label' : 'button';
  return (
    <Comp
      type={input ? undefined : 'button'}
      onClick={onClick}
      className="group flex cursor-pointer items-center gap-4 rounded-[24px] border border-line bg-surface p-4 text-left transition-all hover:-translate-y-0.5 hover:border-line-strong"
    >
      <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent/12 text-accent ring-1 ring-accent/25">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <div className="font-display font-bold">{title}</div>
        <div className="truncate text-xs text-muted">{desc}</div>
      </div>
      {input}
    </Comp>
  );
}
