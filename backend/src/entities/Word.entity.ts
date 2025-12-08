import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

@Entity('words')
@Index(['length'])
@Index(['difficulty'])
@Index(['isValidSolution'])
export class Word {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 10, unique: true })
  word: string;

  @Column()
  length: number;

  @Column({ default: 5 })
  difficulty: number;

  @Column({ type: 'decimal', precision: 10, scale: 6, nullable: true })
  frequency: number | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  category: string | null;

  @Column({ name: 'is_offensive', default: false })
  isOffensive: boolean;

  @Column({ name: 'is_valid_guess', default: true })
  isValidGuess: boolean;

  @Column({ name: 'is_valid_solution', default: true })
  isValidSolution: boolean;
}