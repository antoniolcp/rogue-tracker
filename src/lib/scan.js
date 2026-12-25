// Cliente da leitura automática de fotos (POST /api/scan).
// Reduz as imagens no browser antes de enviar (fotos de telemóvel têm vários MB).

const ACCESS_KEY = 'lc_scan_access_code'
const MAX_SIDE = 1600 // o modelo trabalha a ~1568px no lado maior; mais é só peso
const JPEG_QUALITY = 0.86

export class ScanError extends Error {
  constructor(message, { code, status } = {}) {
    super(message)
    this.code = code
    this.status = status
  }
}

export const getAccessCode = () => {
  try {
    return localStorage.getItem(ACCESS_KEY) || ''
  } catch {
    return ''
  }
}

export const setAccessCode = (code) => {
  try {
    if (code) localStorage.setItem(ACCESS_KEY, code)
    else localStorage.removeItem(ACCESS_KEY)
  } catch {
    // sem armazenamento: o código terá de ser escrito outra vez
  }
}

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

/** Redimensiona e converte para JPEG. Se o browser não conseguir descodificar (ex.: HEIC), envia o original. */
export async function prepareImage(file) {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h)
    bitmap.close?.()
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
    if (!blob) throw new Error('toBlob falhou')
    return { data: await blobToBase64(blob), mediaType: 'image/jpeg', preview: URL.createObjectURL(blob) }
  } catch {
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
    if (!ok || file.size > 2_500_000) {
      throw new ScanError('Formato de imagem não suportado. Tira a foto em JPEG ou faz uma captura de ecrã.', { code: 'bad_image' })
    }
    return { data: await blobToBase64(file), mediaType: file.type, preview: URL.createObjectURL(file) }
  }
}

/**
 * Envia imagens para leitura.
 * kind: 'rogue' (1 imagem = 1 jogo) | 'gta' (até 6 imagens = 1 campeonato)
 */
export async function scanImages(kind, images, players = []) {
  const headers = { 'content-type': 'application/json' }
  const code = getAccessCode()
  if (code) headers['x-access-code'] = code

  let res
  try {
    res = await fetch('/api/scan', {
      method: 'POST',
      headers,
      body: JSON.stringify({ kind, images: images.map(({ data, mediaType }) => ({ data, mediaType })), players }),
    })
  } catch {
    throw new ScanError('Sem ligação à internet.', { code: 'offline' })
  }

  let body = null
  try {
    body = await res.json()
  } catch {
    // resposta sem JSON (ex.: 404 em `vite preview`, que não corre funções)
  }
  if (!res.ok) {
    const code = body?.code || (res.status === 404 ? 'not_configured' : undefined)
    throw new ScanError(body?.error || `Erro ${res.status} ao ler a imagem.`, { code, status: res.status })
  }
  return body.data
}

// ---------------------------------------------------------------------------
// Correspondência de nomes (tolerante a erros de leitura)
// ---------------------------------------------------------------------------

const clean = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '')

const distance = (a, b) => {
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[n]
}

/** Nome conhecido mais parecido, ou null se nenhum for suficientemente próximo. */
export function matchKnownName(name, known) {
  const c = clean(name)
  if (!c) return null
  const exact = known.find((k) => clean(k) === c)
  if (exact) return exact
  let best = null
  let bestScore = Infinity
  known.forEach((k) => {
    const d = distance(c, clean(k))
    if (d < bestScore) {
      bestScore = d
      best = k
    }
  })
  const tolerance = Math.max(1, Math.floor(c.length / 5)) // ~1 erro por cada 5 letras
  return bestScore <= tolerance ? best : null
}
