import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => localStorage.getItem('cashcue_theme') || 'light');
  const transitionTimerRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cashcue_theme', theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      document.documentElement.classList.remove('theme-transitioning');
    };
  }, []);

  const triggerSmoothTransition = () => {
    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = setTimeout(() => {
      root.classList.remove('theme-transitioning');
      transitionTimerRef.current = null;
    }, 420);
  };

  const setTheme = (nextTheme) => {
    const normalized = nextTheme === 'dark' ? 'dark' : 'light';
    if (normalized === theme) return;
    triggerSmoothTransition();
    setThemeState(normalized);
  };

  const toggleTheme = () => {
    triggerSmoothTransition();
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
