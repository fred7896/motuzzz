import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, UpdateDateColumn, Index } from 'typeorm';
import { User } from './User.entity';

export enum LeaderboardType {
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  ALL_TIME = 'all_time'
}

@Entity('leaderboards')
@Index(['leaderboardType', 'periodStart', 'rank'])
export class Leaderboard {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({
    name: 'leaderboard_type',
    type: 'enum',
    enum: LeaderboardType
  })
  leaderboardType: LeaderboardType;

  @Column({ name: 'period_start', type: 'date', nullable: true })
  periodStart: string | null;

  @Column({ default: 0 })
  score: number;

  @Column({ default: 0 })
  rank: number;

  @Column({ name: 'games_played', default: 0 })
  gamesPlayed: number;

  @Column({ default: 0 })
  wins: number;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  // Relation
  @ManyToOne(() => User, user => user.leaderboards, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}