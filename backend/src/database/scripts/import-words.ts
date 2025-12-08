/**
 * Script d'importation des mots dans la base de données MySQL
 * 
 * Ce script lit le fichier words.js contenant la liste des mots français
 * et les importe dans la table 'words' de la base de données.
 * 
 * Usage: npx ts-node src/database/scripts/import-words.ts
 * 
 * @author Wordle Multiplayer Team
 */

import 'dotenv/config';
import { AppDataSource } from '../../config/database';
import { Word } from '../../entities/Word.entity';

// Import du fichier de mots depuis la racine du projet
// Le fichier words.js exporte un tableau WORDS contenant tous les mots français
// @ts-ignore - fichier JavaScript sans types
import { WORDS as wordsData } from '../../../words';

/**
 * Configuration de l'import
 */
const IMPORT_CONFIG = {
  /** Taille des lots pour l'insertion en base */
  BATCH_SIZE: 1000,
  /** Longueur par défaut pour les mots valides comme solution */
  DEFAULT_SOLUTION_LENGTH: 5,
  /** Difficulté par défaut (échelle 1-10) */
  DEFAULT_DIFFICULTY: 5,
  /** Afficher la progression tous les X lots */
  PROGRESS_INTERVAL: 10,
};

/**
 * Lettres considérées comme rares en français
 * Utilisées pour calculer la difficulté initiale
 */
const RARE_LETTERS = ['K', 'W', 'X', 'Y', 'Z', 'Q'];

/**
 * Lettres très communes en français
 * Les mots composés uniquement de ces lettres sont plus faciles
 */
const COMMON_LETTERS = ['E', 'A', 'I', 'S', 'N', 'R', 'T', 'O', 'L', 'U'];

/**
 * Calcule une difficulté initiale pour un mot basée sur ses caractéristiques
 * 
 * @param word - Le mot à analyser
 * @returns Un score de difficulté entre 1 et 10
 */
function calculateInitialDifficulty(word: string): number {
  const upperWord = word.toUpperCase();
  let difficulty = 5; // Difficulté de base

  // Compter les lettres rares
  const rareCount = upperWord.split('').filter(char => RARE_LETTERS.includes(char)).length;
  difficulty += rareCount * 1.5;

  // Compter les lettres communes
  const commonCount = upperWord.split('').filter(char => COMMON_LETTERS.includes(char)).length;
  const commonRatio = commonCount / word.length;
  
  // Plus le ratio de lettres communes est élevé, plus le mot est facile
  if (commonRatio > 0.8) {
    difficulty -= 2;
  } else if (commonRatio > 0.6) {
    difficulty -= 1;
  } else if (commonRatio < 0.3) {
    difficulty += 1;
  }

  // Les mots plus longs sont généralement plus difficiles
  if (word.length > 7) {
    difficulty += 1;
  } else if (word.length < 5) {
    difficulty -= 1;
  }

  // Vérifier les doubles lettres (plus difficile à deviner)
  const uniqueLetters = new Set(upperWord.split('')).size;
  if (uniqueLetters < word.length - 1) {
    difficulty += 0.5;
  }

  // Limiter la difficulté entre 1 et 10
  return Math.max(1, Math.min(10, Math.round(difficulty)));
}

/**
 * Vérifie si un mot contient des patterns offensants
 * Liste basique, à enrichir selon les besoins
 * 
 * @param word - Le mot à vérifier
 * @returns true si le mot pourrait être offensant
 */
function checkPotentiallyOffensive(word: string): boolean {
  // Liste de patterns à filtrer (à personnaliser)
  // Pour l'instant, on laisse tous les mots comme non-offensants
  // Cette fonction peut être enrichie avec une vraie liste
  return false;
}

/**
 * Transforme un mot brut en objet Word pour l'insertion
 * 
 * @param word - Le mot brut
 * @returns Un objet partiel Word prêt pour l'insertion
 */
function transformWord(word: string): Partial<Word> {
  const upperWord = word.toUpperCase().trim();
  const length = upperWord.length;

  return {
    word: upperWord,
    length: length,
    difficulty: calculateInitialDifficulty(upperWord),
    frequency: null, // Sera enrichi plus tard si disponible
    category: null, // Sera enrichi plus tard si disponible
    isOffensive: checkPotentiallyOffensive(upperWord),
    isValidGuess: true, // Tous les mots sont valides pour deviner
    // Seuls les mots de 5 lettres sont valides comme solution par défaut
    isValidSolution: length === IMPORT_CONFIG.DEFAULT_SOLUTION_LENGTH,
  };
}

/**
 * Affiche les statistiques de l'import
 * 
 * @param words - Liste des mots transformés
 */
function displayImportStats(words: Partial<Word>[]): void {
  console.log('\n📊 Statistiques de l\'import :');
  console.log('═'.repeat(50));

  // Statistiques par longueur
  const byLength: Record<number, number> = {};
  words.forEach(w => {
    if (w.length) {
      byLength[w.length] = (byLength[w.length] || 0) + 1;
    }
  });

  console.log('\n📏 Distribution par longueur :');
  Object.keys(byLength)
    .sort((a, b) => Number(a) - Number(b))
    .forEach(length => {
      const count = byLength[Number(length)];
      const bar = '█'.repeat(Math.min(50, Math.round(count / 1000)));
      console.log(`  ${length} lettres: ${count.toLocaleString().padStart(7)} ${bar}`);
    });

  // Statistiques par difficulté
  const byDifficulty: Record<number, number> = {};
  words.forEach(w => {
    if (w.difficulty) {
      byDifficulty[w.difficulty] = (byDifficulty[w.difficulty] || 0) + 1;
    }
  });

  console.log('\n🎯 Distribution par difficulté :');
  Object.keys(byDifficulty)
    .sort((a, b) => Number(a) - Number(b))
    .forEach(diff => {
      const count = byDifficulty[Number(diff)];
      const bar = '█'.repeat(Math.min(50, Math.round(count / 500)));
      console.log(`  Niveau ${diff.padStart(2)}: ${count.toLocaleString().padStart(7)} ${bar}`);
    });

  // Résumé des solutions
  const solutionCount = words.filter(w => w.isValidSolution).length;
  const guessCount = words.filter(w => w.isValidGuess).length;
  
  console.log('\n✅ Résumé :');
  console.log(`  • Mots pour deviner : ${guessCount.toLocaleString()}`);
  console.log(`  • Mots solutions (5 lettres) : ${solutionCount.toLocaleString()}`);
  console.log('═'.repeat(50));
}

/**
 * Fonction principale d'import
 * 
 * Processus :
 * 1. Connexion à la base de données
 * 2. Désactivation des contraintes (optionnel)
 * 3. Nettoyage de la table si demandé
 * 4. Transformation des mots
 * 5. Insertion par lots
 * 6. Réactivation des contraintes
 * 7. Affichage des statistiques
 */
async function importWords(): Promise<void> {
  console.log('🚀 Démarrage de l\'import des mots...\n');
  
  try {
    // Initialisation de la connexion
    console.log('📡 Connexion à la base de données...');
    await AppDataSource.initialize();
    console.log('✅ Connexion établie\n');

    const wordRepository = AppDataSource.getRepository(Word);
    const queryRunner = AppDataSource.createQueryRunner();

    // Vérifier si des mots existent déjà
    const existingCount = await wordRepository.count();
    if (existingCount > 0) {
      console.log(`⚠️  La table contient déjà ${existingCount.toLocaleString()} mots.`);
      console.log('   Pour réimporter, videz d\'abord la table ou utilisez --force\n');
      
      // Option : demander confirmation ou ajouter un flag --force
      const args = process.argv.slice(2);
      if (!args.includes('--force')) {
        console.log('💡 Utilisez --force pour forcer la réimportation');
        await AppDataSource.destroy();
        return;
      }
      
      console.log('🗑️  Suppression des mots existants...');
      await queryRunner.connect();
      await queryRunner.startTransaction();
      
      try {
        // Désactiver temporairement les contraintes de clé étrangère
        await queryRunner.query('SET FOREIGN_KEY_CHECKS = 0');
        await queryRunner.query('TRUNCATE TABLE words');
        await queryRunner.query('SET FOREIGN_KEY_CHECKS = 1');
        await queryRunner.commitTransaction();
        console.log('✅ Table vidée\n');
      } catch (error) {
        await queryRunner.rollbackTransaction();
        throw error;
      } finally {
        await queryRunner.release();
      }
    }

    // Validation des données source
    if (!wordsData || !Array.isArray(wordsData)) {
      throw new Error('Le fichier words.js ne contient pas de données valides');
    }

    console.log(`📚 ${wordsData.length.toLocaleString()} mots à importer\n`);

    // Transformation des mots
    console.log('🔄 Transformation des mots...');
    const startTransform = Date.now();
    const words = wordsData.map(transformWord);
    const transformTime = Date.now() - startTransform;
    console.log(`✅ Transformation terminée en ${transformTime}ms\n`);

    // Afficher les statistiques avant import
    displayImportStats(words);

    // Import par lots
    console.log('\n📥 Insertion en base de données...');
    const startImport = Date.now();
    let importedCount = 0;
    let errorCount = 0;

    for (let i = 0; i < words.length; i += IMPORT_CONFIG.BATCH_SIZE) {
      const batch = words.slice(i, i + IMPORT_CONFIG.BATCH_SIZE);
      const batchNumber = Math.floor(i / IMPORT_CONFIG.BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(words.length / IMPORT_CONFIG.BATCH_SIZE);

      try {
        // Utiliser upsert pour éviter les doublons
        await wordRepository
          .createQueryBuilder()
          .insert()
          .into(Word)
          .values(batch)
          .orIgnore() // Ignorer les doublons silencieusement
          .execute();

        importedCount += batch.length;

        // Afficher la progression
        if (batchNumber % IMPORT_CONFIG.PROGRESS_INTERVAL === 0 || batchNumber === totalBatches) {
          const progress = ((i + batch.length) / words.length * 100).toFixed(1);
          const elapsed = ((Date.now() - startImport) / 1000).toFixed(1);
          console.log(`   Lot ${batchNumber}/${totalBatches} (${progress}%) - ${elapsed}s`);
        }
      } catch (error) {
        errorCount += batch.length;
        console.error(`   ❌ Erreur lot ${batchNumber}:`, error instanceof Error ? error.message : error);
        
        // Continuer avec le lot suivant
        continue;
      }
    }

    const importTime = ((Date.now() - startImport) / 1000).toFixed(2);

    // Résumé final
    console.log('\n' + '═'.repeat(50));
    console.log('🎉 IMPORT TERMINÉ !');
    console.log('═'.repeat(50));
    console.log(`  ⏱️  Durée totale : ${importTime} secondes`);
    console.log(`  ✅ Mots importés : ${importedCount.toLocaleString()}`);
    
    if (errorCount > 0) {
      console.log(`  ❌ Erreurs : ${errorCount.toLocaleString()}`);
    }

    // Vérification finale
    const finalCount = await wordRepository.count();
    console.log(`  📊 Total en base : ${finalCount.toLocaleString()}`);
    console.log('═'.repeat(50));

  } catch (error) {
    console.error('\n❌ Erreur fatale lors de l\'import :', error);
    process.exit(1);
  } finally {
    // Fermeture propre de la connexion
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
      console.log('\n📡 Connexion fermée');
    }
  }
}

/**
 * Point d'entrée du script
 */
importWords()
  .then(() => {
    console.log('\n✨ Script terminé avec succès');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Erreur non gérée :', error);
    process.exit(1);
  });