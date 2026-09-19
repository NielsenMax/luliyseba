/**
 * The engraved countryside vignette from the printed invitation, redrawn as
 * line art so it survives on a dark background at any size.
 */
export function ToileBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <Vignette className="absolute -right-16 -top-10 w-[26rem] opacity-[0.16] sm:w-[34rem]" />
      <Vignette className="absolute -bottom-12 -left-20 w-[24rem] -scale-x-100 opacity-[0.11] sm:w-[30rem]" />
    </div>
  )
}

function Vignette({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 300"
      fill="none"
      stroke="var(--color-toile)"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M0 232c46-14 84-6 128 2s86 10 140-4 96-14 132-4" />
      <path d="M0 250c58-10 92-2 146 6s94 6 148-6 76-10 106-4" opacity="0.6" />

      <path d="M120 226v-74h140v74" />
      <path d="M104 152 190 104l86 48" />
      <path d="M118 145h144M126 136h128M136 127h108M146 118h88" opacity="0.65" />
      <path d="M182 104v-16h16v25" />

      <path d="M144 226v-30a14 14 0 0 1 28 0v30" />
      <path d="M176 226v-30a14 14 0 0 1 28 0v30" />
      <path d="M208 226v-30a14 14 0 0 1 28 0v30" />

      <path d="M276 226v-46h46v46" />
      <path d="M268 180l31-19 31 19" />
      <path d="M290 226v-24h18v24" />

      <path d="M46 226v-34h46v34M40 192l29-18 29 18" opacity="0.8" />

      <path d="M60 226h288" />
      <path d="M78 226v-12M112 226v-12M252 226v-12M286 226v-12M320 226v-12" opacity="0.7" />

      <path d="M100 226v-96c0-22 7-38 12-38s12 16 12 38v96" opacity="0.9" />
      <path d="M106 226v-84M112 148c4 8 6 20 6 32" opacity="0.5" />

      <path d="M352 226v-90c0-20 6-34 10-34s10 14 10 34v90" opacity="0.9" />

      <path d="M332 226c-2-30-4-52-10-74" />
      <path d="M322 152c-14-12-30-14-42-6 16-2 30 2 42 6z" />
      <path d="M322 152c14-14 32-18 46-10-18 0-32 4-46 10z" />
      <path d="M322 152c-6-16-4-32 6-42-4 14-6 28-6 42z" />
      <path d="M322 152c10-14 26-20 40-18-16 4-30 10-40 18z" />
      <path d="M322 152c-12-6-26-4-36 4 12-4 25-5 36-4z" />

      <path d="M16 226c0-14 6-24 14-26 8 2 14 12 14 26" opacity="0.75" />
      <path d="M366 226c0-12 5-21 12-23 7 2 12 11 12 23" opacity="0.75" />

      <path d="M58 58c4-5 8-5 11 0M69 58c3-5 7-5 11 0" opacity="0.7" />
      <path d="M118 36c4-5 8-5 11 0M129 36c3-5 7-5 11 0" opacity="0.55" />
      <path d="M330 72c4-5 8-5 11 0M341 72c3-5 7-5 11 0" opacity="0.6" />
    </svg>
  )
}
