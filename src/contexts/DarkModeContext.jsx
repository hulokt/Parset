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
    
    // Update favicon based on dark mode
    const faviconLink = document.querySelector("link[rel='icon']");
    const appleTouchIcon = document.querySelector("link[rel='apple-touch-icon']");
    const newFavicon = '/branding/Tfavicon.png';
    
    if (faviconLink) {
      faviconLink.href = newFavicon;
    }
    if (appleTouchIcon) {
      appleTouchIcon.href = newFavicon;
    }
    
    // Update all favicon size variants
    document.querySelectorAll("link[rel='icon'][sizes]").forEach(link => {
      link.href = newFavicon;
    });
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