import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

export enum Difficulty {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard'
}

@Entity('daily_words')
export class DailyWord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 10 })
  word: string;

  @Column({ type: 'date', unique: true })
  date: string;

  @Column({
    type: 'enum',
    enum: Difficulty,
    default: Difficulty.MEDIUM
  })
  difficulty: Difficulty;

  @Column({ name: 'play_count', default: 0 })
  playCount: number;

  @Column({ name: 'success_rate', type: 'decimal', precision: 5, scale: 2, nullable: true })
  successRate: number | null;
}