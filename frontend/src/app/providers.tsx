'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LanguageProvider, type Language } from '@/context/LanguageContext';
import { ErrorBoundary } from '@/components/errors/ErrorBoundary';
import { useGlobalErrorHandler, getErrorMessage } from '@/hooks/common/useGlobalErrorHandler';

/**
 * Error handler component that displays errors via toast.
 */
function GlobalErrorHandler({ children }: { children: React.ReactNode }) {
  useGlobalErrorHandler((error: Error) => {
    toast.error(getErrorMessage(error), {
      duration: 5000,
      richColors: true,
    });
  });

  return <>{children}</>;
}

type ProvidersProps = {
  children: React.ReactNode;
  initialLanguage?: Language;
};

export function Providers({ children, initialLanguage }: ProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
            gcTime: 300_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider>
            <LanguageProvider initialLanguage={initialLanguage}>
              <Toaster position="top-right" richColors closeButton />
              <GlobalErrorHandler>{children}</GlobalErrorHandler>
            </LanguageProvider>
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
