import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './components/ui';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { useTheme } from './hooks/useTheme';
import AppRoutes from './routes/AppRoutes';

function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="top-center"
      offset={14}
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'font-sans !rounded-xl !border !border-zinc-200/90 dark:!border-zinc-700/80 !bg-white dark:!bg-zinc-900 !text-zinc-900 dark:!text-zinc-100 !shadow-lg dark:!shadow-2xl !text-[13px] !px-5 !py-3.5 !pr-11 !gap-3',
          title: '!font-medium !tracking-[-0.01em] !text-zinc-900 dark:!text-zinc-100',
          description: '!text-zinc-500 dark:!text-zinc-400 !text-xs !mt-0.5',
          closeButton:
            '!left-auto !right-3 !top-1/2 !-translate-y-1/2 !transform !h-6 !w-6 !rounded-md !border-0 !bg-transparent !text-zinc-400 hover:!bg-zinc-100 hover:!text-zinc-700 dark:hover:!bg-zinc-800 dark:hover:!text-zinc-100 !transition-colors',
          success:
            '[&_[data-icon]]:!text-emerald-600 dark:[&_[data-icon]]:!text-emerald-400',
          error:
            '[&_[data-icon]]:!text-red-600 dark:[&_[data-icon]]:!text-red-400',
          warning:
            '[&_[data-icon]]:!text-amber-600 dark:[&_[data-icon]]:!text-amber-400',
          info: '[&_[data-icon]]:!text-zinc-600 dark:[&_[data-icon]]:!text-zinc-300',
        },
      }}
    />
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
            <AppToaster />
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
