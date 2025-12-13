// TODO: remove unused import
// import api, { tokenStorage, parseApiError, ApiError } from './api';
import api, { tokenStorage, parseApiError } from './api';
import { User, AuthResponse, LoginCredentials, RegisterCredentials } from '@/types';

// Auth API endpoints
const AUTH_ENDPOINTS = {
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  LOGOUT: '/auth/logout',
  REFRESH: '/auth/refresh',
  ME: '/auth/me',
  CHANGE_PASSWORD: '/auth/change-password',
  FORGOT_PASSWORD: '/auth/forgot-password',
  RESET_PASSWORD: '/auth/reset-password',
};

// Auth service
const authService = {
  /**
   * Login user with email and password
   */
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    try {
      const response = await api.post<AuthResponse>(AUTH_ENDPOINTS.LOGIN, credentials);
      // TODO: remove unused variable
      // const { accessToken, refreshToken, user } = response.data;
      const { accessToken, refreshToken } = response.data;
      
      // Store tokens
      tokenStorage.setTokens(accessToken, refreshToken);
      
      return response.data;
    } catch (error) {
      throw parseApiError(error);
    }
  },

  /**
   * Register new user
   */
  register: async (credentials: RegisterCredentials): Promise<AuthResponse> => {
    try {
      const response = await api.post<AuthResponse>(AUTH_ENDPOINTS.REGISTER, credentials);
      const { accessToken, refreshToken } = response.data;
      
      // Store tokens
      tokenStorage.setTokens(accessToken, refreshToken);
      
      return response.data;
    } catch (error) {
      throw parseApiError(error);
    }
  },

  /**
   * Logout user
   */
  logout: async (): Promise<void> => {
    try {
      const refreshToken = tokenStorage.getRefreshToken();
      if (refreshToken) {
        await api.post(AUTH_ENDPOINTS.LOGOUT, { refreshToken });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always clear tokens on logout
      tokenStorage.clearTokens();
    }
  },

  /**
   * Get current authenticated user
   */
  getCurrentUser: async (): Promise<User> => {
    try {
      const response = await api.get<{ user: User }>(AUTH_ENDPOINTS.ME);
      return response.data.user;
    } catch (error) {
      throw parseApiError(error);
    }
  },

  /**
   * Refresh access token
   */
  refreshToken: async (): Promise<string | null> => {
    try {
      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        return null;
      }

      const response = await api.post<{ accessToken: string; refreshToken: string }>(
        AUTH_ENDPOINTS.REFRESH,
        { refreshToken }
      );

      const { accessToken, refreshToken: newRefreshToken } = response.data;
      tokenStorage.setTokens(accessToken, newRefreshToken);

      return accessToken;
    } catch (error) {
      tokenStorage.clearTokens();
      throw parseApiError(error);
    }
  },

  /**
   * Change user password
   */
  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    try {
      await api.post(AUTH_ENDPOINTS.CHANGE_PASSWORD, {
        currentPassword,
        newPassword,
      });
    } catch (error) {
      throw parseApiError(error);
    }
  },

  /**
   * Request password reset email
   */
  forgotPassword: async (email: string): Promise<void> => {
    try {
      await api.post(AUTH_ENDPOINTS.FORGOT_PASSWORD, { email });
    } catch (error) {
      throw parseApiError(error);
    }
  },

  /**
   * Reset password with token
   */
  resetPassword: async (token: string, newPassword: string): Promise<void> => {
    try {
      await api.post(AUTH_ENDPOINTS.RESET_PASSWORD, {
        token,
        newPassword,
      });
    } catch (error) {
      throw parseApiError(error);
    }
  },

  /**
   * Check if user is authenticated
   */
  isAuthenticated: (): boolean => {
    return tokenStorage.isAuthenticated();
  },

  /**
   * Validate current token by making a request
   */
  validateToken: async (): Promise<boolean> => {
    try {
      await authService.getCurrentUser();
      return true;
    } catch {
      return false;
    }
  },
};

export default authService;