import { api } from './api'
import type {
  Activity,
  ActivityCoverAsset,
  ActivityCoverAssetList,
  ActivityPage,
  ActivityRegistrationPage,
  ActivityReservation,
  CreateActivityPayload,
  MyActivityRegistrationPage,
} from '../types/api'

export const activityApi = {
  list(page = 1, limit = 20) {
    return api.get<ActivityPage>(`/activities?page=${page}&limit=${limit}`)
  },

  detail(activityId: string) {
    return api.get<Activity>(`/activities/${activityId}`)
  },

  reserve(activityId: string) {
    return api.post<ActivityReservation>(`/activities/${activityId}/reservations`)
  },

  reservationResult(activityId: string, requestId: string) {
    return api.get<ActivityReservation>(
      `/activities/${activityId}/reservations/${requestId}`,
    )
  },

  mine(page = 1, limit = 20) {
    return api.get<MyActivityRegistrationPage>(
      `/activities/mine?page=${page}&limit=${limit}`,
    )
  },

  adminList(page = 1, limit = 20, status?: string) {
    const statusQuery = status ? `&status=${encodeURIComponent(status)}` : ''
    return api.get<ActivityPage>(
      `/admin/activities?page=${page}&limit=${limit}${statusQuery}`,
    )
  },

  create(payload: CreateActivityPayload) {
    return api.post<Activity>('/admin/activities', payload)
  },

  update(activityId: string, payload: Partial<CreateActivityPayload>) {
    return api.patch<Activity>(`/admin/activities/${activityId}`, payload)
  },

  publish(activityId: string) {
    return api.post<Activity>(`/admin/activities/${activityId}/publish`)
  },

  cancel(activityId: string) {
    return api.post<Activity>(`/admin/activities/${activityId}/cancel`)
  },

  deleteDraft(activityId: string) {
    return api.delete<void>(`/admin/activities/${activityId}`)
  },

  registrations(activityId: string, page = 1, limit = 50) {
    return api.get<ActivityRegistrationPage>(
      `/admin/activities/${activityId}/registrations?page=${page}&limit=${limit}`,
    )
  },

  coverAssets(includeDisabled = false) {
    return api.get<ActivityCoverAssetList>(
      `/admin/activity-cover-assets?include_disabled=${includeDisabled}`,
    )
  },

  uploadCover(file: File, name?: string) {
    const form = new FormData()
    form.append('file', file)
    if (name?.trim()) form.append('name', name.trim())
    return api.upload<ActivityCoverAsset>('/admin/activity-cover-assets', form)
  },

  updateCover(
    assetId: string,
    payload: Partial<Pick<ActivityCoverAsset, 'name' | 'sort_order' | 'is_enabled'>>,
  ) {
    return api.patch<ActivityCoverAsset>(
      `/admin/activity-cover-assets/${assetId}`,
      payload,
    )
  },

  deleteCover(assetId: string) {
    return api.delete<void>(`/admin/activity-cover-assets/${assetId}`)
  },
}
