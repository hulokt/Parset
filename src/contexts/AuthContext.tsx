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

  // Debug logger - logs with timestamp
  const authLog = (message: string, data?: any) => {
    const timestamp = new Date().toISOString()
    console.log(`[AUTH ${timestamp}] ${message}`, data !== undefined ? data : '')
  }

  useEffect(() => {
    authLog('🚀 AuthProvider useEffect starting')
    authLog('📍 Current URL:', window.location.href)
    authLog('💾 Checking localStorage for satlog-auth key:', localStorage.getItem('satlog-auth') ? 'EXISTS' : 'NOT FOUND')
    
    // Set up the auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        authLog(`📢 onAuthStateChange fired - Event: ${event}`, {
          hasSession: !!nextSession,
          userId: nextSession?.user?.id,
          userEmail: nextSession?.user?.email,
          initialLoadComplete: initialLoadCompleteRef.current
        })
        
        // Handle different auth events appropriately
        switch (event) {
          case 'SIGNED_OUT':
            authLog('🚪 SIGNED_OUT event - clearing session')
            setSession(null)
            setUser(null)
            // Only set loading false if initial load is complete
            if (initialLoadCompleteRef.current) {
              authLog('✅ Initial load complete, setting loading=false')
              setLoading(false)
            } else {
              authLog('⏳ Initial load NOT complete, NOT setting loading=false')
            }
            break
          case 'SIGNED_IN':
          case 'TOKEN_REFRESHED':
          case 'USER_UPDATED':
            authLog(`✅ ${event} event - setting session`, { userId: nextSession?.user?.id })
            setSession(nextSession)
            setUser(nextSession?.user ?? null)
            setLoading(false)
            break
          case 'INITIAL_SESSION':
            authLog('🔄 INITIAL_SESSION event', { hasSession: !!nextSession, userId: nextSession?.user?.id })
            // This event fires when the page loads - let initializeAuth handle loading state
            // Only update session/user if we have a valid session
            if (nextSession) {
              authLog('✅ INITIAL_SESSION has session, updating state')
              setSession(nextSession)
              setUser(nextSession.user)
            } else {
              authLog('⚠️ INITIAL_SESSION has NO session')
            }
            // Don't set loading to false here - let initializeAuth do it
            authLog('⏳ NOT setting loading=false (letting initializeAuth handle it)')
            break
          default:
            authLog(`❓ Unknown event: ${event}`)
            // For any other events, update session if available
            if (nextSession) {
              setSession(nextSession)
              setUser(nextSession?.user ?? null)
            }
        }
      }
    )

    const initializeAuth = async () => {
      authLog('🔧 initializeAuth starting')
      try {
        // Small delay to ensure localStorage is ready (helps with some browsers/environments)
        authLog('⏱️ Waiting 50ms for localStorage...')
        await new Promise(resolve => setTimeout(resolve, 50))
        
        authLog('📥 Calling supabase.auth.getSession()...')
        // Get initial session from storage
        const { data: { session: initialSession }, error: sessionError } = await supabase.auth.getSession()

        authLog('📤 getSession() returned:', {
          hasSession: !!initialSession,
          userId: initialSession?.user?.id,
          userEmail: initialSession?.user?.email,
          expiresAt: initialSession?.expires_at,
          error: sessionError?.message
        })

        // If there's an error getting session, just log it but don't sign out
        if (sessionError) {
          authLog('❌ Error getting session:', sessionError.message)
        }

        // Set session and user from the getSession result
        authLog('📝 Setting session and user state')
        setSession(initialSession ?? null)
        setUser(initialSession?.user ?? null)

        // If the user just confirmed email, patch missing display name from localStorage once
        if (initialSession?.user) {
          authLog('👤 User found, checking display name...')
          try {
            const metadata = initialSession.user.user_metadata || {}
            const hasDisplayName = Boolean(metadata.name || metadata.display_name || metadata.full_name)
            const pendingName = localStorage.getItem('satlog:pendingDisplayName')
            authLog('📋 Display name check:', { hasDisplayName, pendingName })
            if (!hasDisplayName && pendingName) {
              authLog('🔄 Updating display name...')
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
              authLog('✅ Display name updated')
            }
          } catch (updateError) {
            // Don't sign out if updating display name fails - it's not critical
            authLog('⚠️ Error updating display name:', updateError)
          }
        } else {
          authLog('⚠️ No user found in session')
        }
      } catch (error) {
        // Only log the error, don't sign out the user
        authLog('❌ Auth initialization error:', error)
        setSession(null)
        setUser(null)
      } finally {
        // Mark initial load as complete and stop loading
        authLog('🏁 initializeAuth complete - setting initialLoadComplete=true, loading=false')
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