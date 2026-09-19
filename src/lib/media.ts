import { event } from '../../event.config'

export function mediaUrl(key: string): string {
  return `${event.mediaBaseUrl}/${key}`
}
