/** Fundo fixo grafite: só um leve realce neutro no topo (sem manchas de cor nem brilhos). */
export function Backdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
      style={{ background: 'radial-gradient(70rem 28rem at 50% -12rem, rgb(255 255 255 / 0.045), transparent 70%)' }}
    />
  )
}
