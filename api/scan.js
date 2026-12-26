// POST /api/scan — lê a foto do fim de jogo com o Claude e devolve os dados em JSON.
// Body: { kind: 'rogue' | 'gta' | 'faces', images: [{ data: base64, mediaType }], sizes: [[w, h]], players: [nomes conhecidos],
//         rotated?: true, rows?: [{ player, candidates: [operadores] }] (só 'faces') }
//
// Variáveis de ambiente (Vercel → Settings → Environment Variables):
//   ANTHROPIC_API_KEY  (obrigatória em produção)
//   SCAN_ACCESS_CODE   (opcional: código da malta pedido na app, protege contra abusos)
//   SCAN_ALLOWED_HOSTS (opcional: domínios extra autorizados, separados por vírgulas)

import Anthropic from '@anthropic-ai/sdk'
import { SCAN_KINDS } from './_lib/scan-config.js'
import { OPERATORS } from '../src/apps/rogue-tracker/constants.js'

// Modelo mais barato com visão e resposta em JSON (escolha do Tony: ~0,5 cêntimos por foto)
const MODEL = 'claude-haiku-4-5'
const MEDIA_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const MAX_IMAGE_BASE64 = 3_500_000 // ~2.6 MB por imagem (o pedido inteiro tem de caber nos 4.5 MB da Vercel)

// Limite simples por IP (best-effort: cada instância tem a sua memória)
const hits = new Map()
const RATE_WINDOW_MS = 10 * 60 * 1000
const RATE_MAX = 30

const rateLimited = (ip) => {
  const now = Date.now()
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS)
  list.push(now)
  hits.set(ip, list)
  return list.length > RATE_MAX
}

const allowedOrigin = (req) => {
  const origin = req.headers.origin
  if (!origin) return true // pedidos do mesmo site sem Origin (ex.: alguns browsers em GET)
  let host
  try {
    host = new URL(origin).host
  } catch {
    return false
  }
  const extra = (process.env.SCAN_ALLOWED_HOSTS || '').split(',').map((h) => h.trim()).filter(Boolean)
  return host === req.headers.host || host.startsWith('localhost:') || host.startsWith('127.0.0.1:') || extra.includes(host) || /^rogue-tracker[a-z0-9-]*\.vercel\.app$/.test(host)
}

let client
const getClient = () => (client ||= new Anthropic())

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' })
  if (!allowedOrigin(req)) return res.status(403).json({ error: 'Origem não autorizada.' })

  const code = process.env.SCAN_ACCESS_CODE
  if (code && req.headers['x-access-code'] !== code) {
    return res.status(401).json({ error: 'Código de acesso em falta ou errado.', code: 'access_code' })
  }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  if (rateLimited(ip)) return res.status(429).json({ error: 'Demasiadas leituras seguidas. Espera uns minutos.' })

  const { kind, images, players, rotated, sizes, rows } = req.body || {}
  const cfg = SCAN_KINDS[kind]
  if (!cfg) return res.status(400).json({ error: 'Tipo de leitura inválido.' })
  if (!Array.isArray(images) || images.length === 0 || images.length > cfg.maxImages) {
    return res.status(400).json({ error: `Envia entre 1 e ${cfg.maxImages} imagem(ns).` })
  }
  for (const img of images) {
    if (!img || typeof img.data !== 'string' || !MEDIA_TYPES.has(img.mediaType) || img.data.length > MAX_IMAGE_BASE64) {
      return res.status(400).json({ error: 'Imagem inválida ou demasiado grande.' })
    }
  }
  const known = (Array.isArray(players) ? players : [])
    .filter((n) => typeof n === 'string' && n.length > 0 && n.length <= 40)
    .slice(0, 150)
  const dims = images.map((_, i) => {
    const d = Array.isArray(sizes) ? sizes[i] : null
    return Array.isArray(d) && d.every((n) => Number.isInteger(n) && n > 0 && n <= 10000) ? d : null
  })
  const faceRows = (Array.isArray(rows) ? rows : [])
    .slice(0, 8)
    .filter((r) => r && typeof r.player === 'string' && r.player.length <= 40 && Array.isArray(r.candidates))
    .map((r) => ({ player: r.player, candidates: r.candidates.filter((c) => OPERATORS.includes(c)).slice(0, 6) }))
  if (kind === 'faces' && !faceRows.length) return res.status(400).json({ error: 'Faltam as linhas da folha.' })

  try {
    const response = await getClient().messages.create({
      model: MODEL,
      max_tokens: 8000,
      // Resposta garantidamente no formato do esquema (sem "thinking", para ficar barato e rápido)
      output_config: { format: { type: 'json_schema', schema: cfg.schema } },
      system: cfg.system,
      messages: [
        {
          role: 'user',
          content: [
            ...images.map((img) => ({ type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } })),
            { type: 'text', text: cfg.userText({ players: known, images: images.length, rotated: rotated === true, sizes: dims, rows: faceRows }) },
          ],
        },
      ],
    })

    if (response.stop_reason === 'refusal') {
      return res.status(422).json({ error: 'O modelo recusou ler esta imagem.' })
    }
    if (response.stop_reason === 'max_tokens') {
      return res.status(502).json({ error: 'A resposta ficou incompleta. Tenta outra vez.' })
    }
    const text = response.content.find((b) => b.type === 'text')?.text
    if (!text) return res.status(502).json({ error: 'Resposta vazia do modelo.' })

    let data
    try {
      data = JSON.parse(text)
    } catch {
      return res.status(502).json({ error: 'Resposta inválida do modelo.' })
    }
    return res.status(200).json({ data, model: response.model, usage: { input: response.usage?.input_tokens, output: response.usage?.output_tokens } })
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      return res.status(503).json({ error: 'Leitura por IA não configurada (ANTHROPIC_API_KEY).', code: 'not_configured' })
    }
    if (error instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: 'Limite da API atingido. Tenta daqui a pouco.' })
    }
    if (error instanceof Anthropic.BadRequestError) {
      console.error('scan bad request', error.message)
      return res.status(400).json({ error: 'A imagem não pôde ser processada.' })
    }
    if (error instanceof Anthropic.APIError) {
      console.error('scan api error', error.status, error.message)
      return res.status(502).json({ error: 'Serviço de IA indisponível. Tenta outra vez.' })
    }
    // Sem credenciais configuradas o SDK lança um AnthropicError (não APIError) antes do pedido
    if (error instanceof Anthropic.AnthropicError) {
      return res.status(503).json({ error: 'Leitura por IA não configurada (ANTHROPIC_API_KEY).', code: 'not_configured' })
    }
    console.error('scan error', error)
    return res.status(500).json({ error: 'Erro inesperado ao ler a imagem.' })
  }
}
