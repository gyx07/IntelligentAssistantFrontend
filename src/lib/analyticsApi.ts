import { api } from './api'
import type {
  AnalyticsOverview,
  AnalyticsWindowDays,
} from '../types/api'


export const analyticsApi = {
  overview(days: AnalyticsWindowDays) {
    return api.get<AnalyticsOverview>(
      `/admin/analytics/overview?days=${days}`,
    )
  },
}
