import { event } from '../../event.config'

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`}>
      {event.couple[0]} y {event.couple[1]}
    </span>
  )
}
