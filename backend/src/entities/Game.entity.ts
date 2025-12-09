import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { GameParticipation } from './GameParticipation.entity';
import { ChatMessage } from './ChatMessage.entity';

export enum GameMode {
  DAILY = 'daily',
  QUICK = 'quick',
  TOURNAMENT = 'tournament'
}

export enum GameStatus {
  WAITING = 'waiting',
  ACTIVE = 'active',
  FINISHED = 'finished'
}

@Entity('games')
export class Game {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 10 })
  word: string;

  // Nouveau: tableau de mots pour mode multi-mots (JSON)
  @Column({ name: 'words', type: 'json', nullable: true })
  words: string[] | null;

  @Column({ name: 'word_count', type: 'int', default: 1 })
  wordCount: number;

  @Column({ name: 'max_attempts', type: 'int', default: 6 })
  maxAttempts: number;

  @Column({
    type: 'enum',
    enum: GameMode,
    default: GameMode.QUICK
  })
  gameMode: GameMode;

  @Column({ name: 'is_private', default: false })
  isPrivate: boolean;

  @Column({ name: 'room_code', type: 'varchar', length: 10, nullable: true })
  roomCode: string | null;

  @Column({ name: 'max_players', default: 100 })
  maxPlayers: number;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @Column({ name: 'started_at', type: 'timestamp', nullable: true })
  startedAt: Date | null;

  @Column({ name: 'ended_at', type: 'timestamp', nullable: true })
  endedAt: Date | null;

  @Column({
    type: 'enum',
    enum: GameStatus,
    default: GameStatus.WAITING
  })
  status: GameStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  // Relations
  @OneToMany(() => GameParticipation, participation => participation.game, { cascade: true })
  participations: GameParticipation[];

  @OneToMany(() => ChatMessage, message => message.game, { cascade: true })
  messages: ChatMessage[];
}