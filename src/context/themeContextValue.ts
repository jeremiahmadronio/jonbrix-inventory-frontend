import { createContext } from 'react';

export type Theme = 'dark' | 'light' | 'system';
export type FontSize = 'small' | 'medium' | 'large' | 'extra-large';

export interface ThemeProviderState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  accentColor: string;
  setAccentColor: (color: string) => void;
  isCompact: boolean;
  setIsCompact: (compact: boolean) => void;
  fontSize: FontSize;
  setFontSize: (size: FontSize) => void;
}

const initialState: ThemeProviderState = {
  theme: 'system',
  setTheme: () => null,
  accentColor: 'blue',
  setAccentColor: () => null,
  isCompact: false,
  setIsCompact: () => null,
  fontSize: 'medium',
  setFontSize: () => null,
};

export const ThemeProviderContext =
  createContext<ThemeProviderState>(initialState);
