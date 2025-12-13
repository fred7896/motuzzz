import { useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { LoginCredentials, RegisterCredentials } from '@/types';
// TODO: remove unused import
// import { connectSocket, disconnectSocket } from '@/services/socket';
import { connectSocket } from '@/services/socket';
import authService from '@/services/auth.service';

/**
 * Custom hook for authentication
 */
export const useAuth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  const {
    user,
    isAuthenticated,
    isLoading,
    error,
    isInitialized,
    login: storeLogin,
    register: storeRegister,
    logout: storeLogout,
    checkAuth,
    updateUser,
    clearError,
  } = useAuthStore();

  // Check authentication on mount
  useEffect(() => {
    if (!isInitialized) {
      checkAuth();
    }
  }, [isInitialized, checkAuth]);

  // Connect/disconnect socket based on auth state
  useEffect(() => {
    if (isAuthenticated) {
      connectSocket();
    }
    // Do not disconnect on unmount or re-render, only on explicit logout
  }, [isAuthenticated]);

  /**
   * Login handler
   */
  const login = useCallback(
    async (credentials: LoginCredentials) => {
      try {
        await storeLogin(credentials);
        
        // Redirect to intended page or home
        const from = (location.state as { from?: string })?.from || '/';
        navigate(from, { replace: true });
      } catch (error) {
        // Error is handled in store
        throw error;
      }
    },
    [storeLogin, navigate, location.state]
  );

  /**
   * Register handler
   */
  const register = useCallback(
    async (credentials: RegisterCredentials) => {
      try {
        await storeRegister(credentials);
        navigate('/', { replace: true });
      } catch (error) {
        // Error is handled in store
        throw error;
      }
    },
    [storeRegister, navigate]
  );

  /**
   * Logout handler
   */
  const logout = useCallback(async () => {
    await storeLogout();
    navigate('/login', { replace: true });
  }, [storeLogout, navigate]);

  /**
   * Require authentication - redirect to login if not authenticated
   */
  const requireAuth = useCallback(() => {
    if (isInitialized && !isAuthenticated) {
      navigate('/login', { state: { from: location.pathname } });
      return false;
    }
    return true;
  }, [isInitialized, isAuthenticated, navigate, location.pathname]);

  /**
   * Forgot password handler
   */
  const forgotPassword = useCallback(
    async (email: string) => {
      try {
        await authService.forgotPassword(email);
      } catch (error) {
        // Error is handled in store
        throw error;
      }
    },
    []
  );

  /**
   * Reset password handler
   */
  const resetPassword = useCallback(
    async (token: string, newPassword: string) => {
      try {
        await authService.resetPassword(token, newPassword);
      } catch (error) {
        // Error is handled in store
        throw error;
      }
    },
    []
  );

  /**
   * Require guest - redirect to home if authenticated
   */
  const requireGuest = useCallback(() => {
    if (isInitialized && isAuthenticated) {
      navigate('/', { replace: true });
      return false;
    }
    return true;
  }, [isInitialized, isAuthenticated, navigate]);

  return {
    // State
    user,
    isAuthenticated,
    isLoading,
    error,
    isInitialized,

    // Actions
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    updateUser,
    clearError,
    checkAuth,
    
    // Helpers
    requireAuth,
    requireGuest,
  };
};

export default useAuth;