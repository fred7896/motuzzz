import { DataSource } from 'typeorm';
import { User } from '../entities/User.entity';
import { Game } from '../entities/Game.entity';
import { GameParticipation } from '../entities/GameParticipation.entity';
import { DailyWord } from '../entities/DailyWord.entity';
import { Leaderboard } from '../entities/Leaderboard.entity';
import { Friendship } from '../entities/Friendship.entity';
import { Achievement } from '../entities/Achievement.entity';
import { UserAchievement } from '../entities/UserAchievement.entity';
import { ChatMessage } from '../entities/ChatMessage.entity';
import { Word } from '../entities/Word.entity';
import { RefreshToken } from '../entities/RefreshToken.entity';

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '3306'),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  synchronize: process.env.NODE_ENV === 'development',
  logging: process.env.NODE_ENV === 'development',
  entities: [
    User,
    Game,
    GameParticipation,
    DailyWord,
    Leaderboard,
    Friendship,
    Achievement,
    UserAchievement,
    ChatMessage,
    Word,
    RefreshToken
  ],
  migrations: [
    process.env.NODE_ENV === 'production'
      ? 'dist/migrations/*.js'
      : 'src/migrations/*.ts'
  ],
  subscribers: [],
});