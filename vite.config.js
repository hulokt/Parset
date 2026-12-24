import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import publicSiteMetadata from './scripts/publicSiteMetadata.mjs'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), publicSiteMetadata()],
  base: '/',
  // Lets a page built in one year match itself in the next (src/hooks/useYear.js).
  define: { __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()) },
  
  // Keep the public landing and app entry imports separate during minification.
  build: {
    target: 'esnext',
    sourcemap: false,
    chunkSizeWarningLimit: 500,
    minify: 'esbuild'
  },
  esbuild: mode === 'production' ? {
    drop: ['debugger'],
    pure: ['console.log', 'console.info', 'console.debug']
  } : undefined,
  
  // Optimize dependencies
  optimizeDeps: {
    include: [
      'react',
      'react-dom', 
      'react-router-dom',
      '@supabase/supabase-js'
    ],
    exclude: [
      'chart.js'
    ]
  },
  
  // Performance optimizations
  server: {
    fs: {
      strict: false
    }
  }
}))
