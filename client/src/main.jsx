/**
 * main.jsx
 *
 * Application entry point — mounts React into the DOM.
 *
 * Providers wrapped here (outermost to innermost):
 * 1. QueryClientProvider — TanStack Query for server state management
 * 2. BrowserRouter — React Router for client-side navigation
 * 3. AuthProvider — global authentication state (from contexts/AuthContext)
 * 4. Toaster — react-hot-toast notifications
 * 5. App — the actual application
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { Toaster } from 'react-hot-toast'

import App from './App.jsx'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { LocationProvider } from './contexts/LocationContext.jsx'
import './styles/index.css'

/**
 * TanStack Query client configuration.
 *
 * staleTime: 5min — cached data is considered fresh for 5 minutes.
 *   After that, TanStack will re-fetch in the background.
 *
 * retry: 1 — if a request fails, try once more before showing an error.
 *   Set to false for auth requests (login failures shouldn't retry).
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,  // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false, // Don't refetch just because user switched tabs
    },
    mutations: {
      retry: 0,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <LocationProvider>
            <App />
          </LocationProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                borderRadius: '12px',
                fontFamily: 'Inter, sans-serif',
                fontSize: '14px',
              },
              success: {
                iconTheme: { primary: '#22c55e', secondary: '#fff' },
              },
              error: {
                iconTheme: { primary: '#ef4444', secondary: '#fff' },
              },
            }}
          />
        </AuthProvider>
      </BrowserRouter>
      {/* Only shows in development — remove in production builds */}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  </React.StrictMode>
)

