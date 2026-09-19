import { useEffect, useState } from 'react'

export function useFlash(): [boolean, () => void] {
  const [firing, setFiring] = useState(false)

  useEffect(() => {
    if (!firing) return
    const timer = window.setTimeout(() => setFiring(false), 420)
    return () => window.clearTimeout(timer)
  }, [firing])

  return [firing, () => setFiring(true)]
}

export function Flash({ firing }: { firing: boolean }) {
  return firing ? <div className="flash-burst" aria-hidden /> : null
}
