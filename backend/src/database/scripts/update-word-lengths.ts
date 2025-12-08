/**
 * Script pour mettre à jour les mots valides comme solution
 * Marque tous les mots de 4 à 10 lettres comme solutions valides
 */

import 'dotenv/config';
import { AppDataSource } from '../../config/database';
import { Word } from '../../entities/Word.entity';

async function updateWordLengths(): Promise<void> {
  console.log('🚀 Mise à jour des longueurs de mots valides...\n');

  try {
    // Connexion à la base de données
    console.log('📡 Connexion à la base de données...');
    await AppDataSource.initialize();
    console.log('✅ Connexion établie\n');

    const wordRepository = AppDataSource.getRepository(Word);

    // Compter les mots avant mise à jour
    const beforeCount = await wordRepository.count({
      where: { isValidSolution: true }
    });
    console.log(`📊 Mots valides comme solution avant: ${beforeCount.toLocaleString()}\n`);

    // Mettre à jour tous les mots de 4 à 10 lettres
    console.log('🔄 Mise à jour en cours...');
    const result = await wordRepository
      .createQueryBuilder()
      .update(Word)
      .set({ isValidSolution: true })
      .where('length >= :minLength', { minLength: 4 })
      .andWhere('length <= :maxLength', { maxLength: 10 })
      .andWhere('is_offensive = :isOffensive', { isOffensive: false })
      .execute();

    console.log(`✅ ${result.affected?.toLocaleString()} mots mis à jour\n`);

    // Compter les mots après mise à jour
    const afterCount = await wordRepository.count({
      where: { isValidSolution: true }
    });
    console.log(`📊 Mots valides comme solution après: ${afterCount.toLocaleString()}\n`);

    // Afficher la distribution par longueur
    console.log('📏 Distribution des mots solutions par longueur:');
    console.log('═'.repeat(50));

    for (let length = 4; length <= 10; length++) {
      const count = await wordRepository.count({
        where: {
          length,
          isValidSolution: true
        }
      });
      const bar = '█'.repeat(Math.min(50, Math.round(count / 1000)));
      console.log(`  ${length} lettres: ${count.toLocaleString().padStart(7)} ${bar}`);
    }

    console.log('═'.repeat(50));
    console.log('\n✨ Mise à jour terminée avec succès');

  } catch (error) {
    console.error('\n❌ Erreur lors de la mise à jour:', error);
    process.exit(1);
  } finally {
    // Fermeture de la connexion
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
      console.log('\n📡 Connexion fermée');
    }
  }
}

// Point d'entrée
updateWordLengths()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Erreur non gérée:', error);
    process.exit(1);
  });
