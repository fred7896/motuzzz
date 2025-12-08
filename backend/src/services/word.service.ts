/**
 * Service de gestion du dictionnaire de mots pour le Wordle multijoueur
 * 
 * Ce service fournit toutes les fonctionnalités liées aux mots :
 * - Récupération du mot du jour
 * - Validation des tentatives
 * - Génération de mots aléatoires
 * - Comparaison des tentatives (algorithme Wordle)
 * - Gestion des statistiques
 * 
 * @author Wordle Multiplayer Team
 */

import { Repository } from 'typeorm';
import { AppDataSource } from '../config/database';
import { Word } from '../entities/Word.entity';
import { DailyWord, Difficulty } from '../entities/DailyWord.entity';
import { logger } from '../utils/logger';

/**
 * Types pour les résultats de comparaison Wordle
 */
export type LetterStatus = 'correct' | 'present' | 'absent';

/**
 * Interface pour le résultat d'une comparaison de tentative
 */
export interface GuessResult {
  /** Le mot deviné (normalisé en majuscules) */
  guess: string;
  /** Le statut de chaque lettre */
  statuses: LetterStatus[];
  /** Indique si le mot a été trouvé */
  isCorrect: boolean;
}

/**
 * Interface pour les statistiques d'un mot quotidien
 */
export interface DailyWordStats {
  /** Le mot (masqué pour les joueurs actifs) */
  word?: string;
  /** La date du mot */
  date: string;
  /** La difficulté */
  difficulty: Difficulty;
  /** Nombre de parties jouées */
  playCount: number;
  /** Taux de réussite en pourcentage */
  successRate: number | null;
}

/**
 * Configuration du service de mots
 */
const WORD_SERVICE_CONFIG = {
  /** Longueur par défaut pour les mots solutions */
  DEFAULT_WORD_LENGTH: 5,
  /** Seed de base pour la génération déterministe */
  DAILY_WORD_SEED: 20231215,
  /** Nombre maximum de tentatives pour trouver un mot valide */
  MAX_RANDOM_ATTEMPTS: 10,
};

/**
 * Lettres considérées comme rares en français
 * Utilisées pour calculer la difficulté
 */
const RARE_LETTERS = ['K', 'W', 'X', 'Y', 'Z', 'Q'];

/**
 * Service de gestion des mots
 *
 * Singleton exporté pour une utilisation dans toute l'application
 */
export class WordService {
  /** Repository pour les mots du dictionnaire */
  private wordRepository: Repository<Word>;
  
  /** Repository pour les mots quotidiens */
  private dailyWordRepository: Repository<DailyWord>;
  
  /** Flag indiquant si le service est initialisé */
  private initialized: boolean = false;

  /**
   * Constructeur du service
   * Les repositories seront initialisés lors du premier appel
   */
  constructor() {
    // Les repositories seront initialisés de manière lazy
    this.wordRepository = null as unknown as Repository<Word>;
    this.dailyWordRepository = null as unknown as Repository<DailyWord>;
  }

  /**
   * Initialise les repositories si nécessaire
   * Cette méthode est appelée automatiquement avant chaque opération
   * 
   * @throws Error si la base de données n'est pas initialisée
   */
  private async ensureInitialized(): Promise<void> {
    if (this.initialized && this.wordRepository && this.dailyWordRepository) {
      return;
    }

    if (!AppDataSource.isInitialized) {
      throw new Error(
        'La base de données n\'est pas initialisée. ' +
        'Appelez AppDataSource.initialize() avant d\'utiliser le WordService.'
      );
    }

    this.wordRepository = AppDataSource.getRepository(Word);
    this.dailyWordRepository = AppDataSource.getRepository(DailyWord);
    this.initialized = true;
    
    logger.debug('WordService initialisé avec succès');
  }

  /**
   * Récupère le mot du jour pour une date donnée
   * 
   * Si le mot n'existe pas encore pour cette date, il est généré
   * de manière déterministe (même résultat pour la même date)
   * 
   * @param date - La date pour laquelle récupérer le mot (défaut: aujourd'hui)
   * @returns Le mot quotidien avec ses métadonnées
   * @throws Error si aucun mot valide n'est disponible
   * 
   * @example
   * ```typescript
   * const todayWord = await wordService.getDailyWord();
   * const specificWord = await wordService.getDailyWord(new Date('2024-01-15'));
   * ```
   */
  async getDailyWord(date: Date = new Date()): Promise<DailyWord> {
    await this.ensureInitialized();

    // Normaliser la date au format YYYY-MM-DD
    const dateStr = this.formatDateString(date);
    
    logger.debug(`Recherche du mot quotidien pour ${dateStr}`);

    // Chercher d'abord si un mot existe déjà pour cette date
    let dailyWord = await this.dailyWordRepository.findOne({
      where: { date: dateStr }
    });

    if (dailyWord) {
      logger.debug(`Mot quotidien trouvé: ${dailyWord.word}`);
      return dailyWord;
    }

    // Générer un nouveau mot pour cette date
    logger.info(`Génération d'un nouveau mot quotidien pour ${dateStr}`);
    
    try {
      const word = await this.generateDailyWord(date);
      const difficulty = this.calculateDifficultyEnum(word);

      dailyWord = this.dailyWordRepository.create({
        word: word.word,
        date: dateStr,
        difficulty: difficulty,
        playCount: 0,
        successRate: null,
      });

      await this.dailyWordRepository.save(dailyWord);
      
      logger.info(`Nouveau mot quotidien créé: ${word.word} (${difficulty})`);
      return dailyWord;
      
    } catch (error) {
      logger.error('Erreur lors de la génération du mot quotidien:', error);
      throw new Error(
        `Impossible de générer le mot quotidien pour ${dateStr}: ` +
        (error instanceof Error ? error.message : 'Erreur inconnue')
      );
    }
  }

  /**
   * Génère un mot pour le daily de manière déterministe
   *
   * L'algorithme utilise le nombre de jours depuis l'epoch comme seed,
   * garantissant que le même mot est toujours sélectionné pour une date donnée.
   * La longueur du mot varie selon les jours (cycle de 7 jours: 4-10 lettres)
   *
   * @param date - La date pour laquelle générer le mot
   * @returns Le mot sélectionné
   * @throws Error si aucun mot valide n'est disponible
   */
  private async generateDailyWord(date: Date): Promise<Word> {
    // Calculer un index déterministe basé sur la date
    const daysSinceEpoch = Math.floor(date.getTime() / (1000 * 60 * 60 * 24));

    // Déterminer la longueur du mot basée sur le jour de la semaine (cycle de 7 jours)
    // Lundi(4), Mardi(5), Mercredi(6), Jeudi(7), Vendredi(8), Samedi(9), Dimanche(10)
    const wordLengths = [4, 5, 6, 7, 8, 9, 10];
    const wordLength = wordLengths[daysSinceEpoch % 7];

    logger.debug(`Génération du mot quotidien pour le ${date.toISOString().split('T')[0]} - Longueur: ${wordLength} lettres`);

    // Récupérer tous les mots valides comme solution pour cette longueur
    const validWords = await this.wordRepository.find({
      where: {
        length: wordLength,
        isValidSolution: true,
        isOffensive: false,
      },
      order: { word: 'ASC' }, // Ordre déterministe
    });

    if (validWords.length === 0) {
      throw new Error(
        `Aucun mot valide de ${wordLength} lettres disponible pour générer le mot quotidien. ` +
        'Assurez-vous d\'avoir importé le dictionnaire.'
      );
    }

    // Utiliser une fonction de hachage simple pour mieux distribuer les mots
    const seed = daysSinceEpoch + WORD_SERVICE_CONFIG.DAILY_WORD_SEED;
    const index = this.hashIndex(seed, validWords.length);

    logger.debug(
      `Sélection du mot #${index} parmi ${validWords.length} mots valides de ${wordLength} lettres`
    );

    return validWords[index];
  }

  /**
   * Fonction de hachage simple pour générer un index pseudo-aléatoire
   * 
   * @param seed - La graine pour le hachage
   * @param max - La valeur maximale (exclusive)
   * @returns Un index entre 0 et max-1
   */
  private hashIndex(seed: number, max: number): number {
    // Algorithme de hachage simple mais déterministe
    let hash = seed;
    hash = ((hash >> 16) ^ hash) * 0x45d9f3b;
    hash = ((hash >> 16) ^ hash) * 0x45d9f3b;
    hash = (hash >> 16) ^ hash;
    return Math.abs(hash) % max;
  }

  /**
   * Valide si un mot existe dans le dictionnaire et peut être utilisé
   * comme tentative
   * 
   * @param word - Le mot à valider (sensible à la casse: sera normalisé)
   * @returns true si le mot est valide pour une tentative
   * 
   * @example
   * ```typescript
   * const isValid = await wordService.isValidWord('AVION');
   * // true si le mot existe et est marqué comme valide pour deviner
   * ```
   */
  async isValidWord(word: string): Promise<boolean> {
    await this.ensureInitialized();

    // Normaliser le mot en majuscules
    const normalized = word.toUpperCase().trim();

    // Valider le format du mot
    if (!this.isValidWordFormat(normalized)) {
      logger.debug(`Mot invalide (format): "${word}"`);
      return false;
    }

    // Rechercher dans la base de données
    const found = await this.wordRepository.findOne({
      where: {
        word: normalized,
        isValidGuess: true,
      },
    });

    const isValid = found !== null;
    logger.debug(`Validation du mot "${normalized}": ${isValid ? 'valide' : 'invalide'}`);

    return isValid;
  }

  /**
   * Vérifie si le format d'un mot est valide
   * 
   * @param word - Le mot à vérifier (déjà normalisé en majuscules)
   * @returns true si le format est valide
   */
  private isValidWordFormat(word: string): boolean {
    // Doit contenir uniquement des lettres A-Z
    if (!/^[A-Z]+$/.test(word)) {
      return false;
    }

    // Doit avoir entre 4 et 10 lettres
    if (word.length < 4 || word.length > 10) {
      return false;
    }

    return true;
  }

  /**
   * Récupère un mot aléatoire pour une partie rapide
   * 
   * @param length - La longueur souhaitée (défaut: 5)
   * @returns Un mot aléatoire valide comme solution
   * @throws Error si aucun mot n'est disponible pour cette longueur
   * 
   * @example
   * ```typescript
   * const randomWord = await wordService.getRandomWord();
   * const sixLetterWord = await wordService.getRandomWord(6);
   * ```
   */
  async getRandomWord(length: number = WORD_SERVICE_CONFIG.DEFAULT_WORD_LENGTH): Promise<Word> {
    await this.ensureInitialized();

    logger.debug(`Recherche d'un mot aléatoire de ${length} lettres`);

    // Utiliser ORDER BY RAND() pour MySQL
    const word = await this.wordRepository
      .createQueryBuilder('word')
      .where('word.length = :length', { length })
      .andWhere('word.isValidSolution = :isValidSolution', { isValidSolution: true })
      .andWhere('word.isOffensive = :isOffensive', { isOffensive: false })
      .orderBy('RAND()')
      .limit(1)
      .getOne();

    if (!word) {
      logger.warn(`Aucun mot trouvé pour la longueur ${length}`);
      throw new Error(
        `Aucun mot disponible avec ${length} lettres. ` +
        'Vérifiez que le dictionnaire a été importé correctement.'
      );
    }

    logger.debug(`Mot aléatoire sélectionné: ${word.word}`);
    return word;
  }

  /**
   * Compare une tentative avec le mot cible selon les règles du Wordle
   * 
   * Algorithme en deux passes :
   * 1. Marquer les lettres correctement placées
   * 2. Marquer les lettres présentes mais mal placées
   * 
   * Gère correctement les lettres répétées : chaque lettre du mot cible
   * ne peut correspondre qu'à une seule lettre de la tentative.
   * 
   * @param guess - La tentative du joueur
   * @param target - Le mot cible à trouver
   * @returns Un objet GuessResult avec les statuts de chaque lettre
   * 
   * @example
   * ```typescript
   * const result = wordService.compareGuess('AVION', 'AVION');
   * // result.statuses = ['correct', 'correct', 'correct', 'correct', 'correct']
   * // result.isCorrect = true
   * 
   * const result2 = wordService.compareGuess('ADIEU', 'AVION');
   * // result2.statuses = ['correct', 'absent', 'present', 'absent', 'absent']
   * // result2.isCorrect = false
   * ```
   */
  compareGuess(guess: string, target: string): GuessResult {
    // Normaliser les entrées
    const normalizedGuess = guess.toUpperCase().trim();
    const normalizedTarget = target.toUpperCase().trim();

    // Vérifier que les longueurs correspondent
    if (normalizedGuess.length !== normalizedTarget.length) {
      logger.warn(
        `Longueurs différentes: guess=${normalizedGuess.length}, target=${normalizedTarget.length}`
      );
    }

    const guessArr = normalizedGuess.split('');
    const targetArr = normalizedTarget.split('');
    const result: LetterStatus[] = new Array(guessArr.length).fill('absent');
    
    // Tableau pour suivre quelles lettres du target ont été utilisées
    const targetUsed: boolean[] = new Array(targetArr.length).fill(false);

    // Premier passage : identifier les lettres correctement placées
    for (let i = 0; i < guessArr.length; i++) {
      if (guessArr[i] === targetArr[i]) {
        result[i] = 'correct';
        targetUsed[i] = true;
      }
    }

    // Deuxième passage : identifier les lettres présentes mais mal placées
    for (let i = 0; i < guessArr.length; i++) {
      // Passer les lettres déjà marquées comme correctes
      if (result[i] === 'correct') {
        continue;
      }

      // Chercher cette lettre dans le target (non encore utilisée)
      const targetIndex = targetArr.findIndex(
        (char, idx) => char === guessArr[i] && !targetUsed[idx]
      );

      if (targetIndex !== -1) {
        result[i] = 'present';
        targetUsed[targetIndex] = true;
      }
      // Sinon, la lettre reste 'absent' (valeur par défaut)
    }

    const isCorrect = normalizedGuess === normalizedTarget;

    logger.debug(
      `Comparaison: "${normalizedGuess}" vs "${normalizedTarget}" => ` +
      `[${result.join(', ')}] (${isCorrect ? 'CORRECT' : 'incorrect'})`
    );

    return {
      guess: normalizedGuess,
      statuses: result,
      isCorrect,
    };
  }

  /**
   * Calcule la difficulté d'un mot en enum (EASY, MEDIUM, HARD)
   * 
   * Critères de difficulté :
   * - Nombre de lettres rares (K, W, X, Y, Z, Q)
   * - Unicité des lettres
   * - Score de difficulté numérique du mot
   * 
   * @param word - Le mot dont on veut déterminer la difficulté
   * @returns La difficulté sous forme d'enum
   */
  private calculateDifficultyEnum(word: Word): Difficulty {
    const upperWord = word.word.toUpperCase();
    
    // Compter les lettres rares
    const rareCount = upperWord
      .split('')
      .filter(char => RARE_LETTERS.includes(char))
      .length;

    // Prendre en compte la difficulté numérique existante
    const numericDifficulty = word.difficulty || 5;

    // Logique de classification
    if (rareCount >= 2 || numericDifficulty >= 8) {
      return Difficulty.HARD;
    }
    
    if (rareCount === 1 || numericDifficulty >= 6) {
      return Difficulty.MEDIUM;
    }

    return Difficulty.EASY;
  }

  /**
   * Met à jour les statistiques d'un mot quotidien après une partie
   * 
   * Calcule le nouveau taux de réussite en fonction du résultat
   * de la partie (trouvé ou non).
   * 
   * @param date - La date du mot quotidien (format YYYY-MM-DD)
   * @param found - true si le joueur a trouvé le mot
   * 
   * @example
   * ```typescript
   * // Le joueur a trouvé le mot du 15 janvier 2024
   * await wordService.updateDailyWordStats('2024-01-15', true);
   * 
   * // Le joueur n'a pas trouvé le mot
   * await wordService.updateDailyWordStats('2024-01-15', false);
   * ```
   */
  async updateDailyWordStats(date: string, found: boolean): Promise<void> {
    await this.ensureInitialized();

    logger.debug(`Mise à jour des stats pour ${date}, trouvé: ${found}`);

    const dailyWord = await this.dailyWordRepository.findOne({
      where: { date }
    });

    if (!dailyWord) {
      logger.warn(`Aucun mot quotidien trouvé pour la date ${date}`);
      return;
    }

    // Calculer les nouvelles statistiques
    const previousPlayCount = dailyWord.playCount;
    const previousSuccessRate = dailyWord.successRate ?? 0;

    dailyWord.playCount += 1;

    // Calculer le nouveau taux de réussite
    if (previousPlayCount === 0) {
      // Première partie
      dailyWord.successRate = found ? 100 : 0;
    } else {
      // Calcul incrémental du taux de réussite
      // successRate = (totalSuccess / totalGames) * 100
      const previousTotalSuccess = (previousSuccessRate / 100) * previousPlayCount;
      const newTotalSuccess = previousTotalSuccess + (found ? 1 : 0);
      dailyWord.successRate = (newTotalSuccess / dailyWord.playCount) * 100;
    }

    // Arrondir à 2 décimales
    dailyWord.successRate = Math.round(dailyWord.successRate * 100) / 100;

    await this.dailyWordRepository.save(dailyWord);

    logger.info(
      `Stats mises à jour pour ${date}: ` +
      `${dailyWord.playCount} parties, ${dailyWord.successRate}% réussite`
    );
  }

  /**
   * Récupère les statistiques d'un mot quotidien
   * 
   * @param date - La date du mot quotidien (format YYYY-MM-DD ou objet Date)
   * @param includeWord - Inclure le mot dans la réponse (défaut: false)
   * @returns Les statistiques ou null si non trouvé
   */
  async getDailyWordStats(
    date: string | Date,
    includeWord: boolean = false
  ): Promise<DailyWordStats | null> {
    await this.ensureInitialized();

    const dateStr = typeof date === 'string' ? date : this.formatDateString(date);

    const dailyWord = await this.dailyWordRepository.findOne({
      where: { date: dateStr }
    });

    if (!dailyWord) {
      return null;
    }

    return {
      word: includeWord ? dailyWord.word : undefined,
      date: dailyWord.date,
      difficulty: dailyWord.difficulty,
      playCount: dailyWord.playCount,
      successRate: dailyWord.successRate,
    };
  }

  /**
   * Recherche des mots par critères
   * 
   * @param criteria - Les critères de recherche
   * @returns Les mots correspondants (limité à 100)
   */
  async searchWords(criteria: {
    length?: number;
    difficulty?: number;
    isValidSolution?: boolean;
    limit?: number;
  }): Promise<Word[]> {
    await this.ensureInitialized();

    const queryBuilder = this.wordRepository.createQueryBuilder('word');
    queryBuilder.where('word.isOffensive = :isOffensive', { isOffensive: false });

    if (criteria.length !== undefined) {
      queryBuilder.andWhere('word.length = :length', { length: criteria.length });
    }

    if (criteria.difficulty !== undefined) {
      queryBuilder.andWhere('word.difficulty = :difficulty', { difficulty: criteria.difficulty });
    }

    if (criteria.isValidSolution !== undefined) {
      queryBuilder.andWhere('word.isValidSolution = :isValidSolution', { 
        isValidSolution: criteria.isValidSolution 
      });
    }

    const limit = Math.min(criteria.limit || 100, 100);
    queryBuilder.limit(limit);

    return queryBuilder.getMany();
  }

  /**
   * Compte le nombre total de mots dans le dictionnaire
   * 
   * @returns Un objet avec les comptages par catégorie
   */
  async getWordCounts(): Promise<{
    total: number;
    validSolutions: number;
    validGuesses: number;
    byLength: Record<number, number>;
  }> {
    await this.ensureInitialized();

    const total = await this.wordRepository.count();
    
    const validSolutions = await this.wordRepository.count({
      where: { isValidSolution: true, isOffensive: false }
    });
    
    const validGuesses = await this.wordRepository.count({
      where: { isValidGuess: true }
    });

    // Comptage par longueur
    const lengthResults = await this.wordRepository
      .createQueryBuilder('word')
      .select('word.length', 'length')
      .addSelect('COUNT(*)', 'count')
      .groupBy('word.length')
      .getRawMany();

    const byLength: Record<number, number> = {};
    lengthResults.forEach(row => {
      byLength[row.length] = parseInt(row.count, 10);
    });

    return {
      total,
      validSolutions,
      validGuesses,
      byLength,
    };
  }

  /**
   * Formate une date en chaîne YYYY-MM-DD
   * 
   * @param date - La date à formater
   * @returns La date formatée
   */
  private formatDateString(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  /**
   * Vérifie si un mot spécifique existe dans le dictionnaire
   * 
   * @param word - Le mot à rechercher
   * @returns Le mot complet ou null si non trouvé
   */
  async findWord(word: string): Promise<Word | null> {
    await this.ensureInitialized();
    
    const normalized = word.toUpperCase().trim();
    return this.wordRepository.findOne({
      where: { word: normalized }
    });
  }

  /**
   * Marque un mot comme offensant ou non
   * 
   * @param word - Le mot à modifier
   * @param isOffensive - Le nouveau statut offensant
   */
  async setWordOffensive(word: string, isOffensive: boolean): Promise<void> {
    await this.ensureInitialized();

    const normalized = word.toUpperCase().trim();
    await this.wordRepository.update(
      { word: normalized },
      { isOffensive }
    );

    logger.info(`Mot "${normalized}" marqué comme ${isOffensive ? 'offensant' : 'non-offensant'}`);
  }

  /**
   * Met à jour le statut de solution d'un mot
   * 
   * @param word - Le mot à modifier
   * @param isValidSolution - Le nouveau statut de solution
   */
  async setWordAsSolution(word: string, isValidSolution: boolean): Promise<void> {
    await this.ensureInitialized();

    const normalized = word.toUpperCase().trim();
    await this.wordRepository.update(
      { word: normalized },
      { isValidSolution }
    );

    logger.info(
      `Mot "${normalized}" marqué comme ` +
      `${isValidSolution ? 'solution valide' : 'non-solution'}`
    );
  }
}

// Export du singleton
export const wordService = new WordService();

// Export par défaut pour compatibilité
export default wordService;