import bcrypt from 'bcrypt';
import { AppDataSource } from '../../config/database';
import { User } from '../../entities/User.entity';
import { Achievement } from '../../entities/Achievement.entity';

export async function seedUsers() {
  const userRepository = AppDataSource.getRepository(User);

  const users = [
    { email: 'user1@example.com', username: 'user1', password: 'password1' },
    { email: 'user2@example.com', username: 'user2', password: 'password2' },
    { email: 'user3@example.com', username: 'user3', password: 'password3' },
    { email: 'user4@example.com', username: 'user4', password: 'password4' },
    { email: 'user5@example.com', username: 'user5', password: 'password5' },
  ];

  for (const userData of users) {
    const hashedPassword = await bcrypt.hash(userData.password, 10);
    const user = userRepository.create({
      email: userData.email,
      username: userData.username,
      passwordHash: hashedPassword,
    });
    await userRepository.save(user);
  }

  console.log('Seeded 5 test users');
}

export async function seedAchievements() {
  const achievementRepository = AppDataSource.getRepository(Achievement);

  const achievements = [
    {
      name: 'Première victoire',
      description: 'Remportez votre première partie',
      conditionType: 'games_won',
      conditionValue: 1,
      points: 10,
    },
    {
      name: 'Vitesse éclair',
      description: 'Trouvez le mot en moins de 20 secondes',
      conditionType: 'speed',
      conditionValue: 20,
      points: 25,
    },
    {
      name: 'Maître des mots',
      description: 'Remportez 100 parties',
      conditionType: 'games_won',
      conditionValue: 100,
      points: 100,
    },
    {
      name: 'Parfait',
      description: 'Trouvez le mot en une seule tentative',
      conditionType: 'perfect_guess',
      conditionValue: 1,
      points: 50,
    },
    {
      name: 'Marathonien',
      description: 'Jouez pendant 10 jours consécutifs',
      conditionType: 'streak',
      conditionValue: 10,
      points: 75,
    },
    {
      name: 'Sociable',
      description: 'Ayez 10 amis',
      conditionType: 'friends',
      conditionValue: 10,
      points: 30,
    },
    {
      name: 'Bavard',
      description: 'Envoyez 100 messages',
      conditionType: 'messages',
      conditionValue: 100,
      points: 20,
    },
    {
      name: 'Champion quotidien',
      description: 'Remportez 30 parties quotidiennes',
      conditionType: 'daily_wins',
      conditionValue: 30,
      points: 60,
    },
    {
      name: 'Persévérant',
      description: 'Jouez 500 parties',
      conditionType: 'games_played',
      conditionValue: 500,
      points: 150,
    },
    {
      name: 'Légende',
      description: 'Atteignez un ELO de 2000',
      conditionType: 'elo',
      conditionValue: 2000,
      points: 200,
    },
  ];

  for (const achievementData of achievements) {
    const achievement = achievementRepository.create(achievementData);
    await achievementRepository.save(achievement);
  }

  console.log('Seeded 10 achievements');
}

export async function runSeeds() {
  try {
    await AppDataSource.initialize();
    await seedUsers();
    await seedAchievements();
    console.log('Seeding completed successfully');
  } catch (error) {
    console.error('Error during seeding:', error);
  } finally {
    await AppDataSource.destroy();
  }
}

// Uncomment to run seeds directly
// runSeeds();