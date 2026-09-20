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
    plain: 'border-toile/30 text-paper',
    active: 'border-blush bg-blush text-wine',
    danger: 'border-blush/60 text-blush',
  }[tone]

  return (
    <button
      onClick={onClick}
      className={`flex min-w-[4.5rem] flex-col items-center gap-1 rounded-2xl border px-3 py-3 ${skin}`}
    >
      {icon}
      <span className="text-xs leading-tight">{label}</span>
    </button>
  )
}
