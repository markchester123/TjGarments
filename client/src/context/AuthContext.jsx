import { useState, useCallback, useMemo } from 'react';
import * as authApi from '../api/authApi';
import { AuthContext } from './authContextValue';

function readSavedUser() {
  try {
    const raw = localStorage.getItem('tj_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(user, token) {
  try {
    localStorage.setItem('tj_user', JSON.stringify(user));
    localStorage.setItem('tj_token', token);
  } catch {
    /* storage blocked: the user simply has to log in again after a refresh */
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSavedUser);

  const login = useCallback(async (username, password) => {
    const { user: u, token } = await authApi.login(username, password);
    saveSession(u, token);
    setUser(u);
    return u;
  }, []);

  const register = useCallback(async (data) => {
    const { user: u, token } = await authApi.registerCustomer(data);
    saveSession(u, token);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem('tj_user');
      localStorage.removeItem('tj_token');
    } catch {
      /* ignore */
    }
    setUser(null);
  }, []);

  const updateSessionUser = useCallback((updatedUser) => {
    try {
      localStorage.setItem('tj_user', JSON.stringify(updatedUser));
    } catch {
      /* storage blocked */
    }
    setUser(updatedUser);
  }, []);

  const value = useMemo(() => ({ user, login, register, logout, updateSessionUser }), [user, login, register, logout, updateSessionUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
