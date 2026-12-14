// Shared Supabase browser client — auth session, fetch wrapper, and debug payload logging.
import { createClient } from '@supabase/supabase-js'

// Cloud Supabase configuration - try both VITE_ and NEXT_PUBLIC_ prefixes
export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 
                   import.meta.env.NEXT_PUBLIC_SUPABASE_URL
export const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
export const debugSupabaseQueries =
  String(import.meta.env.VITE_DEBUG_SUPABASE_QUERIES || '').toLowerCase() === 'true'

export function logSupabasePayload(
  feature: string,
  table: string,
  mode: string,
  trigger: string,
  data: unknown,
  options?: { heavyFieldsIncluded?: boolean },
) {
  if (!debugSupabaseQueries) return
  const rows = Array.isArray(data) ? data.length : data ? 1 : 0
  let bytes = 0
  try {
    bytes = JSON.stringify(data ?? null).length
  } catch {
    bytes = -1
  }
  // Debug logging disabled (was used only for investigation)
}

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(`Missing Supabase environment variables. 
  
Please create a .env.local file with:
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key`)
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    // Use a project-specific storage key to avoid collisions with other apps
    storageKey: 'satlog-auth',
    // Disable debug mode to reduce console spam
    debug: false,
    flowType: 'pkce'
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  },
  // Add global settings for better error handling and connection management
  global: {
    headers: {
      'x-my-custom-header': 'sat-master-log',
    },
    fetch: (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof Request
            ? input.url
            : input instanceof URL
              ? input.toString()
              : ''
      const nextInit: RequestInit = { ...init }
      // Edge functions reject our custom header; drop it for /functions/v1/ only.
      if (
        url.includes('/functions/v1/') &&
        init.headers !== undefined &&
        init.headers !== null
      ) {
        const headers = new Headers(init.headers)
        headers.delete('x-my-custom-header')
        headers.delete('X-My-Custom-Header')
        nextInit.headers = headers
      }
      return fetch(input, {
        ...nextInit,
        signal: nextInit.signal ?? AbortSignal.timeout(30000),
      }).catch(error => {
        // Handle network errors more gracefully
        if (error.name === 'AbortError') {
          throw new Error('Request timeout - please check your connection');
        }
        if (error.message.includes('ERR_INSUFFICIENT_RESOURCES')) {
          throw new Error('Too many requests - please wait a moment and try again');
        }
        throw error;
      });
    }
  },
  // Reduce the number of concurrent connections
  db: {
    schema: 'public'
  }
})

// Keep schema-specific data access in repository/hook modules rather than this client singleton.