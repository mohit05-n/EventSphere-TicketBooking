import { AuthResponse, UserDto } from '../types/api';
import { apiRequest } from './apiClient';

export const authApi = {
  register(payload: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me(): Promise<{ user: UserDto }> {
    return apiRequest<{ user: UserDto }>('/api/auth/me');
  },
};
