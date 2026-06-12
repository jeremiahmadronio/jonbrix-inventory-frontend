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
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            'font-sans !rounded-lg !border !border-zinc-200/90 dark:!border-zinc-800 !bg-white dark:!bg-zinc-900 !text-zinc-900 dark:!text-zinc-100 !shadow-lg !text-sm',
          description: '!text-zinc-500 dark:!text-zinc-400 !text-xs',
          success: '[&_[data-icon]]:!text-emerald-600 dark:[&_[data-icon]]:!text-emerald-400',
          error: '[&_[data-icon]]:!text-red-600 dark:[&_[data-icon]]:!text-red-400',
          warning: '[&_[data-icon]]:!text-amber-600 dark:[&_[data-icon]]:!text-amber-400',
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
