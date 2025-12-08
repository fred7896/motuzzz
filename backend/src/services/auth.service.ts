import bcrypt from 'bcrypt';
import jwt, { Secret } from 'jsonwebtoken';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User.entity';
import { RefreshToken } from '../entities/RefreshToken.entity';
import { validateEmail, validateUsername, validatePassword } from '../utils/validators';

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