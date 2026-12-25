// Fotos tiradas pelo botão da câmara da barra de baixo: ficam aqui até a página
// "Nova batalha" / "Nova corrida" as processar (mesmo que ainda esteja a carregar).

const queues = { rogue: [], gta: [] }
const listeners = new Set()

export function pushCapture(app, files) {
  if (!queues[app] || !files.length) return
  queues[app].push(...files)
  listeners.forEach((l) => l(app))
}

export function takeCaptures(app) {
  const files = queues[app] || []
  queues[app] = []
  return files
}

/** Avisa quando chegam fotos novas. Devolve a função para deixar de ouvir. */
export function onCapture(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
