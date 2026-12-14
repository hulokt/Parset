// Dark mode API kept for compatibility; UI is locked to light theme.
import React, { createContext, useContext, useState, useEffect } from 'react';

const DarkModeContext = createContext();

export const useDarkMode = () => {
  const context = useContext(DarkModeContext);
  if (!context) {
    throw new Error('useDarkMode must be used within a DarkModeProvider');
  }
  return context;
};

export const DarkModeProvider = ({ children }) => {
  // Studenti redesign: dark mode is intentionally disabled at the surface
  // level. We keep the API (isDarkMode / toggleDarkMode) so existing
  // call-sites still work, but the value is locked to `false` and we
  // strip any pre-existing `dark` class from <html> on mount.
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try { localStorage.setItem('darkMode', 'false'); } catch { /* ignore */ }

  }, [isDarkMode]);

  const toggleDarkMode = () => {
    // No-op in the Studenti redesign — kept for backward compatibility.
  };

  const value = {
    isDarkMode,
    toggleDarkMode,
  };

  return (
    <DarkModeContext.Provider value={value}>
      {children}
    </DarkModeContext.Provider>
  );
};
