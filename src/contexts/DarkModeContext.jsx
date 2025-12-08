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
  const [isDarkMode, setIsDarkMode] = useState(() => {
    // Initialize state from localStorage or system preference immediately
    const savedTheme = localStorage.getItem('darkMode');
    if (savedTheme !== null) {
      const darkMode = JSON.parse(savedTheme);
      // Apply theme immediately
      if (darkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return darkMode;
    } else {
      // Default to dark mode
      document.documentElement.classList.add('dark');
      return true;
    }
  });

  useEffect(() => {
    // Save theme preference to localStorage
    localStorage.setItem('darkMode', JSON.stringify(isDarkMode));
    
    // Apply theme to document
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    
    // Update favicon based on dark mode
    const faviconLink = document.querySelector("link[rel='icon']");
    const appleTouchIcon = document.querySelector("link[rel='apple-touch-icon']");
    const newFavicon = isDarkMode ? '/logoDarkMode.png' : '/logo.png';
    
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
    setIsDarkMode(prev => !prev);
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