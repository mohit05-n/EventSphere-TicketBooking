import { AdminEventItem, AdminSummary } from '../types/api';
import { apiRequest } from './apiClient';

export const adminApi = {
  summary(): Promise<AdminSummary> {
    return apiRequest<AdminSummary>('/api/admin/summary');
  },

  events(): Promise<{ events: AdminEventItem[] }> {
    return apiRequest<{ events: AdminEventItem[] }>('/api/admin/events');
  },
};
