import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Sidebar, SidebarBody, SidebarProvider, useSidebar } from "./ui/sidebar";
import { motion } from "framer-motion";
import { cn } from "../lib/utils";
import { useAuth } from '../contexts/AuthContext';
import DarkModeToggle from './ui/DarkModeToggle';
import { useDarkMode } from '../contexts/DarkModeContext';

import logoImage from "/logo.png";
import logoDarkModeImage from "/logoDarkMode.png";

// Custom Sidebar Icons - Premium & Meaningful
const QuestionBankIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    <rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    <circle cx="6.5" cy="6.5" r="1.5" fill="currentColor" opacity="0.5"/>
    <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" opacity="0.5"/>
  </svg>
);

const QuizHistoryIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M12 7v5l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M3 12h2M19 12h2M12 3v2M12 19v2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.3"/>
  </svg>
);

const AnalyticsIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M3 20h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M5 20v-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M9 20v-10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M13 20v-7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M17 20v-12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M21 20v-4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <circle cx="17" cy="5" r="2" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.2"/>
  </svg>
);

const CalendarIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M3 10h18" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <rect x="7" y="13" width="3" height="3" rx="0.5" fill="currentColor"/>
    <rect x="11" y="13" width="3" height="3" rx="0.5" fill="currentColor" opacity="0.5"/>
    <rect x="15" y="13" width="3" height="3" rx="0.5" fill="currentColor" opacity="0.3"/>
  </svg>
);

const LogMistakesIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M4 4l4 4M8 4L4 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M12 6h8M12 10h6M12 14h8M12 18h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M4 14l2 2 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const AdminIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M12 3l8 4v6c0 4.4-3.2 8.5-8 10-4.8-1.5-8-5.6-8-10V7l8-4z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
    <path d="M12 8v4M12 14h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const BackupIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <ellipse cx="12" cy="6" rx="8" ry="3" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M4 6v6c0 1.66 3.58 3 8 3s8-1.34 8-3V6" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M4 12v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" stroke="currentColor" strokeWidth="1.5"/>
    <ellipse cx="12" cy="12" rx="8" ry="3" stroke="currentColor" strokeWidth="1" opacity="0.3"/>
  </svg>
);

const SunIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

const MoonIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="17" cy="7" r="1" fill="currentColor" opacity="0.5"/>
    <circle cx="19" cy="11" r="0.5" fill="currentColor" opacity="0.3"/>
  </svg>
);

const RankIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M12 2l2.4 7.4h7.6l-6 4.6 2.3 7-6.3-4.6-6.3 4.6 2.3-7-6-4.6h7.6L12 2z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" fill="currentColor" fillOpacity="0.15"/>
  </svg>
);

const UserIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M5 20c0-3.87 3.13-7 7-7s7 3.13 7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

const LogoutIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M16 17l5-5-5-5M21 12H9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

export function SidebarLayout({ children, currentPage, onPageChange, onLogout, onAccountClick, onProfileClick, onHomeClick }) {
  const [open, setOpen] = useState(() => {
    // Start closed on mobile devices
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 768; // 768px is the md breakpoint
    }
    return true; // Default for SSR
  });
  const [userData, setUserData] = useState({ name: 'User', email: '' });
  const { user } = useAuth();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  
  // Simple admin check based on user role
  const isAdmin = user?.user_metadata?.role === 'admin' || user?.user_metadata?.isAdmin === true;

  const navigate = useNavigate();
  const location = useLocation();


  useEffect(() => {
    const loadUserData = () => {
      if (user) {
        const metadata = user.user_metadata || {};
        
        // Try to get the full name from the signup data
        let displayName = 'User';
        if (metadata.name && metadata.name.trim() && !/^new\s+user$/i.test(metadata.name)) {
          displayName = metadata.name.trim();
        } else {
          // Try to construct name from first and last name
          const firstName = metadata.first_name || metadata.given_name || '';
          const lastName = metadata.last_name || metadata.family_name || '';
          const constructedName = [firstName, lastName].filter(Boolean).join(' ').trim();
          
          if (constructedName) {
            displayName = constructedName;
          } else {
            // Fall back to other metadata fields
            const fallbackNames = [
              metadata.full_name,
              metadata.preferred_username,
              metadata.nickname,
              metadata.user_name,
              metadata.username,
              metadata.display_name
            ].filter(Boolean);

            for (const rawName of fallbackNames) {
              const name = String(rawName).trim();
              if (name && !/^new\s+user$/i.test(name)) {
                displayName = name;
                break;
              }
            }
          }
        }

        setUserData({
          name: displayName,
          email: user.email || ''
        });
      }
    };

    loadUserData();
  }, [user]);

  // Handle window resize to close sidebar on mobile
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768 && open) {
        setOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [open]);

  // Main navigation links with sections
  const studyLinks = [
    {
      label: "Question Bank",
      href: "/selector",
      icon: QuestionBankIcon,
    },
    {
      label: "Log Mistakes",
      href: "/questions",
      icon: LogMistakesIcon,
    },
  ];

  const progressLinks = [
    {
      label: "Quiz History",
      href: "/history",
      icon: QuizHistoryIcon,
    },
    {
      label: "Analytics",
      href: "/analytics",
      icon: AnalyticsIcon,
    },
    {
      label: "Calendar",
      href: "/calendar",
      icon: CalendarIcon,
    },
  ];

  const adminLinks = isAdmin ? [
    {
      label: "Admin Logger",
      href: "/admin",
      icon: AdminIcon,
      isAdmin: true,
    },
    {
      label: "Backup System",
      href: "/backups",
      icon: BackupIcon,
      isAdmin: true,
    },
  ] : [];
  
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-full flex-1 flex-col overflow-hidden bg-gray-50 dark:bg-gray-900 transition-colors duration-300 md:flex-row",
        "h-screen min-h-screen fixed inset-0"
      )}
    >
      <SidebarProvider open={open} setOpen={setOpen}>
        <Sidebar open={open} setOpen={setOpen}>
          <SidebarBody className="justify-between gap-10 bg-[#030a14] border-r border-gray-700 transition-colors duration-300">
            <div className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
              {open ? (
                <Logo onHomeClick={onHomeClick} closeSidebar={() => {
                  if (window.innerWidth < 768) setOpen(false);
                }} />
              ) : (
                <LogoIcon onHomeClick={onHomeClick} closeSidebar={() => {
                  if (window.innerWidth < 768) setOpen(false);
                }} />
              )}
              
              {/* Study Section */}
              <div className="mt-8">
                {open && (
                  <div className="px-3 mb-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Study</span>
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  {studyLinks.map((link, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        navigate(link.href);
                        if (window.innerWidth < 768) setOpen(false);
                      }}
                      className={`flex items-center gap-3 py-2.5 px-3 rounded-xl transition-all duration-200 group ${
                        location.pathname === link.href
                          ? 'bg-gradient-to-r from-blue-500/20 to-indigo-500/10 text-white border-l-2 border-blue-400'
                          : 'text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <link.icon className={`h-5 w-5 shrink-0 transition-all duration-200 ${
                        location.pathname === link.href ? 'text-blue-400' : 'group-hover:text-blue-400'
                      }`} />
                      <span className={cn(
                        "text-sm font-medium whitespace-nowrap overflow-hidden transition-all duration-300",
                        open ? "opacity-100 w-auto" : "opacity-0 w-0"
                      )}>
                        {link.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Divider */}
              <div className={cn("my-4 mx-3 h-px bg-gradient-to-r from-transparent via-gray-700 to-transparent", !open && "mx-2")} />

              {/* Progress Section */}
              <div>
                {open && (
                  <div className="px-3 mb-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Progress</span>
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  {progressLinks.map((link, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        navigate(link.href);
                        if (window.innerWidth < 768) setOpen(false);
                      }}
                      className={`flex items-center gap-3 py-2.5 px-3 rounded-xl transition-all duration-200 group ${
                        location.pathname === link.href
                          ? 'bg-gradient-to-r from-emerald-500/20 to-teal-500/10 text-white border-l-2 border-emerald-400'
                          : 'text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <link.icon className={`h-5 w-5 shrink-0 transition-all duration-200 ${
                        location.pathname === link.href ? 'text-emerald-400' : 'group-hover:text-emerald-400'
                      }`} />
                      <span className={cn(
                        "text-sm font-medium whitespace-nowrap overflow-hidden transition-all duration-300",
                        open ? "opacity-100 w-auto" : "opacity-0 w-0"
                      )}>
                        {link.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Admin Section */}
              {adminLinks.length > 0 && (
                <>
                  <div className={cn("my-4 mx-3 h-px bg-gradient-to-r from-transparent via-purple-700/50 to-transparent", !open && "mx-2")} />
                  <div>
                    {open && (
                      <div className="px-3 mb-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-purple-400">Admin</span>
                      </div>
                    )}
                    <div className="flex flex-col gap-1">
                      {adminLinks.map((link, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            navigate(link.href);
                            if (window.innerWidth < 768) setOpen(false);
                          }}
                          className={`flex items-center gap-3 py-2.5 px-3 rounded-xl transition-all duration-200 group ${
                            location.pathname === link.href
                              ? 'bg-gradient-to-r from-purple-500/20 to-pink-500/10 text-white border-l-2 border-purple-400'
                              : 'text-gray-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <link.icon className={`h-5 w-5 shrink-0 transition-all duration-200 ${
                            location.pathname === link.href ? 'text-purple-400' : 'group-hover:text-purple-400'
                          }`} />
                          <span className={cn(
                            "text-sm font-medium whitespace-nowrap overflow-hidden transition-all duration-300",
                            open ? "opacity-100 w-auto" : "opacity-0 w-0"
                          )}>
                            {link.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="flex flex-col gap-1 pt-4 border-t border-gray-800">
              {/* Dark Mode Toggle */}
              <button
                onClick={toggleDarkMode}
                className="flex items-center gap-3 py-2.5 px-3 rounded-xl w-full transition-all duration-200 text-gray-400 hover:text-white hover:bg-white/5 group"
              >
                {isDarkMode ? (
                  <MoonIcon className="w-5 h-5 text-blue-400 group-hover:text-blue-300" />
                ) : (
                  <SunIcon className="w-5 h-5 text-amber-400 group-hover:text-amber-300" />
                )}
                <span className={cn(
                  "text-sm font-medium whitespace-nowrap transition-all duration-300",
                  open ? "opacity-100 w-auto" : "opacity-0 w-0"
                )}>
                  {isDarkMode ? 'Dark Mode' : 'Light Mode'}
                </span>
              </button>
              
              {/* Profile/Rank Button */}
              <button
                onClick={() => {
                  navigate('/profile');
                  if (window.innerWidth < 768) setOpen(false);
                }}
                className={`flex items-center gap-3 py-2.5 px-3 rounded-xl w-full transition-all duration-200 group ${
                  location.pathname === '/profile'
                    ? 'bg-gradient-to-r from-amber-500/20 to-yellow-500/10 text-white border-l-2 border-amber-400'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <RankIcon className={`h-5 w-5 shrink-0 transition-all duration-200 ${
                  location.pathname === '/profile' ? 'text-amber-400' : 'text-amber-500 group-hover:text-amber-400'
                }`} />
                <div className={cn(
                  "flex flex-col items-start transition-all duration-300",
                  open ? "opacity-100 w-auto" : "opacity-0 w-0"
                )}>
                  <span className="text-sm font-medium text-white">My Rank</span>
                  <span className="text-[10px] text-gray-500">Points & Stats</span>
                </div>
              </button>
              
              {/* User Account Button */}
              <button
                onClick={() => {
                  navigate('/account');
                  if (window.innerWidth < 768) setOpen(false);
                }}
                className={`flex items-center gap-3 py-2.5 px-3 rounded-xl w-full transition-all duration-200 group ${
                  location.pathname === '/account'
                    ? 'bg-gradient-to-r from-blue-500/20 to-indigo-500/10 text-white border-l-2 border-blue-400'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <UserIcon className={`h-5 w-5 shrink-0 transition-all duration-200 ${
                  location.pathname === '/account' ? 'text-blue-400' : 'group-hover:text-blue-400'
                }`} />
                <div className={cn(
                  "flex flex-col items-start overflow-hidden transition-all duration-300",
                  open ? "opacity-100 w-auto" : "opacity-0 w-0"
                )}>
                  <span className="text-sm font-medium text-white truncate max-w-[140px]">{userData.name}</span>
                  <span className="text-[10px] text-gray-500 truncate max-w-[140px]">{userData.email}</span>
                </div>
              </button>

              {/* Logout Button */}
              <button
                onClick={() => {
                  onLogout();
                  if (window.innerWidth < 768) setOpen(false);
                }}
                className="flex items-center gap-3 py-2.5 px-3 rounded-xl w-full transition-all duration-200 text-gray-400 hover:text-red-400 hover:bg-red-500/10 group mt-2"
              >
                <LogoutIcon className="h-5 w-5 shrink-0 group-hover:text-red-400 transition-colors duration-200" />
                <span className={cn(
                  "text-sm font-medium whitespace-nowrap transition-all duration-300",
                  open ? "opacity-100 w-auto" : "opacity-0 w-0"
                )}>
                  Sign Out
                </span>
              </button>
            </div>
          </SidebarBody>
        </Sidebar>
      </SidebarProvider>
      <Dashboard>{children}</Dashboard>
    </div>
  );
}

export const Logo = ({ onHomeClick, closeSidebar }) => {
  const navigate = useNavigate();
  const { open } = useSidebar?.() || { open: true };
  const { isDarkMode } = useDarkMode();
  
  const handleClick = () => {
    if (onHomeClick) onHomeClick();
    if (closeSidebar) closeSidebar();
  };

  return (
    <button
      onClick={handleClick}
      className={cn(
        "relative z-20 flex items-center gap-3 py-3 px-3 w-full text-left rounded-xl",
        "transition-all duration-200 group",
        "hover:bg-gradient-to-r hover:from-blue-500/10 hover:to-purple-500/10",
        "border border-transparent hover:border-blue-500/20"
      )}
    >
      <div className="relative">
        <img
          src={isDarkMode ? logoDarkModeImage : logoImage}
          alt="Thinklytics Logo"
          className={cn(
            "rounded-lg object-cover transition-transform duration-200 peer",
            open ? "w-10 h-10" : "w-8 h-8",
            "hover:scale-110"
          )}
        />
        <div className="absolute inset-0 bg-blue-500/20 rounded-lg blur-xl opacity-0 peer-hover:opacity-100 transition-opacity duration-200" />
      </div>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col"
      >
        <span className="text-xl font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent group-hover:from-blue-200 group-hover:to-purple-200 transition-all duration-200">
          Thinklytics
        </span>
      </motion.div>
    </button>
  );
};

export const LogoIcon = ({ onHomeClick, closeSidebar }) => {
  const navigate = useNavigate();
  const { open } = useSidebar?.() || { open: true };
  const { isDarkMode } = useDarkMode();
  
  const handleClick = () => {
    if (onHomeClick) onHomeClick();
    if (closeSidebar) closeSidebar();
  };

  return (
    <button
      onClick={handleClick}
      className={cn(
        "relative z-20 flex items-center justify-center py-3 px-3 w-full rounded-xl group",
        "transition-all duration-200",
        "hover:bg-gradient-to-r hover:from-blue-500/10 hover:to-purple-500/10",
        "border border-transparent hover:border-blue-500/20"
      )}
    >
      <div className="relative">
        <img
          src={isDarkMode ? logoDarkModeImage : logoImage}
          alt="Thinklytics Logo"
          className={cn(
            "rounded-lg object-cover transition-transform duration-200 peer",
            open ? "w-10 h-10" : "w-8 h-8",
            "hover:scale-125"
          )}
        />
        <div className="absolute inset-0 bg-blue-500/30 rounded-lg blur-xl opacity-0 peer-hover:opacity-100 transition-opacity duration-200" />
      </div>
    </button>
  );
};

// Main content area - allow scrolling at all breakpoints
const Dashboard = ({ children }) => {
  return (
    <div className="flex flex-1 h-full overflow-hidden">
      <div className="flex h-full w-full flex-1 flex-col bg-gray-50 dark:bg-gray-900 transition-colors duration-300 overflow-hidden">
        <div className="flex-1 h-full bg-gradient-to-br from-gray-50 to-blue-50 dark:from-gray-900 dark:to-blue-900 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
};