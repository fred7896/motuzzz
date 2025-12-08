import { Request, Response } from 'express';
import authService from '../services/auth.service';
import { validateEmail, validateUsername, validatePassword } from '../utils/validators';

class AuthController {
  async register(req: Request, res: Response) {
    try {
      const { email, username, password } = req.body;

      // Validations
      if (!validateEmail(email)) {
        return res.status(400).json({ error: 'Invalid email format' });
      }

      if (!validateUsername(username)) {
        return res.status(400).json({ error: 'Invalid username format (3-20 characters, alphanumeric + underscore)' });
      }

      const passwordValidation = validatePassword(password);
      if (!passwordValidation.valid) {
        return res.status(400).json({ errors: passwordValidation.errors });
      }

      // Register
      const result = await authService.register(email, username, password);

      // Don't return passwordHash
      const { passwordHash, ...userWithoutPassword } = result.user;

      res.status(201).json({
        user: userWithoutPassword,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      });
    } catch (error: any) {
      if (error.message === 'Email or username already exists') {
        return res.status(409).json({ error: error.message });
      }
      console.error('Registration error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async login(req: Request, res: Response) {
    try {
      const { emailOrUsername, password } = req.body;

      if (!emailOrUsername || !password) {
        return res.status(400).json({ error: 'Email/username and password are required' });
      }

      const result = await authService.login(emailOrUsername, password);

      // Don't return passwordHash
      const { passwordHash, ...userWithoutPassword } = result.user;

      res.json({
        user: userWithoutPassword,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      });
    } catch (error: any) {
      if (error.message === 'Invalid credentials') {
        return res.status(401).json({ error: 'Invalid email/username or password' });
      }
      console.error('Login error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async refresh(req: Request, res: Response) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({ error: 'Refresh token is required' });
      }

      const result = await authService.refreshAccessToken(refreshToken);

      res.json({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      });
    } catch (error: any) {
      if (error.message === 'Invalid refresh token' || error.message === 'Refresh token expired') {
        return res.status(401).json({ error: error.message });
      }
      console.error('Refresh error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async logout(req: Request, res: Response) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({ error: 'Refresh token is required' });
      }

      await authService.logout(refreshToken);

      res.json({ message: 'Logged out successfully' });
    } catch (error: any) {
      console.error('Logout error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async me(req: Request, res: Response) {
    // User is attached by authenticate middleware
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Don't return passwordHash
    const { passwordHash, ...userWithoutPassword } = req.user;

    res.json({ user: userWithoutPassword });
  }

  async forgotPassword(req: Request, res: Response) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      if (!validateEmail(email)) {
        return res.status(400).json({ error: 'Invalid email format' });
      }

      await authService.forgotPassword(email);

      res.json({ message: 'If an account with that email exists, a password reset link has been sent' });
    } catch (error: any) {
      console.error('Forgot password error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async resetPassword(req: Request, res: Response) {
    try {
      const { token, newPassword } = req.body;

      if (!token || !newPassword) {
        return res.status(400).json({ error: 'Token and new password are required' });
      }

      const passwordValidation = validatePassword(newPassword);
      if (!passwordValidation.valid) {
        return res.status(400).json({ errors: passwordValidation.errors });
      }

      await authService.resetPassword(token, newPassword);

      res.json({ message: 'Password reset successfully' });
    } catch (error: any) {
      if (error.message === 'Invalid or expired reset token' || error.message === 'Reset token has expired') {
        return res.status(400).json({ error: error.message });
      }
      console.error('Reset password error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

export default new AuthController();