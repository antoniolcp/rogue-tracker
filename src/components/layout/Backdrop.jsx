/**
 * Fundo ambiente fixo, como no GrindSetHub: manchas de cor suaves (roxo, a cor da app e azul)
 * por cima do azul-noite. Só radial-gradients estáticos — custo de pintura praticamente zero.
 */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            // mesmas posições/tamanhos das manchas do GrindSetHub
            'radial-gradient(17rem 17rem at 7rem 7rem, rgb(124 58 237 / 0.42), transparent),' +
            'radial-gradient(16rem 16rem at calc(100% - 4rem) calc(33% + 16rem), color-mix(in oklab, var(--accent) 30%, transparent), transparent),' +
            'radial-gradient(15rem 15rem at 9rem calc(100% - 3rem), rgb(219 39 119 / 0.22), transparent)',
        }}
      />
    </div>
  )
}
