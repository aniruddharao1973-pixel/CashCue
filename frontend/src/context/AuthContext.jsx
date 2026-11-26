import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/client';
import { useTheme } from './ThemeContext';

const AuthContext = createContext();

function mergeAvatarCache(userObj) {
  if (!userObj) return null;
  const key = userObj.email ? `cashcue_avatar_${userObj.email}` : null;
  if (userObj.profilePhoto) {
    if (key) {
      try {
        localStorage.setItem(key, userObj.profilePhoto);
      } catch {
        // ignore storage quota errors
      }
    }
    return userObj;
  }
  if (key) {
    const cached = localStorage.getItem(key);
    if (cached) {
      return { ...userObj, profilePhoto: cached };
    }
  }
  return userObj;
}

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
      const hydrated = mergeAvatarCache(data.user);
      setUser(hydrated);
      if (hydrated?.theme) {
        setTheme(hydrated.theme);
      }
      if (hydrated?.pinEnabled && sessionStorage.getItem('cashcue_pin_unlocked') !== 'true') {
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
    const hydrated = mergeAvatarCache(loggedInUser);
    setUser(hydrated);
    if (hydrated?.theme) {
      setTheme(hydrated.theme);
    }
    if (hydrated?.pinEnabled) {
      sessionStorage.removeItem('cashcue_pin_unlocked');
      setIsLocked(true);
    } else {
      sessionStorage.setItem('cashcue_pin_unlocked', 'true');
      setIsLocked(false);
    }
  };

  const refreshUser = async () => {
    const data = await authApi.me();
    const hydrated = mergeAvatarCache(data.user);
    setUser(hydrated);
    return hydrated;
  };

  const updateUserState = (nextUser) => {
    const hydrated = mergeAvatarCache(nextUser);
    setUser(hydrated);
    if (hydrated?.theme) {
      setTheme(hydrated.theme);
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
