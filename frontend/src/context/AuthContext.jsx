import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/client';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useTheme();

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('docuvault_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await authApi.me();
      setUser(data.user);
      if (data.user?.preferences?.theme) {
        setTheme(data.user.preferences.theme);
      }
    } catch {
      localStorage.removeItem('docuvault_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    loadUser();
    const onUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('docuvault:unauthorized', onUnauthorized);
    return () => window.removeEventListener('docuvault:unauthorized', onUnauthorized);
  }, [loadUser]);

  const login = async (email, password) => {
    const { data } = await authApi.login({ email, password });
    localStorage.setItem('docuvault_token', data.token);
    setUser(data.user);
    if (data.user?.preferences?.theme) setTheme(data.user.preferences.theme);
    return data;
  };

  const register = async (name, email, password) => {
    const { data } = await authApi.register({ name, email, password });
    localStorage.setItem('docuvault_token', data.token);
    setUser(data.user);
    return data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('docuvault_token');
      setUser(null);
    }
  };

  const refreshUser = async () => {
    try {
      const { data } = await authApi.me();
      setUser(data.user);
    } catch {
      // ignore
    }
  };

  const updateUserState = (nextUser) => {
    setUser(nextUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
