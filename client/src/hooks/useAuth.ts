import { useState, useCallback } from 'react';
import { api, clearAuthSession, getStoredUser, setAuthSession } from '../api';
import type { User } from '../types';

export function useAuth() {
  const [user, setUser] = useState<User | null>(() => getStoredUser());

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    setAuthSession(res.token, res.user);
    setUser(res.user);
    return res.user;
  }, []);

  const signup = useCallback(async (email: string, password: string, name: string) => {
    const res = await api.signup(email, password, name);
    setAuthSession(res.token, res.user);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearAuthSession();
    setUser(null);
  }, []);

  return { user, login, signup, logout };
}

