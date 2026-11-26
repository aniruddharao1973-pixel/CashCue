import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/client';
import { useTheme } from './ThemeContext';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const { setTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('cashcue_token');
    if (!token) {
      setUser(null);
      setIsLocked(false);
      setLoading(false);
      return;
    }
    try {
      const data = await authApi.me();
      setUser(data.user);
      if (data.user?.theme) {
        setTheme(data.user.theme);
      }
      if (data.user?.pinEnabled && sessionStorage.getItem('cashcue_pin_unlocked') !== 'true') {
        setIsLocked(true);
      }
    } catch {
      localStorage.removeItem('cashcue_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const loginSuccess = ({ token, user: loggedInUser }) => {
    localStorage.setItem('cashcue_token', token);
    sessionStorage.setItem('cashcue_pin_unlocked', 'true');
    setUser(loggedInUser);
    if (loggedInUser?.theme) {
      setTheme(loggedInUser.theme);
    }
    setIsLocked(false);
  };

  const refreshUser = async () => {
    const data = await authApi.me();
    setUser(data.user);
    return data.user;
  };

  const updateUserState = (nextUser) => {
    setUser(nextUser);
    if (nextUser?.theme) {
      setTheme(nextUser.theme);
    }
  };

  const unlockApp = () => {
    sessionStorage.setItem('cashcue_pin_unlocked', 'true');
    setIsLocked(false);
  };

  const lockApp = () => {
    if (user?.pinEnabled) {
      sessionStorage.removeItem('cashcue_pin_unlocked');
      setIsLocked(true);
    }
  };

  const logout = () => {
    localStorage.removeItem('cashcue_token');
    sessionStorage.removeItem('cashcue_pin_unlocked');
    setUser(null);
    setIsLocked(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isLocked,
        loginSuccess,
        refreshUser,
        updateUserState,
        unlockApp,
        lockApp,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
