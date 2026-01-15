import { API_CONFIG } from '../config/api.config';
import { storage } from '../utils/storage.util';

export interface LoginResponse {
  token: string;
  userId: string;
}

export const authService = {
  async login(userId: string): Promise<LoginResponse> {
    const response = await fetch(`${API_CONFIG.baseURL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userId }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Login failed');
    }

    const data: LoginResponse = await response.json();
    storage.setToken(data.token);
    storage.setUserId(data.userId);
    return data;
  },

  getToken: (): string | null => {
    return storage.getToken();
  },

  getUserId: (): string | null => {
    return storage.getUserId();
  },

  logout: (): void => {
    storage.removeToken();
  },

  isAuthenticated: (): boolean => {
    return storage.getToken() !== null;
  },
};

