import React, { createContext, useContext, useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { User, Session, AuthError } from '@supabase/supabase-js'

interface AuthContextType {
  user: User | null
  session: Session | null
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
  const [loading, setLoading] = useState(true)
  const initialLoadCompleteRef = useRef(false)

  useEffect(() => {
    // DEBUG: Track auth flow (using console.error so it won't be stripped)
    console.error('[AUTH_DEBUG] Starting auth initialization, URL:', window.location.href)
    console.error('[AUTH_DEBUG] localStorage satlog-auth exists:', !!localStorage.getItem('satlog-auth'))
    
    // Set up the auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        console.error('[AUTH_DEBUG] onAuthStateChange:', event, 'hasSession:', !!nextSession, 'initialLoadComplete:', initialLoadCompleteRef.current)
        
        // Handle different auth events appropriately
        switch (event) {
          case 'SIGNED_OUT':
            console.error('[AUTH_DEBUG] SIGNED_OUT - clearing user')
            setSession(null)
            setUser(null)
            // Only set loading false if initial load is complete
            if (initialLoadCompleteRef.current) {
              setLoading(false)
            }
            break
          case 'SIGNED_IN':
          case 'TOKEN_REFRESHED':
          case 'USER_UPDATED':
            console.error('[AUTH_DEBUG]', event, '- setting user:', nextSession?.user?.email)
            setSession(nextSession)
            setUser(nextSession?.user ?? null)
            setLoading(false)
            break
          case 'INITIAL_SESSION':
            console.error('[AUTH_DEBUG] INITIAL_SESSION - hasSession:', !!nextSession)
            // This event fires when the page loads - let initializeAuth handle loading state
            // Only update session/user if we have a valid session
            if (nextSession) {
              setSession(nextSession)
              setUser(nextSession.user)
            }
            // Don't set loading to false here - let initializeAuth do it
            break
          default:
            console.error('[AUTH_DEBUG] Unknown event:', event)
            // For any other events, update session if available
            if (nextSession) {
              setSession(nextSession)
              setUser(nextSession?.user ?? null)
            }
        }
      }
    )

    const initializeAuth = async () => {
      console.error('[AUTH_DEBUG] initializeAuth starting')
      try {
        // Small delay to ensure localStorage is ready (helps with some browsers/environments)
        await new Promise(resolve => setTimeout(resolve, 50))
        
        // Get initial session from storage
        console.error('[AUTH_DEBUG] Calling getSession()...')
        const { data: { session: initialSession }, error: sessionError } = await supabase.auth.getSession()
        
        console.error('[AUTH_DEBUG] getSession() result - hasSession:', !!initialSession, 'error:', sessionError?.message)

        // If there's an error getting session, just log it but don't sign out
        if (sessionError) {
          console.error('[AUTH_DEBUG] Session error:', sessionError.message)
        }

        // Set session and user from the getSession result
        console.error('[AUTH_DEBUG] Setting user from getSession:', initialSession?.user?.email)
        setSession(initialSession ?? null)
        setUser(initialSession?.user ?? null)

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
          } catch (updateError) {
            console.error('[AUTH_DEBUG] Error updating display name:', updateError)
          }
        }
      } catch (error) {
        console.error('[AUTH_DEBUG] Auth initialization error:', error)
        setSession(null)
        setUser(null)
      } finally {
        // Mark initial load as complete and stop loading
        console.error('[AUTH_DEBUG] initializeAuth complete - setting loading=false')
        initialLoadCompleteRef.current = true
        setLoading(false)
      }
    }

    initializeAuth()

    return () => subscription.unsubscribe()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
      // Using Vite's injected BASE_URL to respect subfolder deployments
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      const basePath = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '')
      const preferredOrigin = 'https://thinklytics.org'
      const currentOrigin = window.location.origin
      const originToUse = window.location.hostname.endsWith('github.io') ? preferredOrigin : currentOrigin
      const redirectUrl = `${originToUse}${basePath}/auth/callback`

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          }
        }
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