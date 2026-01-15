export const API_CONFIG = {
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001',
  wsURL: import.meta.env.VITE_WS_URL || 'ws://localhost:3001/ws',
} as const;

