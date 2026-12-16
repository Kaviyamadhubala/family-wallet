import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('ffm_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('ffm_token') || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      api
        .get('/api/auth/me')
        .then((res) => {
          setUser(res.data);
          localStorage.setItem('ffm_user', JSON.stringify(res.data));
        })
        .catch(() => {
          setUser(null);
          setToken(null);
          localStorage.removeItem('ffm_token');
          localStorage.removeItem('ffm_user');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (username_or_mobile, password) => {
    const res = await api.post('/api/auth/login', {
      username_or_mobile,
      password,
    });
    const { access_token, user: loggedUser } = res.data;
    setToken(access_token);
    setUser(loggedUser);
    localStorage.setItem('ffm_token', access_token);
    localStorage.setItem('ffm_user', JSON.stringify(loggedUser));
    return loggedUser;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('ffm_token');
    localStorage.removeItem('ffm_user');
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
