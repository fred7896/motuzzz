import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { ThemeMode, Toast, ToastType, ModalState, ModalType } from '@/types';

// UI state interface
interface UIState {
  // Theme
  theme: ThemeMode;
  
  // Modals
  modal: ModalState;
  
  // Toasts
  toasts: Toast[];
  
  // Sidebar (mobile)
  isSidebarOpen: boolean;
  
  // Settings
  settings: {
    hardMode: boolean;
    highContrastMode: boolean;
    animations: boolean;
    soundEffects: boolean;
  };
  
  // Loading states
  isGlobalLoading: boolean;
}

// UI actions interface
interface UIActions {
  // Theme
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  
  // Modals
  openModal: (type: ModalType, data?: Record<string, unknown>) => void;
  closeModal: () => void;
  
  // Toasts
  addToast: (message: string, type?: ToastType, duration?: number) => void;
  removeToast: (id: string) => void;
  clearToasts: () => void;
  
  // Sidebar
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  
  // Settings
  updateSettings: (settings: Partial<UIState['settings']>) => void;
  toggleHardMode: () => void;
  toggleHighContrastMode: () => void;
  toggleAnimations: () => void;
  toggleSoundEffects: () => void;
  
  // Global loading
  setGlobalLoading: (loading: boolean) => void;
}

// Combined store type
type UIStore = UIState & UIActions;

// Generate unique ID for toasts
const generateId = () => Math.random().toString(36).substring(2, 9);

// Default toast duration
const DEFAULT_TOAST_DURATION = 3000;

// Initial state
const initialState: UIState = {
  theme: 'system',
  modal: {
    isOpen: false,
    type: null,
    data: undefined,
  },
  toasts: [],
  isSidebarOpen: false,
  settings: {
    hardMode: false,
    highContrastMode: false,
    animations: true,
    soundEffects: true,
  },
  isGlobalLoading: false,
};

// Create UI store
export const useUIStore = create<UIStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      /**
       * Set theme
       */
      setTheme: (theme: ThemeMode) => {
        set({ theme });
        applyTheme(theme);
      },

      /**
       * Toggle between light and dark theme
       */
      toggleTheme: () => {
        const currentTheme = get().theme;
        let newTheme: ThemeMode;
        
        if (currentTheme === 'system') {
          newTheme = 'dark';
        } else if (currentTheme === 'dark') {
          newTheme = 'light';
        } else {
          newTheme = 'system';
        }
        
        set({ theme: newTheme });
        applyTheme(newTheme);
      },

      /**
       * Open modal
       */
      openModal: (type: ModalType, data?: Record<string, unknown>) => {
        set({
          modal: {
            isOpen: true,
            type,
            data,
          },
        });
      },

      /**
       * Close modal
       */
      closeModal: () => {
        set({
          modal: {
            isOpen: false,
            type: null,
            data: undefined,
          },
        });
      },

      /**
       * Add toast notification
       */
      addToast: (message: string, type: ToastType = 'info', duration: number = DEFAULT_TOAST_DURATION) => {
        const id = generateId();
        const toast: Toast = { id, message, type, duration };
        
        set((state) => ({
          toasts: [...state.toasts, toast],
        }));
        
        // Auto-remove toast after duration
        if (duration > 0) {
          setTimeout(() => {
            get().removeToast(id);
          }, duration);
        }
      },

      /**
       * Remove toast by ID
       */
      removeToast: (id: string) => {
        set((state) => ({
          toasts: state.toasts.filter((toast) => toast.id !== id),
        }));
      },

      /**
       * Clear all toasts
       */
      clearToasts: () => {
        set({ toasts: [] });
      },

      /**
       * Toggle sidebar
       */
      toggleSidebar: () => {
        set((state) => ({ isSidebarOpen: !state.isSidebarOpen }));
      },

      /**
       * Set sidebar open state
       */
      setSidebarOpen: (open: boolean) => {
        set({ isSidebarOpen: open });
      },

      /**
       * Update settings
       */
      updateSettings: (settings: Partial<UIState['settings']>) => {
        set((state) => ({
          settings: { ...state.settings, ...settings },
        }));
      },

      /**
       * Toggle hard mode
       */
      toggleHardMode: () => {
        set((state) => ({
          settings: { ...state.settings, hardMode: !state.settings.hardMode },
        }));
      },

      /**
       * Toggle high contrast mode
       */
      toggleHighContrastMode: () => {
        const newValue = !get().settings.highContrastMode;
        set((state) => ({
          settings: { ...state.settings, highContrastMode: newValue },
        }));
        
        // Apply high contrast mode to document
        if (newValue) {
          document.documentElement.setAttribute('data-high-contrast', 'true');
        } else {
          document.documentElement.removeAttribute('data-high-contrast');
        }
      },

      /**
       * Toggle animations
       */
      toggleAnimations: () => {
        set((state) => ({
          settings: { ...state.settings, animations: !state.settings.animations },
        }));
      },

      /**
       * Toggle sound effects
       */
      toggleSoundEffects: () => {
        set((state) => ({
          settings: { ...state.settings, soundEffects: !state.settings.soundEffects },
        }));
      },

      /**
       * Set global loading state
       */
      setGlobalLoading: (loading: boolean) => {
        set({ isGlobalLoading: loading });
      },
    }),
    {
      name: 'ui-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        settings: state.settings,
      }),
      onRehydrateStorage: () => (state) => {
        // Apply theme on rehydration
        if (state) {
          applyTheme(state.theme);
          
          // Apply high contrast if enabled
          if (state.settings.highContrastMode) {
            document.documentElement.setAttribute('data-high-contrast', 'true');
          }
        }
      },
    }
  )
);

// Helper function to apply theme to document
function applyTheme(theme: ThemeMode) {
  const root = document.documentElement;
  
  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  } else {
    root.setAttribute('data-theme', theme);
  }
}

// Selectors
export const selectTheme = (state: UIStore) => state.theme;
export const selectModal = (state: UIStore) => state.modal;
export const selectToasts = (state: UIStore) => state.toasts;
export const selectIsSidebarOpen = (state: UIStore) => state.isSidebarOpen;
export const selectSettings = (state: UIStore) => state.settings;
export const selectIsGlobalLoading = (state: UIStore) => state.isGlobalLoading;

export default useUIStore;