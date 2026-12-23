import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '5xl' | 'full';
  /** 'none' = no dimming behind the dialog; 'dim' = light scrim */
  backdrop?: 'none' | 'dim';
}

export function BaseModal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'md',
  backdrop = 'dim',
}: BaseModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const handleFocusTrap = (event: KeyboardEvent) => {
      if (!modalRef.current || !isOpen) return;

      const focusableElements = modalRef.current.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      const firstElement = focusableElements[0] as HTMLElement | undefined;
      const lastElement = focusableElements[focusableElements.length - 1] as
        | HTMLElement
        | undefined;

      if (event.key === 'Tab' && firstElement && lastElement) {
        if (event.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement.focus();
            event.preventDefault();
          }
        } else if (document.activeElement === lastElement) {
          firstElement.focus();
          event.preventDefault();
        }
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.addEventListener('keydown', handleFocusTrap);
      document.body.style.overflow = 'hidden';
    } else {
      document.removeEventListener('keydown', handleEscape);
      document.removeEventListener('keydown', handleFocusTrap);
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.removeEventListener('keydown', handleFocusTrap);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-2xl',
    '5xl': 'max-w-5xl',
    full: 'max-w-[min(100%,calc(100vw-2rem))]',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6"
      onClick={handleOverlayClick}
    >
      <div
        className={
          backdrop === 'none'
            ? 'absolute inset-0 bg-transparent'
            : 'absolute inset-0 bg-gray-900/40 backdrop-blur-[2px]'
        }
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        ref={modalRef}
        className={`relative z-10 w-full sm:my-auto ${maxWidthClasses[maxWidth]} max-h-[90vh] sm:max-h-[calc(100vh-4rem)] flex flex-col min-h-0`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        {/* Mobile floating close button matching bottom-sheet pattern */}
        <button
          type="button"
          onClick={onClose}
          className="sm:hidden mb-3 mx-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900/80 text-white shadow-lg backdrop-blur-sm transition-transform active:scale-95 cursor-pointer"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="bg-card rounded-t-2xl sm:rounded-xl shadow-2xl border-t sm:border border-zinc-200/80 dark:border-zinc-800 flex flex-col min-h-0 max-h-full overflow-hidden">
          <div className="flex shrink-0 items-center justify-between px-5 py-4 border-b border-zinc-200/70 dark:border-zinc-800">
            <h2
              id="modal-title"
              className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 truncate pr-2"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 overflow-y-auto flex-1 min-h-0">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
