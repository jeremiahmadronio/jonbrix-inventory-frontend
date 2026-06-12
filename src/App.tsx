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
            'font-sans !rounded-xl !border !border-zinc-800 dark:!border-zinc-700 !bg-zinc-950 dark:!bg-zinc-800 !text-zinc-50 !shadow-2xl !text-[13px] !px-5 !py-3.5 !pr-11 !gap-3',
          title: '!font-medium !tracking-[-0.01em] !text-zinc-50',
          description: '!text-zinc-400 !text-xs !mt-0.5',
          closeButton:
            '!left-auto !right-3 !top-1/2 !-translate-y-1/2 !transform !h-6 !w-6 !rounded-md !border-0 !bg-transparent !text-zinc-400 hover:!bg-zinc-800 hover:!text-zinc-100 !transition-colors',
          success: '[&_[data-icon]]:!text-emerald-400',
          error: '[&_[data-icon]]:!text-red-400',
          warning: '[&_[data-icon]]:!text-amber-400',
          info: '[&_[data-icon]]:!text-zinc-300',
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
