// Supabase session + user profile for the signed-in account.
// Exposes sign-in/out helpers and keeps profile cache in sync with auth events.
import React, { createContext, useContext, useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { syncProviderProfile } from '../lib/syncProviderProfile'
import {
  clearCurrentProfileCache,
  getCurrentProfileCache,
  loadCurrentProfile,
  patchCurrentProfileCache,
  subscribeCurrentProfile,
  type CurrentProfile,
} from '../lib/currentProfileCache'
import type { User, Session, AuthError } from '@supabase/supabase-js'

interface AuthContextType {
  user: User | null
  session: Session | null
  profile: CurrentProfile | null
  profileLoading: boolean
  refreshProfile: () => Promise<void>
  updateProfileCache: (
    patch: Partial<Omit<CurrentProfile, 'user_id' | 'avatarPreviewUrl'>>,
  ) => CurrentProfile | null
  loading: boolean
  signUp: (email: string, password: string, options?: { data?: any }) => Promise<{ user: User | null; error: AuthError | null }>
  signIn: (email: string, password: string) => Promise<{ user: User | null; error: AuthError | null }>
  signInWithGoogle: () => Promise<{ error: AuthError | null }>
  signOut: () => Promise<{ error: AuthError | null }>
  resetPassword: (email: string) => Promise<{ error: AuthError | null }>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: React.ReactNode
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<CurrentProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const initialLoadCompleteRef = useRef(false)
  const profileSyncInFlightRef = useRef<Promise<void> | null>(null)

  const refreshProfile = async (force = false) => {
    if (!user?.id) {
      setProfile(null)
      return
    }
    setProfileLoading(true)
    try {
      const next = await loadCurrentProfile(user, { force })
      setProfile(next)
    } catch {
      setProfile(null)
    } finally {
      setProfileLoading(false)
    }
  }

  const runProfileSync = async (authUser: User | null | undefined) => {
    if (!authUser?.id) return
    if (profileSyncInFlightRef.current) {
      await profileSyncInFlightRef.current
      return
    }
    const task = (async () => {
      const loaded = await loadCurrentProfile(authUser)
      if (loaded) setProfile(loaded)
      await syncProviderProfile(authUser, { existing: loaded ?? getCurrentProfileCache(authUser.id) })
      const next = getCurrentProfileCache(authUser.id) ?? loaded
      if (next) setProfile(next)
    })()
      .catch(() => undefined)
      .finally(() => {
        profileSyncInFlightRef.current = null
      })
    profileSyncInFlightRef.current = task
    await task
  }

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        // Handle different auth events appropriately
        switch (event) {
          case 'SIGNED_OUT':
            setSession(null)
            setUser(null)
            setProfile(null)
            clearCurrentProfileCache()
            // Only set loading false if initial load is complete
            if (initialLoadCompleteRef.current) {
              setLoading(false)
            }
            break
          case 'SIGNED_IN':
          case 'TOKEN_REFRESHED':
          case 'USER_UPDATED':
            setSession(nextSession)
            setUser(nextSession?.user ?? null)
            setLoading(false)
            if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
              void runProfileSync(nextSession?.user ?? null)
            }
            break
          case 'INITIAL_SESSION':
            // This event fires when the page loads - let initializeAuth handle loading state
            // Only update session/user if we have a valid session
            if (nextSession) {
              setSession(nextSession)
              setUser(nextSession.user)
            }
            // Don't set loading to false here - let initializeAuth do it
            break
          default:
            // For any other events, update session if available
            if (nextSession) {
              setSession(nextSession)
              setUser(nextSession?.user ?? null)
            }
        }
      }
    )

    const initializeAuth = async () => {
      try {
        // Small delay to ensure localStorage is ready (helps with some browsers/environments)
        await new Promise(resolve => setTimeout(resolve, 50))
        
        const { data: { session: initialSession } } = await supabase.auth.getSession()

        setSession(initialSession ?? null)
        setUser(initialSession?.user ?? null)

        if (initialSession?.user) {
          void runProfileSync(initialSession.user)
        }

        // If the user just confirmed email, patch missing display name from localStorage once
        if (initialSession?.user) {
          try {
            const metadata = initialSession.user.user_metadata || {}
            const hasDisplayName = Boolean(metadata.name || metadata.display_name || metadata.full_name)
            const pendingName = localStorage.getItem('satlog:pendingDisplayName')
            if (!hasDisplayName && pendingName) {
              await supabase.auth.updateUser({
                data: {
                  name: pendingName,
                  display_name: pendingName,
                  full_name: pendingName
                }
              })
              // Refresh session user in context
              const { data: refreshed } = await supabase.auth.getSession()
              setSession(refreshed.session ?? null)
              setUser(refreshed.session?.user ?? null)
              localStorage.removeItem('satlog:pendingDisplayName')
            }
          } catch {
            /* ignore display name patch failures */
          }
        }
      } catch {
        setSession(null)
        setUser(null)
        setProfile(null)
        clearCurrentProfileCache()
      } finally {
        initialLoadCompleteRef.current = true
        setLoading(false)
      }
    }

    initializeAuth()

    return () => subscription.unsubscribe()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!user?.id) {
      setProfile(null)
      return undefined
    }
    const cached = getCurrentProfileCache(user.id)
    if (cached) setProfile(cached)
    const unsub = subscribeCurrentProfile((p) => {
      setProfile(p)
    })
    return () => {
      unsub()
    }
  }, [user?.id])

  const signUp = async (email: string, password: string, options?: { data?: any }) => {
    try {
      // Compute a stable redirect target. Force the custom domain if we're on github.io
      // Using Vite's injected BASE_URL to respect subfolder deployments (e.g., "/SatLog/")
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      const basePath = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '')
      const preferredOrigin = 'https://thinklytics.org'
      const currentOrigin = window.location.origin
      const originToUse = window.location.hostname.endsWith('github.io') ? preferredOrigin : currentOrigin
      const redirectUrl = `${originToUse}${basePath}/auth/callback`

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          ...options,
          emailRedirectTo: redirectUrl
        }
      })
      
      if (error) {
        // Handle specific error cases
        if (error.message.includes('User already registered')) {
          return { user: null, error: { ...error, message: 'An account with this email already exists. Please sign in instead.' } as AuthError }
        }
        if (error.message.includes('Unable to validate email address')) {
          return { user: null, error: { ...error, message: 'Please enter a valid email address.' } as AuthError }
        }
        if (error.message.includes('Password should be at least')) {
          return { user: null, error: { ...error, message: 'Password must be at least 6 characters long.' } as AuthError }
        }
        return { user: null, error }
      }
      
      return { user: data.user, error: null }
    } catch (error) {
      return { user: null, error: error as AuthError }
    }
    // Don't set loading to false here - let the auth state change handler do it
  }

  const signIn = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })
      
      if (error) {
        // Handle specific error cases
        if (error.message.includes('Invalid login credentials')) {
          return { user: null, error: { ...error, message: 'Invalid email or password. Please check your credentials and try again.' } as AuthError }
        }
        if (error.message.includes('Email not confirmed')) {
          return { user: null, error: { ...error, message: 'Please check your email and click the confirmation link before signing in.' } as AuthError }
        }
        return { user: null, error }
      }
      
      return { user: data.user, error: null }
    } catch (error) {
      return { user: null, error: error as AuthError }
    }
    // Don't set loading to false here - let the auth state change handler do it
  }

  const signInWithGoogle = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      
      if (error) {
        return { error }
      }
      
      return { error: null }
    } catch (error) {
      return { error: error as AuthError }
    }
  }

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        return { error }
      }
      return { error: null }
    } catch (error) {
      return { error: error as AuthError }
    }
    // Don't set loading to false here - let the auth state change handler do it
  }

  const resetPassword = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
      })
      if (error) {
        return { error }
      }
      return { error: null }
    } catch (error) {
      return { error: error as AuthError }
    }
  }

  const value: AuthContextType = {
    user,
    session,
    profile,
    profileLoading,
    refreshProfile: () => refreshProfile(true),
    updateProfileCache: (patch) => {
      if (!user?.id) return null
      const next = patchCurrentProfileCache(user.id, patch, user)
      if (next) setProfile(next)
      return next
    },
    loading,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
    resetPassword
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
} 