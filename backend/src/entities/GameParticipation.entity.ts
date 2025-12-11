import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index, CreateDateColumn } from 'typeorm';
import { Game } from './Game.entity';
import { User } from './User.entity';

@Entity('game_participations')
@Index('unique_user_game', ['userId', 'gameId'], { unique: true })
@Index('game_score_index', ['gameId', 'score'])
export class GameParticipation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'game_id' })
  gameId: string;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({ default: 0 })
  attempts: number;

  @Column({ name: 'completion_time_seconds', type: 'int', nullable: true })
  completionTimeSeconds: number | null;

  @Column({ default: false })
  found: boolean;

  @Column({ default: 0 })
  score: number;

  @Column({ name: 'elo_change', type: 'int', nullable: true })
  eloChange: number | null;

  @Column({ type: 'int', nullable: true })
  rank: number | null;

  @Column({ type: 'json' })
  guesses: string[];

  // Nouveau: tracking progression multi-mots
  @Column({ name: 'current_word_index', type: 'int', default: 0 })
  currentWordIndex: number;

  @Column({ name: 'words_found', type: 'int', default: 0 })
  wordsFound: number;

  @Column({ name: 'is_eliminated', default: false })
  isEliminated: boolean;

  @Column({ type: 'varchar', length: 50, nullable: true })
  nickname: string | null;

  @CreateDateColumn({ name: 'joined_at' })
  joinedAt: Date;

  @Column({ name: 'finished_at', type: 'timestamp', nullable: true })
  finishedAt: Date | null;

  // Relations
  @ManyToOne(() => Game, game => game.participations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'game_id' })
  game: Game;

  @ManyToOne(() => User, user => user.participations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}