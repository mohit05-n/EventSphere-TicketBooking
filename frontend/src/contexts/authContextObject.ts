import { createContext } from 'react';
import { AuthResponse, UserDto } from '../types/api';

export interface AuthContextValue {
  user: UserDto | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<UserDto>;
  register: (name: string, email: string, password: string) => Promise<UserDto>;
  logout: () => void;
  setSession: (auth: AuthResponse) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
