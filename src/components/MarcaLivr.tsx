/** A palavra permanece texto; o símbolo visual não é uma letra nem um controle. */
export function MarcaLivr() {
  return (
    <span className="inline-block whitespace-nowrap [vertical-align:baseline]" data-livr-inline="">
      Livr
      <svg
        aria-hidden="true"
        focusable="false"
        className="pointer-events-none ml-[.1em] inline-block h-[1em] w-[1.5em] [vertical-align:-.13em]"
        viewBox="254 19 84 56"
      >
        {/* Os traços do logotipo, recortados para proporção tipográfica. */}
        <circle cx="281" cy="47" r="24" fill="#FFC727" stroke="#141414" strokeWidth="2.5" />
        <path
          d="M270 43v8m7-16v24m8-19v14m7-10v6"
          fill="none"
          stroke="#141414"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Contorno mantém as ondas legíveis também em fundo amarelo/claro. */}
        <path
          d="M308 37q9 10 0 20M314 30q16 17 0 34M320 23q23 24 0 48"
          fill="none"
          stroke="#141414"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M308 37q9 10 0 20M314 30q16 17 0 34M320 23q23 24 0 48"
          fill="none"
          stroke="#FFC727"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

/** Usado somente nos textos editoriais estáticos, não em conteúdo autoral ou campos. */
export function TextoLivr({ texto }: { texto: string }) {
  return (
    <>
      {texto
        .split(/(\bLivr\b)/g)
        .map((trecho, i) => (trecho === 'Livr' ? <MarcaLivr key={i} /> : trecho))}
    </>
  )
}
