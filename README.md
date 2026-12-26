# Los Chinelos Hub

Os jogos da malta num só sítio, instalável no telemóvel:

- **Rogue Tracker** — batalhas Strikeout 4v4 do Rogue Company: rankings, MVPs, operadores, mapas, duplas,
  rivalidades, sorteio de equipas equilibradas e recordes.
- **GTA Racing** — campeonatos de corridas, classificação por pontos (individual e por equipas) e equipas
  equilibradas por PPR.
- **Chins Olimpics** — as equipas oficiais.

O visual segue o FantasyPL e o GrindSetHub (cartões arredondados, barra de navegação em baixo no telemóvel,
"Quem és?") com uma paleta grafite neutra e cores suaves por app: Rogue vermelho-coral, GTA verde-salva e
Olimpics âmbar. As fotos (stickers) só aparecem nos cartões do Hub.

## A malta (como no GrindSET & Match)

- **"Quem és?"** — cada um escolhe o seu nome real uma vez (fica no telemóvel) e vale para o Hub inteiro.
  A lista é a mesma do GrindSET & Match / GrindSetHub, mais quem só joga Rogue/GTA; há "Outro nome".
- Cada pessoa tem os seus **gamertags** em cada jogo (ex.: Ventura = DiogoFrancxssco no Rogue e
  juveleo1979 no GTA). Os nomes reais aparecem por cima dos gamertags nos rankings, jogos e pódios, e os
  teus aparecem com **TU**.
- **Perfis** (`/perfil` e `/perfil/Nome`) — Rogue e GTA lado a lado: ranking, jogos, win rate, MVPs,
  forma recente, pontos, PPR e campeonatos.
- **Quem está online** — o contador "N online" mostra quem tem a app aberta e onde.
- **Registado por** — cada jogo e campeonato guarda quem o gravou.
- As ligações de base estão em [`src/lib/people.js`](src/lib/people.js); gamertags novos ligam-se em
  **Ferramentas → Pessoas** (fica em `hub_settings/people`, partilhado por todos).

## Foto no fim do jogo → gravado

No fim de cada jogo, carrega no botão da câmara (ao centro, em baixo) e tira uma foto ao ecrã **PLACAR** — da
TV ou uma captura de ecrã. O Claude lê as rondas, os jogadores e as estatísticas. O PLACAR não mostra o mapa
nem o nome dos operadores: o mapa escolhes tu na revisão e o operador vem do que cada jogador mais usa.

Fotos tiradas com o telemóvel na horizontal e a rotação bloqueada chegam de lado: a app roda-as sozinha e, se o
modelo disser que ainda não estão direitas, roda outra vez e volta a ler.

- se a leitura for clara, os jogadores forem conhecidos e o jogo não estiver repetido, **grava logo**
  (aparece "Anular" durante uns segundos);
- se houver dúvidas, abre a revisão com a foto ao lado, os avisos e os nomes novos destacados.

No GTA tiras até 6 fotos (uma por corrida, ou a tabela final) e a tabela de pontos aparece preenchida.

Também dá para escolher várias imagens de uma vez, arrastar ou colar (Ctrl+V). Sem IA configurada, a app
usa um OCR básico no browser (menos fiável).

### Ativar a IA (Vercel)

Em **Vercel → Project → Settings → Environment Variables**:

| Variável | Obrigatória | Para quê |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | sim | Chave da API da Anthropic (console.anthropic.com). Cada foto custa ~0,5 cêntimos. |
| `SCAN_ACCESS_CODE` | recomendada | Um código à escolha. A app pede-o uma vez por telemóvel; sem ele, qualquer pessoa com o link podia gastar a tua chave. |
| `SCAN_ALLOWED_HOSTS` | não | Domínios extra autorizados (separados por vírgulas), se usares um domínio próprio. |

Depois faz **Redeploy**. Convém também pôr um limite de gastos mensal na consola da Anthropic.

O endpoint está em [`api/scan.js`](api/scan.js) (modelo `claude-haiku-4-5`, o mais barato: ~0,5 cêntimos por foto; resposta em JSON com esquema);
os prompts e esquemas em [`api/_lib/scan-config.js`](api/_lib/scan-config.js).

## Dados

Tudo no Firestore do projeto `rogue-tracker`.

- **As batalhas (Rogue) e as corridas (GTA) são a fonte de verdade.** Todas as estatísticas dos jogadores
  são calculadas a partir delas, por isso batem sempre certo com a lista de jogos — mesmo depois de editar
  ou apagar um jogo.
- Cada gravação é **atómica** (um `writeBatch`): ou grava tudo ou nada. Os documentos `players/*` e
  `gta_players/*.stats` continuam a ser atualizados no mesmo batch, para outras apps que os leiam.
- As rivalidades ficam em `hub_settings/rivalries`, as ligações pessoa ↔ gamertag em `hub_settings/people`
  e a presença ("online") em `hub_presence/{pessoa}` — tudo partilhado por todos os telemóveis.
- A cache local do Firestore (IndexedDB) mostra os dados instantaneamente e funciona sem rede.

### Ferramentas

Cada app tem uma página **Ferramentas** (menu "Mais"):

- **Pessoas** (nas duas) — a que pessoa pertence cada gamertag.
- **Rogue** — sincronizar as estatísticas guardadas com os jogos, ver jogos com resultados impossíveis ou
  repetidos, renomear/juntar jogadores e exportar uma cópia de segurança em JSON.
- **GTA** — apagar campeonatos vazios (gravações que falharam a meio), apagar pilotos sem corridas, juntar
  pilotos repetidos e o reset total (pede para escrever APAGAR).

## Desenvolver

Precisa de Node.js 20 ou mais recente.

```bash
npm install
npm run dev
```

Abre http://localhost:5173. O `npm run dev` também serve a pasta `api/` (como a Vercel). Para a leitura por
IA em local, cria um `.env.local` com `ANTHROPIC_API_KEY=...` (ou usa um perfil `ant auth login`).

```bash
npm run build   # build de produção em dist/
npm run lint
```

## Como está feito

- React 19 + Vite, Tailwind CSS v4, Motion (animações), Radix (diálogos), Recharts (gráficos, carregados à
  parte), Sonner (avisos), React Router (cada página tem o seu endereço) e React Compiler.
- `src/apps/rogue-tracker` — páginas, `utils/stats.js` (todas as fórmulas), `firebase/mutations.js` (escritas).
- `src/apps/gta` — páginas, `utils/stats.js`, `services/mutations.js`.
- `src/components` — UI partilhada (`ui/`), esqueleto das apps (`layout/AppShell.jsx`) e gráficos (`charts/`).
- `src/lib` — rotas e prefetch, leitura de fotos (`scan.js`), pessoas e gamertags (`people.js`), "Quem és?"
  (`identity.js`), quem está online (`presence.js`) e rivalidades partilhadas.
- `src/pages/perfil` — perfis da malta (juntam os dados do Rogue e do GTA).
- `public/sw.js` + `manifest.webmanifest` — app instalável, com atalhos para "Nova batalha" e "Nova corrida".
