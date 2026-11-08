export type ContentStatus = 'pending' | 'visible' | 'hidden' | 'deleted'
export type MediaKind = 'photo' | 'video'
export type MessageKind = 'text' | 'audio' | 'video'
export type ChallengeStatus = 'suggested' | 'active' | 'retired'

export type Photo = {
  id: string
  guest_id: string
  web_key: string
  original_key: string | null
  width: number
  height: number
  bytes: number
  kind: MediaKind
  status: ContentStatus
  caption: string | null
  taken_at: string | null
  created_at: string
  like_count: number
  moment: string | null
  challenge_id: string | null
  faces_processed: boolean
  faces_attempts: number
}

export type Guest = {
  id: string
  display_name: string
  blocked: boolean
  faces_opt_out: boolean
  created_at: string
}

export type Settings = {
  id: boolean
  moderation_enabled: boolean
  screen_paused: boolean
  screen_pinned_photo_id: string | null
  screen_slide_ms: number
  screen_show_qr: boolean
  current_moment: string | null
  faces_enabled: boolean
  updated_at: string
}

export type Like = {
  photo_id: string
  guest_id: string
  created_at: string
}

export type Challenge = {
  id: string
  title: string | null
  prompt: string
  status: ChallengeStatus
  suggested_by: string | null
  created_at: string
}

export type Message = {
  id: string
  guest_id: string
  kind: MessageKind
  body: string | null
  media_key: string | null
  duration_ms: number | null
  status: ContentStatus
  created_at: string
}

export type RoscaFinisher = {
  guest_id: string
  place: number
  finished_at: string
  delivered_at: string | null
}

/** The embedding column is revoked from `authenticated`, so it is absent here
 *  on purpose: selecting it fails rather than returning null. */
export type Face = {
  id: string
  photo_id: string
  cluster_id: string | null
  bbox: { x: number; y: number; width: number; height: number }
  score: number
  created_at: string
}

export type FaceCluster = {
  id: string
  face_count: number
  cover_face_id: string | null
  guest_id: string | null
  label: string | null
  created_at: string
}

type Empty = { [_ in never]: never }

type Table<Row, Insert, Links extends readonly unknown[] = []> = {
  Row: Row
  Insert: Insert
  Update: Partial<Row>
  Relationships: Links
}

/** Lets `faces` embed the photo its cover thumbnail is cropped from. */
type FaceToPhoto = {
  foreignKeyName: 'faces_photo_id_fkey'
  columns: ['photo_id']
  isOneToOne: false
  referencedRelation: 'photos'
  referencedColumns: ['id']
}

export type Database = {
  public: {
    Tables: {
      photos: Table<Photo, PhotoInsert>
      guests: Table<Guest, GuestInsert>
      settings: Table<Settings, Settings>
      likes: Table<Like, Omit<Like, 'created_at'>>
      challenges: Table<Challenge, ChallengeInsert>
      messages: Table<Message, MessageInsert>
      faces: Table<Face, never, [FaceToPhoto]>
      face_clusters: Table<FaceCluster, never>
      rosca_finishers: Table<RoscaFinisher, never>
    }
    Views: Empty
    Functions: {
      record_faces: { Args: { p_photo_id: string; p_faces: unknown }; Returns: number }
      note_face_failure: { Args: { p_photo_id: string }; Returns: void }
      photos_with_guest: { Args: { p_guest_id: string }; Returns: Photo[] }
      top_uploaders: { Args: { p_limit: number }; Returns: { display_name: string; photos: number }[] }
      album_stats: { Args: Record<string, never>; Returns: AlbumStats }
      guest_photo_counts: { Args: Record<string, never>; Returns: { guest_id: string; photos: number }[] }
      challenge_progress: {
        Args: Record<string, never>
        Returns: { challenge_id: string; photos: number; mine: number }[]
      }
      claim_rosca_place: {
        Args: Record<string, never>
        Returns: { place: number; finished_at: string }[]
      }
      rosca_places_taken: { Args: Record<string, never>; Returns: number }
      claim_cluster: { Args: { p_cluster_id: string; p_claim: boolean }; Returns: void }
      set_faces_opt_out: { Args: { p_on: boolean }; Returns: void }
      forget_all_faces: { Args: Record<string, never>; Returns: void }
    }
    Enums: {
      content_status: ContentStatus
      media_kind: MediaKind
      message_kind: MessageKind
      challenge_status: ChallengeStatus
    }
    CompositeTypes: Empty
  }
}

export type AlbumStats = {
  photos: number
  guests: number
  messages: number
  hearts: number
  bytes: number
  recent: number
  unprocessed: number
  photos_by_status: Partial<Record<ContentStatus, number>>
  messages_by_status: Partial<Record<ContentStatus, number>>
}

export type PhotoInsert = Omit<
  Photo,
  | 'status'
  | 'created_at'
  | 'caption'
  | 'moment'
  | 'faces_processed'
  | 'faces_attempts'
  | 'challenge_id'
  | 'like_count'
> & {
  caption?: string | null
  challenge_id?: string | null
}

export type GuestInsert = Omit<Guest, 'blocked' | 'faces_opt_out' | 'created_at'> & {
  blocked?: boolean
}

export type ChallengeInsert = Omit<Challenge, 'id' | 'created_at' | 'status' | 'title'> & {
  status?: ChallengeStatus
  title?: string | null
}

export type MessageInsert = Omit<Message, 'status' | 'created_at'> & { id: string }
