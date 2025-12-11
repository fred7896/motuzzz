import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { GameParticipation } from './GameParticipation.entity';
import { Friendship } from './Friendship.entity';
import { UserAchievement } from './UserAchievement.entity';
import { Leaderboard } from './Leaderboard.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 255 })
  email: string;

  @Column({ unique: true, length: 50 })
  username: string;

  @Column({ name: 'password_hash', length: 255 })
  passwordHash: string;

  @Column({ name: 'avatar_url', type: 'varchar', length: 500, nullable: true })
  avatarUrl: string | null;

  @Column({ name: 'elo_rating', default: 1000 })
  eloRating: number;

  @Column({ name: 'game_nickname', type: 'varchar', length: 50, nullable: true })
  gameNickname: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({ name: 'last_login', type: 'timestamp', nullable: true })
  lastLogin: Date | null;

  @Column({ name: 'email_verified', default: false })
  emailVerified: boolean;

  @Column({ name: 'reset_token', type: 'varchar', length: 255, nullable: true })
  resetToken: string | null;

  @Column({ name: 'reset_token_expiry', type: 'timestamp', nullable: true })
  resetTokenExpiry: Date | null;

  // Relations
  @OneToMany(() => GameParticipation, participation => participation.user)
  participations: GameParticipation[];

  @OneToMany(() => Friendship, friendship => friendship.user)
  friendships: Friendship[];

  @OneToMany(() => UserAchievement, userAchievement => userAchievement.user)
  achievements: UserAchievement[];

  @OneToMany(() => Leaderboard, leaderboard => leaderboard.user)
  leaderboards: Leaderboard[];
}