import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('civiceye_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('civiceye_token'));
  const [loading, setLoading] = useState(true);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem('civiceye_token', nextToken);
    localStorage.setItem('civiceye_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('civiceye_token');
    localStorage.removeItem('civiceye_user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const storedToken = localStorage.getItem('civiceye_token');
    if (!storedToken) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/profile');
      if (data?.user) {
        localStorage.setItem('civiceye_user', JSON.stringify(data.user));
        setUser(data.user);
      }
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener('civiceye:unauthorized', onUnauthorized);
    return () => window.removeEventListener('civiceye:unauthorized', onUnauthorized);
  }, [logout]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    persistSession(data.token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    persistSession(data.token, data.user);
    return data.user;
  };

  const demoLogin = async (role, email = null) => {
    const { data } = await api.post('/auth/demo-login', { role, ...(email ? { email } : {}) });
    persistSession(data.token, data.user);
    return data.user;
  };

  const updateLocalUser = (nextUser) => {
    localStorage.setItem('civiceye_user', JSON.stringify(nextUser));
    setUser(nextUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        demoLogin,
        logout,
        refreshProfile,
        updateLocalUser,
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
