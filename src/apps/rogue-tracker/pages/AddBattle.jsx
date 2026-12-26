import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, m as motion } from 'motion/react';
import { toast } from 'sonner';
import {
  AlertTriangle, Camera, Check, FileJson, ImagePlus, KeyRound, Loader2, MapPin, Minus, Plus, Save, Sparkles, Trash2,
  Trophy, UserPlus, X,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, Input, Label, PageHeader, PageSkeleton, Select, useConfirm } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { matchKnownName, prepareImage, readPhotos, ScanError, setAccessCode } from '../../../lib/scan';
import { useMePerson } from '../../../lib/identity';
import { onCapture, takeCaptures } from '../../../lib/captureQueue';
import { MAPS, OPERATORS } from '../constants';
import { useRogueData } from '../data';
import { battleDate, findDuplicateBattle, validateBattle } from '../utils/stats';
import { attachFaces, saveFaces } from '../utils/faces';

const STAT_FIELDS = [
  { key: 'elims', label: 'Elims', short: 'K' },
  { key: 'downs', label: 'Downs', short: 'D' },
  { key: 'assists', label: 'Assists', short: 'A' },
  { key: 'revives', label: 'Revives', short: 'R' },
  { key: 'damage', label: 'Damage', short: 'DMG' },
  { key: 'captures', label: 'Captures', short: 'CP' },
];

const EMPTY = { map: '', team1: [], team2: [], team1Rounds: 0, team2Rounds: 0 };
const AUTOSAVE_KEY = 'lc_rogue_autosave';
const newId = () => `player_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;

const readAutosave = () => {
  try {
    return localStorage.getItem(AUTOSAVE_KEY) !== '0';
  } catch {
    return true;
  }
};

export default function AddBattle() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { id: editId } = useParams();
  const [params] = useSearchParams();
  const { battles, players, loading } = useRogueData();
  const by = useMePerson();

  const [formData, setFormData] = useState(EMPTY);
  const [pending, setPending] = useState([]); // leituras à espera de revisão: [{ data, meta }]
  const [scans, setScans] = useState([]); // leituras em curso: [{ key, preview }]
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [autoSave, setAutoSave] = useState(readAutosave);
  const [needCode, setNeedCode] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [errors, setErrors] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [manual, setManual] = useState(false);
  const cameraRef = useRef(null);
  const editLoaded = useRef(false);

  const knownNames = useMemo(() => players.map((p) => p.name), [players]);
  // Acrescenta à fila de revisão; se for a primeira, carrega-a no formulário
  const pendingRef = useRef(0);
  useEffect(() => {
    pendingRef.current = pending.length;
  }, [pending.length]);
  const enqueue = useCallback((items) => {
    if (pendingRef.current === 0 && items.length) setFormData(items[0].data);
    pendingRef.current += items.length;
    setPending((prev) => [...prev, ...items]);
  }, []);
  const editing = editId ? battles.find((b) => b.id === editId) : null;
  const current = pending[0] || null;

  // Operador mais usado por jogador (para preencher quando a foto não o mostra)
  const favoriteOps = useMemo(() => Object.fromEntries(players.map((p) => [p.name, p.favoriteOperator || p.lastOperator || ''])), [players]);

  // Modo edição: carrega o jogo uma vez
  useEffect(() => {
    if (!editing || editLoaded.current) return;
    editLoaded.current = true;
    setFormData({
      map: editing.map || '',
      team1: (editing.team1 || []).map((p) => ({ ...p, id: p.id || newId() })),
      team2: (editing.team2 || []).map((p) => ({ ...p, id: p.id || newId() })),
      team1Rounds: editing.team1Rounds || 0,
      team2Rounds: editing.team2Rounds || 0,
    });
  }, [editing]);

  const toggleAutoSave = () => {
    setAutoSave((v) => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, v ? '0' : '1');
      } catch {
        // sem armazenamento
      }
      return !v;
    });
  };

  // ------------------------------------------------------------------ formulário

  const updatePlayer = (team, playerId, field, value) => {
    setFormData((prev) => ({ ...prev, [team]: prev[team].map((p) => (p.id === playerId ? { ...p, [field]: value } : p)) }));
  };

  const addPlayerToTeam = (team, rawName) => {
    const name = rawName.trim();
    if (!name) return;
    const all = [...formData.team1, ...formData.team2];
    if (all.some((p) => p.name.toLowerCase() === name.toLowerCase())) return toast.error('Este jogador já está numa equipa!');
    if (formData[team].length >= 4) return toast.error('Esta equipa já tem 4 jogadores!');
    const known = matchKnownName(name, knownNames) || name;
    setFormData((prev) => ({
      ...prev,
      [team]: [...prev[team], { id: newId(), name: known, operator: favoriteOps[known] || '', elims: 0, downs: 0, assists: 0, revives: 0, damage: 0, captures: 0 }],
    }));
  };

  const removePlayer = (team, playerId) => setFormData((prev) => ({ ...prev, [team]: prev[team].filter((p) => p.id !== playerId) }));

  const updateRounds = (key, value) => setFormData((prev) => ({ ...prev, [key]: Math.max(0, Math.min(3, parseInt(value) || 0)) }));

  const swapTeams = () =>
    setFormData((prev) => ({ ...prev, team1: prev.team2, team2: prev.team1, team1Rounds: prev.team2Rounds, team2Rounds: prev.team1Rounds }));

  const winner = formData.team1Rounds >= 3 ? 'team1' : formData.team2Rounds >= 3 ? 'team2' : null;

  // ------------------------------------------------------------------ leitura da foto

  /** Resultado da leitura → dados do formulário (nomes corrigidos para os conhecidos). */
  const toFormData = useCallback(
    (scan) => {
      const team = (list) =>
        (list || []).slice(0, 4).map((p) => {
          const known = matchKnownName(p.name, knownNames);
          const name = known || (p.name || '').trim();
          return {
            id: newId(),
            name,
            isNew: !known,
            operator: OPERATORS.includes(p.operator) ? p.operator : favoriteOps[name] || '',
            elims: p.elims || 0,
            downs: p.downs || 0,
            assists: p.assists || 0,
            revives: p.revives || 0,
            damage: p.damage || 0,
            captures: p.captures || 0,
          };
        });
      return {
        map: MAPS.includes(scan.map) ? scan.map : 'Unknown',
        team1: team(scan.team1),
        team2: team(scan.team2),
        team1Rounds: Math.max(0, Math.min(3, scan.team1Rounds || 0)),
        team2Rounds: Math.max(0, Math.min(3, scan.team2Rounds || 0)),
      };
    },
    [knownNames, favoriteOps],
  );

  const stripMeta = (data) => ({
    ...data,
    team1: data.team1.map(({ isNew: _n, face: _f, opFrom: _o, ...p }) => p),
    team2: data.team2.map(({ isNew: _n, face: _f, opFrom: _o, ...p }) => p),
  });

  /** Grava e mostra "Anular". Devolve true se gravou. */
  const persist = useCallback(
    async (data, { source, quiet = false } = {}) => {
      const { saveBattle, deleteBattle } = await import('../firebase/mutations');
      const id = await saveBattle({ ...stripMeta(data), ...(source ? { source } : {}) }, battles, { by });
      // A app aprende a carinha de cada operador com os jogos gravados (nunca bloqueia a gravação)
      saveFaces(data).catch(() => {});
      const label = `${data.map} · ${data.team1Rounds}–${data.team2Rounds}`;
      toast.success(quiet ? 'Jogo lido e gravado!' : 'Batalha guardada!', {
        description: label,
        duration: 9000,
        action: {
          label: 'Anular',
          onClick: async () => {
            try {
              // o provider ainda pode não ter recebido a batalha nova: usa a lista com ela incluída
              await deleteBattle(id, [{ id, ...stripMeta(data) }, ...battles]);
              toast('Jogo anulado.');
            } catch (e) {
              toast.error('Não foi possível anular.', { description: e.message });
            }
          },
        },
        cancel: { label: 'Ver', onClick: () => navigate(`/rogue/jogos/${id}`) },
      });
      return id;
    },
    [battles, navigate, by],
  );

  const canAutoSave = (data, scan) =>
    autoSave &&
    !editId &&
    scan.confidence === 'high' &&
    validateBattle(data).length === 0 &&
    !findDuplicateBattle(battles, data) &&
    [...data.team1, ...data.team2].every((p) => !p.isNew && (!p.face || p.opFrom === 'face')) &&
    data.map !== 'Unknown';

  const readFile = useCallback(
    async (file) => {
      const key = `${file.name}-${file.size}-${Date.now()}`;
      let prepared;
      try {
        prepared = await prepareImage(file);
      } catch (e) {
        toast.error(e.message);
        return;
      }
      setScans((s) => [...s, { key, preview: prepared.preview }]);
      try {
        let scan;
        let source = 'ai';
        try {
          const read = await readPhotos('rogue', [prepared], knownNames);
          scan = read.data;
          prepared = read.images[0]; // já direita, para a pré-visualização da revisão
        } catch (e) {
          if (!(e instanceof ScanError)) throw e;
          if (e.code === 'access_code') {
            setNeedCode(true);
            throw new Error('Precisas do código de acesso da malta para ler fotos.');
          }
          if (e.code !== 'not_configured') throw e;
          // Leitura automática não configurada: OCR no browser (menos fiável)
          toast.info('Leitura automática indisponível — a usar leitura básica (confirma os números).');
          const { recognizeImage } = await import('../utils/ocrService');
          scan = { ...(await recognizeImage(file, knownNames)), isScoreboard: true, confidence: 'low', warnings: ['Lido com OCR básico: confirma todos os valores.'] };
          source = 'ocr';
        }
        if (!scan.isScoreboard) {
          toast.error('Esta imagem não parece um scoreboard do Rogue Company.');
          return;
        }
        // Carinhas dos operadores: recorta-as e reconhece quem já tem carinhas guardadas
        const data = source === 'ai' ? await attachFaces(toFormData(scan), scan, prepared) : toFormData(scan);
        const meta = { source, confidence: scan.confidence, warnings: scan.warnings || [], preview: prepared.preview, file: file.name };

        if (canAutoSave(data, scan)) {
          await persist(data, { source, quiet: true });
          return;
        }
        enqueue([{ data, meta }]);
      } catch (e) {
        toast.error('Não foi possível ler a imagem.', { description: e.message });
      } finally {
        setScans((s) => s.filter((x) => x.key !== key));
      }
    },
    // canAutoSave depende de autoSave/battles: incluídos via persist/toFormData
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [knownNames, toFormData, persist, autoSave, battles, editId, enqueue],
  );

  const readFiles = useCallback(
    async (files) => {
      const images = files.filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
      if (!images.length) return toast.error('Escolhe imagens (foto ou captura de ecrã).');
      // 2 de cada vez para não sobrecarregar
      for (let i = 0; i < images.length; i += 2) await Promise.all(images.slice(i, i + 2).map(readFile));
    },
    [readFile],
  );

  // Fotos tiradas no botão da câmara (barra de baixo): processa assim que os dados chegarem
  useEffect(() => {
    if (loading || editId) return undefined;
    const run = () => {
      const files = takeCaptures('rogue');
      if (files.length) readFiles(files);
    };
    run();
    return onCapture((app) => app === 'rogue' && run());
  }, [loading, editId, readFiles]);

  // Colar imagens (Ctrl+V) em qualquer altura nesta página
  useEffect(() => {
    const onPaste = (e) => {
      const files = [...(e.clipboardData?.items || [])].filter((i) => i.type.startsWith('image/')).map((i) => i.getAsFile()).filter(Boolean);
      if (files.length) readFiles(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [readFiles]);

  // Atalho do ecrã inicial (?foto=1): destaca o botão da câmara
  useEffect(() => {
    if (params.get('foto')) cameraRef.current?.focus();
  }, [params]);

  const saveCode = () => {
    setAccessCode(codeInput.trim());
    setNeedCode(false);
    setCodeInput('');
    toast.success('Código guardado. Tenta ler a foto outra vez.');
  };

  // ------------------------------------------------------------------ gravar

  const nextPending = () => {
    const rest = pending.slice(1);
    setPending(rest);
    setErrors([]);
    setFormData(rest[0]?.data || EMPTY);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problems = validateBattle(formData);
    setErrors(problems);
    if (problems.length) return toast.error(problems[0]);

    const dup = findDuplicateBattle(battles, formData, editId);
    if (dup) {
      const ok = await confirm({
        title: 'Este jogo parece repetido',
        description: `Já existe um jogo igual (${dup.map}, ${battleDate(dup).toLocaleDateString('pt-PT')}). Gravar mesmo assim?`,
        confirmText: 'Gravar mesmo assim',
      });
      if (!ok) return;
    }

    setIsSubmitting(true);
    try {
      if (editId) {
        const { updateBattle } = await import('../firebase/mutations');
        await updateBattle(editId, stripMeta(formData), battles, { by });
        toast.success('Jogo atualizado!');
        navigate(`/rogue/jogos/${editId}`);
        return;
      }
      await persist(formData, { source: current?.meta.source || 'manual' });
      if (pending.length) nextPending();
      else {
        setFormData(EMPTY);
        setErrors([]);
      }
    } catch (error) {
      console.error('Erro ao gravar batalha:', error);
      toast.error('Erro ao gravar. Tenta novamente.', { description: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: 'Apagar este jogo?',
      description: 'As estatísticas de todos os jogadores são recalculadas sem ele.',
      confirmText: 'Apagar',
      danger: true,
    });
    if (!ok) return;
    const { deleteBattle, restoreBattle } = await import('../firebase/mutations');
    const old = await deleteBattle(editId, battles);
    toast.success('Jogo apagado.', {
      action: { label: 'Anular', onClick: () => restoreBattle(old, battles).then(() => toast('Jogo reposto.')) },
    });
    navigate('/rogue/jogos');
  };

  const handleLoadPendingJson = async () => {
    const { default: data } = await import('../data/pending_battles.json');
    if (!data?.length) return toast.info('O ficheiro pending_battles.json está vazio.');
    const fresh = data.filter((b) => !findDuplicateBattle(battles, b));
    const skipped = data.length - fresh.length;
    if (!fresh.length) return toast.info(`As ${skipped} batalhas do ficheiro já estão gravadas.`);
    const items = fresh.map((b, i) => ({
      data: toFormData(b),
      meta: { source: 'json', confidence: 'high', warnings: [], file: b.originalFile || `JSON #${i + 1}` },
    }));
    enqueue(items);
    toast.success(`${fresh.length} batalhas para validar`, { description: skipped ? `${skipped} ignoradas (já gravadas)` : undefined });
  };

  // ------------------------------------------------------------------ render

  if (editId && loading) return <PageSkeleton />;
  if (editId && !loading && !editing) {
    return <p className="py-20 text-center text-muted">Jogo não encontrado.</p>;
  }

  const takenNames = new Set([...formData.team1, ...formData.team2].map((p) => p.name));
  const suggestions = knownNames.filter((n) => !takenNames.has(n)).sort((a, b) => a.localeCompare(b));
  const hasForm = formData.team1.length + formData.team2.length > 0 || formData.map;

  return (
    <>
      <PageHeader
        backTo={editId ? `/rogue/jogos/${editId}` : '/rogue'}
        backLabel={editId ? 'Voltar ao jogo' : 'Rogue Tracker'}
        eyebrow={editId ? 'Editar' : current ? `A rever · ${pending.length} na fila` : 'Nova partida'}
        title={editId ? 'Editar jogo' : 'Nova batalha'}
        description={editId ? 'Corrige o que estiver mal. As estatísticas são recalculadas.' : 'Mal acabe o jogo, tira uma foto ao monitor — a app lê tudo e grava.'}
      />

      {!editId && (
        <section className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto]">
          {/* Captura */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              readFiles([...e.dataTransfer.files]);
            }}
            className={cn(
              'relative flex flex-col items-center gap-5 overflow-hidden rounded-[28px] border p-6 text-center transition-all sm:flex-row sm:text-left',
              dragging ? 'border-accent bg-accent/10' : 'border-line bg-surface',
            )}
          >
            <button
              ref={cameraRef}
              type="button"
              onClick={() => document.getElementById('scan-camera')?.click()}
              className="relative grid size-20 shrink-0 cursor-pointer place-items-center rounded-[26px] bg-accent text-accent-fg ring-accent/40 transition-transform focus:ring-4 active:scale-95"
              aria-label="Tirar foto do scoreboard"
            >
              <Camera className="size-9" />
            </button>
            <div className="relative min-w-0 flex-1">
              <h2 className="font-display text-xl font-extrabold tracking-tight">Tirar foto do fim do jogo</h2>
              <p className="mt-1 text-sm text-muted">
                Aponta ao monitor com o scoreboard. A app lê tudo e grava sozinha.
                <span className="hidden md:inline"> Também podes arrastar ou colar (Ctrl+V) capturas de ecrã.</span>
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById('scan-gallery')?.click()}>
                  <ImagePlus className="size-4" /> Escolher imagens
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={handleLoadPendingJson}>
                  <FileJson className="size-4" /> JSON pendente
                </Button>
              </div>
            </div>
            <input id="scan-camera" type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { readFiles([...e.target.files]); e.target.value = ''; }} />
            <input id="scan-gallery" type="file" accept="image/*" multiple className="hidden" onChange={(e) => { readFiles([...e.target.files]); e.target.value = ''; }} />
          </div>

          {/* Gravar logo */}
          <button
            type="button"
            role="switch"
            aria-checked={autoSave}
            onClick={toggleAutoSave}
            className="flex cursor-pointer items-center gap-4 rounded-[28px] border border-line bg-surface p-5 text-left lg:w-72"
          >
            <span className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', autoSave ? 'bg-accent' : 'bg-white/15')}>
              <span className={cn('absolute top-1 size-5 rounded-full bg-white shadow transition-all', autoSave ? 'left-6' : 'left-1')} />
            </span>
            <span>
              <span className="flex items-center gap-1.5 font-display font-bold">
                <Sparkles className="size-4 text-accent" /> Gravar logo
              </span>
              <span className="mt-0.5 block text-xs text-muted">
                Se a leitura for clara e os jogadores conhecidos, grava sem perguntar (podes anular).
              </span>
            </span>
          </button>
        </section>
      )}

      {/* Código de acesso */}
      <AnimatePresence>
        {needCode && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-6 overflow-hidden">
            <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label htmlFor="code"><KeyRound className="mr-1 inline size-3" />Código de acesso da malta</Label>
                <Input id="code" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} placeholder="Pede-o a quem gere a app" />
              </div>
              <Button variant="primary" onClick={saveCode} disabled={!codeInput.trim()}>Guardar código</Button>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Leituras em curso */}
      {scans.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-3">
          {scans.map((s) => (
            <div key={s.key} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2 pr-4">
              <img src={s.preview} alt="" className="size-14 rounded-xl object-cover" />
              <div>
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Loader2 className="size-4 animate-spin text-accent" /> A ler o scoreboard…
                </div>
                <div className="text-xs text-muted">Demora uns segundos</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Revisão da leitura */}
      {current && (
        <Card className="mb-6 overflow-hidden">
          <div className="flex flex-col gap-4 p-5 md:flex-row">
            {current.meta.preview && (
              <button type="button" onClick={() => setPreviewOpen((v) => !v)} className="shrink-0 cursor-zoom-in">
                <img src={current.meta.preview} alt="Foto lida" className={cn('rounded-2xl object-cover transition-all', previewOpen ? 'w-full md:w-[34rem]' : 'h-28 w-44')} />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">
                  <Sparkles className="size-3" />
                  {current.meta.source === 'ai' ? 'Lido da foto' : current.meta.source === 'ocr' ? 'Leitura básica' : 'Importado'}
                </Badge>
                {current.meta.source !== 'json' && (
                  <Badge tone={current.meta.confidence === 'high' ? 'win' : current.meta.confidence === 'medium' ? 'gold' : 'loss'}>
                    confiança {current.meta.confidence === 'high' ? 'alta' : current.meta.confidence === 'medium' ? 'média' : 'baixa'}
                  </Badge>
                )}
                {pending.length > 1 && <Badge>{pending.length - 1} a seguir</Badge>}
              </div>
              <p className="mt-2 text-sm text-muted">Confirma os valores com a foto e carrega em Guardar.</p>
              {[...formData.team1, ...formData.team2].some((p) => p.face && !p.opFrom) && (
                <p className="mt-1 text-sm text-gold">
                  Confirma os operadores a amarelo: a app guarda a carinha de cada um e da próxima vez reconhece-os sozinha.
                </p>
              )}
              {current.meta.warnings.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {current.meta.warnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gold">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {w}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Formulário */}
      {(hasForm || editId || current || manual) ? (
        <form onSubmit={handleSubmit} className="space-y-5">
          <Card className="flex flex-col gap-4 p-5 md:flex-row md:items-end">
            <div className="md:w-72">
              <Label htmlFor="map"><MapPin className="mr-1 inline size-3" />Mapa</Label>
              <Select id="map" value={formData.map} onChange={(e) => setFormData((prev) => ({ ...prev, map: e.target.value }))}>
                <option value="">Seleciona um mapa</option>
                {MAPS.map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={swapTeams} className="md:ml-auto">
              Trocar equipas
            </Button>
          </Card>

          <div className="grid gap-5 2xl:grid-cols-2">
            {['team1', 'team2'].map((team, ti) => {
              const roundsKey = `${team}Rounds`;
              const rounds = formData[roundsKey];
              const isWinner = winner === team;
              return (
                <Card key={team} className={cn('overflow-hidden', isWinner && 'border-win/40')}>
                  <div className={cn('flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4', isWinner ? 'bg-win/10' : 'bg-white/[0.02]')}>
                    <div className="flex items-center gap-3">
                      <span className="font-display text-lg font-extrabold">Equipa {ti + 1}</span>
                      <span className="text-xs text-muted tabular">{formData[team].length}/4</span>
                      {isWinner && <Badge tone="win"><Trophy className="size-3" /> Vitória</Badge>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold tracking-wide text-muted uppercase">Rondas</span>
                      <div className="flex items-center rounded-2xl border border-line-strong bg-surface-2">
                        <button type="button" aria-label="Menos" onClick={() => updateRounds(roundsKey, rounds - 1)} className="grid size-10 cursor-pointer place-items-center text-muted hover:text-fg"><Minus className="size-4" /></button>
                        <span className="w-6 text-center font-display text-xl font-extrabold tabular">{rounds}</span>
                        <button type="button" aria-label="Mais" onClick={() => updateRounds(roundsKey, rounds + 1)} className="grid size-10 cursor-pointer place-items-center text-muted hover:text-fg"><Plus className="size-4" /></button>
                      </div>
                    </div>
                  </div>

                  <div className="hidden grid-cols-[minmax(14rem,1.7fr)_minmax(7.5rem,0.9fr)_repeat(6,minmax(3.25rem,0.55fr))] gap-2 border-b border-line px-5 py-2 text-[11px] font-bold tracking-wider text-muted uppercase lg:grid">
                    <span>Jogador</span>
                    <span>Operador</span>
                    {STAT_FIELDS.map((f) => <span key={f.key} className="text-center">{f.label}</span>)}
                  </div>

                  <div className="divide-y divide-line">
                    {formData[team].map((player) => (
                      <div key={player.id} className="grid grid-cols-6 gap-2 px-5 py-3 lg:grid-cols-[minmax(14rem,1.7fr)_minmax(7.5rem,0.9fr)_repeat(6,minmax(3.25rem,0.55fr))] lg:items-center">
                        <div className="col-span-6 flex min-w-0 items-center gap-2 lg:col-span-1">
                          <Avatar name={player.name} size="sm" className={player.face ? 'overflow-hidden' : undefined}>
                            {player.face ? <img src={player.face} alt="" className="size-full object-cover" /> : undefined}
                          </Avatar>
                          <Input
                            list="rogue-known-players"
                            value={player.name}
                            onChange={(e) => updatePlayer(team, player.id, 'name', e.target.value)}
                            onBlur={(e) => {
                              const known = matchKnownName(e.target.value, knownNames);
                              updatePlayer(team, player.id, 'name', known || e.target.value.trim());
                              updatePlayer(team, player.id, 'isNew', !known);
                            }}
                            className={cn('h-9 min-w-0 flex-1 border-transparent bg-transparent px-2 font-bold hover:border-line-strong', player.isNew && 'border-gold/50')}
                            aria-label="Nome do jogador"
                          />
                          {player.isNew && <Badge tone="gold" className="shrink-0">novo</Badge>}
                          <Button type="button" variant="ghost" size="icon-sm" title="Remover" onClick={() => removePlayer(team, player.id)}>
                            <X className="size-3.5" />
                          </Button>
                        </div>
                        <Select
                          value={player.operator || ''}
                          onChange={(e) => {
                            updatePlayer(team, player.id, 'operator', e.target.value);
                            updatePlayer(team, player.id, 'opFrom', 'user');
                          }}
                          className={cn('h-9 text-[13px]', player.face && !player.opFrom && 'border-gold/60')}
                          title={player.opFrom === 'face' ? 'Reconhecido pela carinha' : undefined}
                          wrapperClassName="col-span-6 lg:col-span-1"
                          aria-label="Operador"
                        >
                          <option value="">Operador…</option>
                          {OPERATORS.map((op) => <option key={op} value={op}>{op}</option>)}
                        </Select>
                        {STAT_FIELDS.map((f) => (
                          <label key={f.key} className="col-span-2 sm:col-span-1 lg:col-span-1">
                            <span className="mb-1 block text-center text-[10px] font-bold tracking-wider text-subtle uppercase lg:hidden">{f.short}</span>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              value={player[f.key] || 0}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => updatePlayer(team, player.id, f.key, parseInt(e.target.value) || 0)}
                              className="h-10 px-1 text-center tabular"
                              aria-label={f.label}
                            />
                          </label>
                        ))}
                      </div>
                    ))}

                    {formData[team].length < 4 && (
                      <div className="flex items-center gap-2.5 px-5 py-3">
                        <div className="grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-line-strong text-subtle">
                          <UserPlus className="size-4" />
                        </div>
                        <Input
                          list="rogue-known-players"
                          placeholder="Nome do jogador… (Enter)"
                          className="h-10 max-w-xs border-transparent bg-transparent hover:border-line-strong"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addPlayerToTeam(team, e.currentTarget.value);
                              e.currentTarget.value = '';
                            }
                          }}
                          onBlur={(e) => {
                            if (e.target.value.trim()) {
                              addPlayerToTeam(team, e.target.value);
                              e.target.value = '';
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
          <datalist id="rogue-known-players">
            {suggestions.map((n) => <option key={n} value={n} />)}
          </datalist>

          {errors.length > 0 && (
            <div className="rounded-2xl border border-loss/30 bg-loss/10 p-4 text-sm text-loss">
              {errors.map((er) => <p key={er}>{er}</p>)}
            </div>
          )}

          <div className="sticky bottom-28 z-20 flex flex-wrap items-center gap-2 rounded-[24px] border border-line-strong bg-surface/95 p-3 shadow-2xl backdrop-blur-xl md:bottom-4">
            {editId ? (
              <Button type="button" variant="danger" size="sm" onClick={handleDelete}>
                <Trash2 className="size-4" /> Apagar jogo
              </Button>
            ) : (
              <Button type="button" variant="ghost" size="sm" onClick={() => { setFormData(EMPTY); setPending([]); setErrors([]); setManual(false); }}>
                Limpar
              </Button>
            )}
            <div className="ml-auto flex gap-2">
              {pending.length > 0 && (
                <Button type="button" variant="outline" onClick={nextPending} disabled={isSubmitting}>Saltar</Button>
              )}
              <Button type="submit" variant="primary" loading={isSubmitting}>
                {!isSubmitting && (editId ? <Check className="size-4" /> : <Save className="size-4" />)}
                {isSubmitting ? 'A guardar…' : editId ? 'Guardar alterações' : pending.length > 1 ? 'Guardar & próximo' : 'Guardar'}
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setManual(true)}
          className="w-full cursor-pointer rounded-[24px] border border-dashed border-line-strong p-5 text-sm font-bold text-muted hover:text-fg"
        >
          Ou preenche à mão
        </button>
      )}
    </>
  );
}
