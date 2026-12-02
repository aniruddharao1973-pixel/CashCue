import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
  const [lockReason, setLockReason] = useState('startup'); // 'startup' | 'inactivity' | 'manual'
  const lastActivityRef = useRef(Date.now());

  const autoLockSeconds = Number(user?.autoLockSeconds ?? 60);
  const needsPinSetup = Boolean(user && !user.pinEnabled);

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
        setLockReason('startup');
        setIsLocked(true);
      } else {
        lastActivityRef.current = Date.now();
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

  // Keep long-lived web sessions fresh automatically (every 12 hours)
  useEffect(() => {
    if (!user) return undefined;
    const refreshSession = () => {
      if (!localStorage.getItem('cashcue_token')) return;
      authApi
        .refresh()
        .then((res) => {
          if (res?.token) {
            localStorage.setItem('cashcue_token', res.token);
          }
        })
        .catch(() => {
          // Non-fatal; next API call will handle 401 if truly expired
        });
    };
    const timer = setInterval(refreshSession, 12 * 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, [user]);

  const loginSuccess = ({ token, user: loggedInUser }) => {
    localStorage.setItem('cashcue_token', token);
    const hydrated = mergeAvatarCache(loggedInUser);
    setUser(hydrated);
    lastActivityRef.current = Date.now();
    if (hydrated?.theme) {
      setTheme(hydrated.theme);
    }
    if (hydrated?.pinEnabled) {
      sessionStorage.removeItem('cashcue_pin_unlocked');
      setLockReason('startup');
      setIsLocked(true);
    } else {
      sessionStorage.removeItem('cashcue_pin_unlocked');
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

  const unlockApp = useCallback(() => {
    lastActivityRef.current = Date.now();
    sessionStorage.setItem('cashcue_pin_unlocked', 'true');
    setLockReason('startup');
    setIsLocked(false);
  }, []);

  const lockApp = useCallback(
    (reason = 'manual') => {
      if (user?.pinEnabled) {
        sessionStorage.removeItem('cashcue_pin_unlocked');
        setLockReason(typeof reason === 'string' ? reason : 'manual');
        setIsLocked(true);
      }
    },
    [user?.pinEnabled]
  );

  // Automatic inactivity lock tracker (default 60s when PIN is enabled)
  useEffect(() => {
    if (!user || !user.pinEnabled || isLocked || needsPinSetup || autoLockSeconds <= 0) {
      return undefined;
    }

    lastActivityRef.current = Date.now();
    let lastTouch = 0;

    const markActive = () => {
      const now = Date.now();
      if (now - lastTouch > 750) {
        lastTouch = now;
        lastActivityRef.current = now;
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    for (const evt of events) {
      window.addEventListener(evt, markActive, { passive: true });
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const elapsed = Date.now() - lastActivityRef.current;
        if (elapsed >= autoLockSeconds * 1000) {
          lockApp('inactivity');
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const interval = setInterval(() => {
      if (Date.now() - lastActivityRef.current >= autoLockSeconds * 1000) {
        lockApp('inactivity');
      }
    }, 1000);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, markActive);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearInterval(interval);
    };
  }, [user, isLocked, needsPinSetup, autoLockSeconds, lockApp]);

  const logout = () => {
    localStorage.removeItem('cashcue_token');
    sessionStorage.removeItem('cashcue_pin_unlocked');
    setUser(null);
    setLockReason('startup');
    setIsLocked(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isLocked,
        needsPinSetup,
        lockReason,
        autoLockSeconds,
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
