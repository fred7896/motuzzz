import bcrypt from 'bcrypt';
import jwt, { Secret } from 'jsonwebtoken';
import crypto from 'crypto';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User.entity';
import { RefreshToken } from '../entities/RefreshToken.entity';
import { validateEmail, validateUsername, validatePassword } from '../utils/validators';
import emailService from './email.service';

class AuthService {
  private userRepository = AppDataSource.getRepository(User);
  private refreshTokenRepository = AppDataSource.getRepository(RefreshToken);

  async register(email: string, username: string, password: string): Promise<{ user: User; accessToken: string; refreshToken: string }> {
    // 1. Validate input data
    if (!validateEmail(email)) {
      throw new Error('Invalid email format');
    }
    if (!validateUsername(username)) {
      throw new Error('Invalid username format');
    }
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      throw new Error(passwordValidation.errors.join(', '));
    }

    // 2. Check uniqueness
    const existingUser = await this.userRepository.findOne({
      where: [{ email }, { username }]
    });
    if (existingUser) {
      throw new Error('Email or username already exists');
    }

    // 3. Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // 4. Create user
    const user = this.userRepository.create({
      email,
      username,
      passwordHash
    });
    await this.userRepository.save(user);

    // 5. Generate tokens
    const accessToken = this.generateAccessToken(user.id);
    const refreshToken = this.generateRefreshToken(user.id);

    // 6. Save refresh token
    await this.saveRefreshToken(user.id, refreshToken);

    // 7. Return user and tokens
    return { user, accessToken, refreshToken };
  }

  async login(emailOrUsername: string, password: string): Promise<{ user: User; accessToken: string; refreshToken: string }> {
    // 1. Find user
    const user = await this.userRepository.findOne({
      where: [
        { email: emailOrUsername },
        { username: emailOrUsername }
      ]
    });
    if (!user) {
      throw new Error('Invalid credentials');
    }

    // 2. Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      throw new Error('Invalid credentials');
    }

    // 3. Update last login
    user.lastLogin = new Date();
    await this.userRepository.save(user);

    // 4. Generate tokens
    const accessToken = this.generateAccessToken(user.id);
    const refreshToken = this.generateRefreshToken(user.id);

    // 5. Save refresh token
    await this.saveRefreshToken(user.id, refreshToken);

    // 6. Return user and tokens
    return { user, accessToken, refreshToken };
  }

  async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    // 1. Verify refresh token in DB
    const tokenRecord = await this.refreshTokenRepository.findOne({
      where: { token: refreshToken },
      relations: ['user']
    });
    if (!tokenRecord || tokenRecord.isRevoked) {
      throw new Error('Invalid refresh token');
    }

    // 2. Check if expired
    if (new Date() > tokenRecord.expiresAt) {
      throw new Error('Refresh token expired');
    }

    // 3. Generate new access token
    const accessToken = this.generateAccessToken(tokenRecord.userId);

    // 4. Generate new refresh token (rotation)
    const newRefreshToken = this.generateRefreshToken(tokenRecord.userId);

    // 5. Revoke old refresh token
    tokenRecord.isRevoked = true;
    await this.refreshTokenRepository.save(tokenRecord);

    // 6. Save new refresh token
    await this.saveRefreshToken(tokenRecord.userId, newRefreshToken);

    // 7. Return new tokens
    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string): Promise<void> {
    // Revoke the refresh token
    const tokenRecord = await this.refreshTokenRepository.findOne({
      where: { token: refreshToken }
    });
    if (tokenRecord) {
      tokenRecord.isRevoked = true;
      await this.refreshTokenRepository.save(tokenRecord);
    }
  }

  async forgotPassword(email: string): Promise<void> {
    // 1. Find user by email
    const user = await this.userRepository.findOne({
      where: { email }
    });
    if (!user) {
      // Don't reveal if email exists or not for security
      return;
    }

    // 2. Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date();
    resetTokenExpiry.setHours(resetTokenExpiry.getHours() + 1); // 1 hour expiry

    // 3. Save reset token
    user.resetToken = resetToken;
    user.resetTokenExpiry = resetTokenExpiry;
    await this.userRepository.save(user);

    // 4. Send email
    await emailService.sendPasswordResetEmail(email, resetToken);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    // 1. Find user by reset token
    const user = await this.userRepository.findOne({
      where: { resetToken: token }
    });
    if (!user || !user.resetTokenExpiry) {
      throw new Error('Invalid or expired reset token');
    }

    // 2. Check if token is expired
    if (new Date() > user.resetTokenExpiry) {
      throw new Error('Reset token has expired');
    }

    // 3. Validate new password
    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.valid) {
      throw new Error(passwordValidation.errors.join(', '));
    }

    // 4. Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // 5. Update user
    user.passwordHash = passwordHash;
    user.resetToken = null;
    user.resetTokenExpiry = null;
    await this.userRepository.save(user);
  }

  private generateAccessToken(userId: string): string {
    return (jwt.sign as any)({ userId }, process.env.JWT_SECRET!, {
      expiresIn: process.env.JWT_EXPIRE || '15m'
    });
  }

  private generateRefreshToken(userId: string): string {
    return (jwt.sign as any)({ userId }, process.env.JWT_REFRESH_SECRET!, {
      expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d'
    });
  }

  private async saveRefreshToken(userId: string, token: string): Promise<void> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const refreshToken = this.refreshTokenRepository.create({
      token,
      userId,
      expiresAt
    });
    await this.refreshTokenRepository.save(refreshToken);
  }
}

export default new AuthService();