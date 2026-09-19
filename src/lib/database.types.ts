export type PhotoStatus = 'pending' | 'visible' | 'hidden' | 'deleted'
export type MediaKind = 'photo' | 'video'

export type Photo = {
  id: string
  guest_id: string
  web_key: string
  original_key: string | null
  width: number
  height: number
  bytes: number
  kind: MediaKind
  status: PhotoStatus
  caption: string | null
  taken_at: string | null
  created_at: string
}

export type Guest = {
  id: string
  display_name: string
  blocked: boolean
  created_at: string
}

export type Settings = {
  id: boolean
  moderation_enabled: boolean
  screen_paused: boolean
  screen_pinned_photo_id: string | null
  screen_slide_ms: number
  screen_show_qr: boolean
  updated_at: string
}

type Empty = { [_ in never]: never }

export type Database = {
  public: {
    Tables: {
      photos: { Row: Photo; Insert: PhotoInsert; Update: Partial<Photo>; Relationships: [] }
      guests: { Row: Guest; Insert: GuestInsert; Update: Partial<Guest>; Relationships: [] }
      settings: { Row: Settings; Insert: Settings; Update: Partial<Settings>; Relationships: [] }
    }
    Views: Empty
    Functions: Empty
    Enums: { photo_status: PhotoStatus; media_kind: MediaKind }
    CompositeTypes: Empty
  }
}

export type PhotoInsert = Omit<Photo, 'status' | 'created_at' | 'caption'> & {
  caption?: string | null
}

export type GuestInsert = Omit<Guest, 'blocked' | 'created_at'> & {
  blocked?: boolean
}
