export type UserStatus = 'active' | 'blocked'
export type UserRole = 'user' | 'admin' | 'super_admin'

export interface User {
  id: string
  display_name: string
  email: string | null
  phone: string | null
  email_verified_at: string | null
  phone_verified_at: string | null
  real_name: string | null
  avatar_url: string | null
  status: UserStatus
  role: UserRole
  created_by_user_id: string | null
  created_at: string
  updated_at: string
}

export interface UserProfile {
  user_id: string
  gender: string | null
  birthday: string | null
  company: string | null
  occupation: string | null
  city: string | null
  address: string | null
  bio: string | null
  created_at: string
  updated_at: string
}

export interface UserDetail extends User {
  profile: UserProfile | null
}

export interface HomeWeatherForecastDay {
  date: string
  day_condition: string | null
  night_condition: string | null
  high_celsius: number | null
  low_celsius: number | null
  wind: string | null
  wind_power: string | null
}

export interface HomeWeather {
  status: 'ready' | 'missing_city'
  city: string | null
  message: string | null
  cached: boolean
  stale: boolean
  updated_at: string | null
  next_refresh_at: string | null
  refresh_after_seconds: number
  today: HomeWeatherForecastDay | null
  forecast: HomeWeatherForecastDay[]
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface VerificationCodeResponse {
  message: string
  expires_in: number
  retry_after: number
}

export interface UserListResponse {
  users: User[]
  total: number
  page: number
  size: number
}

export type AnalyticsWindowDays = 7 | 14 | 30

export interface AnalyticsSummary {
  total_users: number
  active_users: number
  knowledge_documents: number
  completed_documents: number
  published_posts: number
  total_engagements: number
}

export interface AnalyticsActivityPoint {
  date: string
  registrations: number
  posts: number
  interactions: number
  documents: number
}

export interface AnalyticsDistributionItem {
  key: string
  value: number
}

export interface AnalyticsOverview {
  generated_at: string
  window_days: number
  summary: AnalyticsSummary
  daily_activity: AnalyticsActivityPoint[]
  user_roles: AnalyticsDistributionItem[]
  knowledge_statuses: AnalyticsDistributionItem[]
}

export type DocumentStatus = 'indexing' | 'completed' | 'failed'
export type KnowledgeIngestionStatus =
  | 'pending_dispatch'
  | 'queued'
  | 'processing'
  | 'retrying'
  | 'completed'
  | 'failed'
  | 'dead_letter'

export interface KnowledgeDocument {
  id: string
  source_path: string
  filename: string
  file_type: string
  content_sha256: string
  status: DocumentStatus
  chunk_count: number
  error_message: string | null
  created_at: string
  updated_at: string
}

export type KnowledgePreviewKind = 'pdf' | 'image' | 'parsed' | 'text' | 'unsupported'

export interface KnowledgeDocumentDetail {
  id: string
  filename: string
  file_type: string
  status: DocumentStatus
  chunk_count: number
  file_size: number
  preview_kind: KnowledgePreviewKind
  error_message: string | null
  created_at: string
  updated_at: string
}

export interface KnowledgePreviewChunk {
  chunk_index: number
  content: string
  metadata: Record<string, unknown>
}

export interface KnowledgeDocumentPreview {
  document_id: string
  page: number
  page_size: number
  total: number
  items: KnowledgePreviewChunk[]
}

export interface KnowledgeOverview {
  total_documents: number
  ready_documents: number
  processing_documents: number
  failed_documents: number
  total_chunks: number
}

export interface KnowledgeIngestionJob {
  id: string
  batch_id: string | null
  user_id: string | null
  source_path: string
  filename: string
  file_type: string
  file_size: number
  content_sha256: string
  status: KnowledgeIngestionStatus
  dispatch_attempts: number
  processing_attempts: number
  document_id: string | null
  error_message: string | null
  lease_expires_at: string | null
  next_retry_at: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
}

export interface SearchHit {
  chunk_id: string
  document_id: string
  filename: string
  source_path: string
  chunk_index: number
  content: string
  metadata: Record<string, unknown>
  score: number
}

export interface SearchResponse {
  query: string
  results: SearchHit[]
}

export interface RagConversation {
  id: string
  title: string
  is_archived: boolean
  last_message_at: string
  created_at: string
  updated_at: string
}

export interface RagConversationList {
  items: RagConversation[]
  total: number
  page: number
  size: number
}

export interface RagSource {
  citation_index: number
  chunk_id: string | null
  document_id: string | null
  filename: string
  source_path: string
  chunk_index: number
  score: number
  content_excerpt: string
  source_metadata: Record<string, unknown>
}

export interface RagMessageAsset {
  id: string
  message_id: string
  asset_type: 'image'
  status: 'generating' | 'completed' | 'failed' | 'cancelled'
  provider: string
  model: string
  prompt: string
  actual_prompt: string | null
  negative_prompt: string | null
  width: number | null
  height: number | null
  seed: number | null
  mime_type: string | null
  file_size: number | null
  error_message: string | null
  created_at: string
  updated_at: string
}

export interface RagMessage {
  id: string
  conversation_id: string
  role: 'user' | 'assistant'
  content: string
  status: 'generating' | 'waiting_approval' | 'completed' | 'failed' | 'cancelled'
  rewritten_query: string | null
  model: string | null
  prompt_tokens: number | null
  completion_tokens: number | null
  total_tokens: number | null
  latency_ms: number | null
  error_message: string | null
  sources: RagSource[]
  assets: RagMessageAsset[]
  created_at: string
  updated_at: string
}

export interface RagMessageList {
  items: RagMessage[]
  total: number
  page: number
  size: number
}

export interface ChatModelDescriptor {
  id: string
  display_name: string
  provider: string
  description: string
  available: boolean
  is_default: boolean
}

export interface StoredFile {
  filename: string
  file_type: string
  path: string
  size: number
  content_sha256: string
  job_id: string
  status: KnowledgeIngestionStatus
  batch_id: string | null
}

export interface BatchUploadItem {
  filename: string
  accepted: boolean
  job: StoredFile | null
  error: string | null
}

export interface BatchUploadResponse {
  batch_id: string
  items: BatchUploadItem[]
}

export interface MessageResponse {
  message: string
}

export interface SocialAuthor {
  id: string
  display_name: string
  real_name: string | null
  avatar_url: string | null
}

export interface SocialMedia {
  id: string
  url: string
  mime_type: string
  size_bytes: number
  sort_order: number
}

export type SocialPostStatus = 'published' | 'hidden' | 'deleted'
export type SocialCommentStatus = 'published' | 'hidden' | 'deleted'

export interface SocialPost {
  id: string
  author: SocialAuthor
  content: string | null
  link_url: string | null
  status: SocialPostStatus
  images: SocialMedia[]
  like_count: number
  comment_count: number
  viewer_has_liked: boolean
  can_delete: boolean
  hidden_reason: string | null
  created_at: string
  updated_at: string
}

export interface SocialFeed {
  items: SocialPost[]
  next_cursor: string | null
}

export interface SocialComment {
  id: string
  post_id: string
  author: SocialAuthor
  reply_to_user: SocialAuthor | null
  content: string | null
  status: SocialCommentStatus
  can_delete: boolean
  created_at: string
  replies: SocialComment[]
}

export interface SocialCommentPage {
  items: SocialComment[]
  next_cursor: string | null
}

export interface SocialLikeResult {
  liked: boolean
  like_count: number
}

export type ActivityStatus = 'draft' | 'published' | 'cancelled'
export type ActivityPhase =
  | 'draft'
  | 'upcoming'
  | 'registering'
  | 'sold_out'
  | 'registration_closed'
  | 'in_progress'
  | 'ended'
  | 'cancelled'
export type ActivityRegistrationStatus = 'queued' | 'confirmed' | 'failed' | 'cancelled'

export interface Activity {
  id: string
  title: string
  summary: string
  content: string | null
  cover_asset_id: string | null
  cover_url: string | null
  location: string | null
  capacity: number
  registered_count: number
  remaining_count: number
  registration_start_at: string
  registration_end_at: string
  activity_start_at: string
  activity_end_at: string
  status: ActivityStatus
  phase: ActivityPhase
  my_registration_status: ActivityRegistrationStatus | null
  created_by_user_id: string | null
  published_at: string | null
  cancelled_at: string | null
  created_at: string
  updated_at: string
}

export interface ActivityPage {
  items: Activity[]
  page: number
  limit: number
  total: number
}

export interface ActivityReservation {
  request_id: string
  activity_id: string
  status: ActivityRegistrationStatus
  remaining_count: number | null
  registration_id: string | null
  message: string
}

export interface ActivityRegistration {
  id: string
  activity_id: string
  user_id: string
  status: Exclude<ActivityRegistrationStatus, 'queued' | 'failed'>
  reserved_at: string
  confirmed_at: string
  cancelled_at: string | null
  created_at: string
}

export interface MyActivityRegistration extends ActivityRegistration {
  activity: Activity
}

export interface ActivityRegistrationPage {
  items: ActivityRegistration[]
  page: number
  limit: number
  total: number
}

export interface MyActivityRegistrationPage {
  items: MyActivityRegistration[]
  page: number
  limit: number
  total: number
}

export interface CreateActivityPayload {
  title: string
  summary: string
  content: string | null
  cover_asset_id: string | null
  location: string | null
  capacity: number
  registration_start_at: string
  registration_end_at: string
  activity_start_at: string
  activity_end_at: string
}

export interface ActivityCoverAsset {
  id: string
  name: string
  object_key: string
  url: string
  content_type: string
  byte_size: number
  sort_order: number
  is_enabled: boolean
  created_by_user_id: string | null
  created_at: string
  updated_at: string
}

export interface ActivityCoverAssetList {
  items: ActivityCoverAsset[]
  total: number
}

export type FeishuDocumentStatus = 'indexing' | 'analyzing' | 'completed' | 'failed'
export type FeishuDocumentCategory =
  | 'requirement'
  | 'development_doc'
  | 'other'
export type FeishuRequirementStatus =
  | 'not_started'
  | 'in_progress'
  | 'blocked'
  | 'completed'
  | 'cancelled'
export type FeishuRequirementPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface FeishuOverview {
  document_count: number
  processing_count: number
  requirement_count: number
  credential_count: number
  due_soon_count: number
  overdue_count: number
  notification_enabled: boolean
}

export interface FeishuDocument {
  id: string
  source_url: string | null
  title: string
  input_type: 'text' | 'image' | 'link' | 'legacy_file'
  category: FeishuDocumentCategory
  status: FeishuDocumentStatus
  summary: string | null
  tags: string[]
  is_archived: boolean
  requirement_count: number
  error_message: string | null
  total_tokens: number | null
  created_at: string
  updated_at: string
}

export interface FeishuDocumentDetail extends FeishuDocument {
  raw_content: string | null
  sensitive_content_detected: boolean
}

export interface FeishuRequirement {
  id: string
  document_id: string
  source_title: string
  source_url: string | null
  title: string
  description: string | null
  status: FeishuRequirementStatus
  priority: FeishuRequirementPriority
  due_date: string | null
  reminder_days_before: number
  days_remaining: number | null
  reminder_state: 'none' | 'normal' | 'due_soon' | 'today' | 'overdue'
  tags: string[]
  evidence: string | null
  sort_index: number
  version: number
  created_at: string
  updated_at: string
}

export interface FeishuCredential {
  id: string
  title: string
  entry_labels: string[]
  entry_count: number
  created_at: string
  updated_at: string
}

export interface FeishuCredentialEntry {
  label: string
  value: string
}

export interface FeishuCredentialReveal {
  id: string
  title: string
  entries: FeishuCredentialEntry[]
  notes: string | null
}
