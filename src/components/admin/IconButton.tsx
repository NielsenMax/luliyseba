import type { ReactNode } from 'react'

interface Props {
  icon: ReactNode
  label: string
  onClick: () => void
  tone?: 'plain' | 'danger' | 'active'
}

/**
 * The host works this console one-handed, in the dark, while the party runs.
 * The icon carries the action and the label underneath only disambiguates it,
 * so the target stays a thumb wide however short the word is.
 */
export function IconButton({ icon, label, onClick, tone = 'plain' }: Props) {
  const skin = {
    plain: 'border-airmail/30 text-cream',
    active: 'border-cream bg-cream text-burgundy',
    danger: 'border-kraft/60 text-kraft',
  }[tone]

  return (
    <button
      onClick={onClick}
      className={`flex min-w-[4.5rem] flex-col items-center gap-1 rounded-2xl border px-3 py-3 ${skin}`}
    >
      {icon}
      <span className="postal-label text-[0.65rem] leading-tight">{label}</span>
    </button>
  )
}
