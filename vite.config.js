import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: '/',
  
  // Optimize bundle splitting for better memory usage
  build: {
    target: 'esnext',
    sourcemap: false, // Disable sourcemaps in production
    modulePreload: {
      resolveDependencies: (_filename, deps) =>
        deps.filter(dep => !/(pdf-utils|html2canvas|motion|charts)/.test(dep))
    },
    rollupOptions: {
      output: {
        manualChunks: {
          // Core React libs
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          
          // Chart libraries (lazy load)
          'charts': ['chart.js', 'react-chartjs-2'],
          
          // PDF generation (lazy load)
          'pdf-utils': ['jspdf'],
          
          // UI libraries. Keep animation engines separate so the public hero
          // can use lucide icons without pulling dashboard/sidebar motion code.
          'ui-icons': ['lucide-react'],
          'motion': ['framer-motion', 'motion'],
          
          // Search and data
          'data-libs': ['fuse.js'],
          
          // Supabase
          'supabase': ['@supabase/supabase-js']
        }
      }
    },
    chunkSizeWarningLimit: 500,
    
    // Reduce bundle size
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true, // Remove console.logs in production
        drop_debugger: true,
        pure_funcs: ['console.log', 'console.info', 'console.debug']
      }
    }
  },
  
  // Optimize dependencies
  optimizeDeps: {
    include: [
      'react',
      'react-dom', 
      'react-router-dom',
      '@supabase/supabase-js'
    ],
    exclude: [
      'jspdf',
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