/**
 * Service de validation locale pour le mode Practice
 * 
 * En mode practice, la validation se fait côté client sans backend.
 * Ce service fournit :
 * - Génération d'un mot cible aléatoire
 * - Validation locale des tentatives
 * - Calcul des résultats lettre par lettre
 */

import { WORDS } from '../../words';

/**
 * Types pour les résultats de comparaison Wordle
 */
export type LetterStatus = 'correct' | 'present' | 'absent';

/**
 * Interface pour le résultat d'une comparaison locale
 */
export interface LocalGuessResult {
  guess: string;
  statuses: LetterStatus[];
  isCorrect: boolean;
}

/**
 * Classe de service pour la validation locale en mode practice
 */
class PracticeService {
  private readonly MIN_WORD_LENGTH = 4;
  private readonly MAX_WORD_LENGTH = 10;
  private readonly DEFAULT_WORD_LENGTH = 5;
  private readonly WORDS_BY_LENGTH: Map<number, string[]>;

  constructor() {
    // Organiser les mots par longueur au démarrage
    this.WORDS_BY_LENGTH = new Map();

    for (let length = this.MIN_WORD_LENGTH; length <= this.MAX_WORD_LENGTH; length++) {
      const wordsOfLength = WORDS.filter(word => word.length === length);
      this.WORDS_BY_LENGTH.set(length, wordsOfLength);
      console.log(`[PracticeService] ${wordsOfLength.length} mots de ${length} lettres chargés`);
    }
  }

  /**
   * Génère un mot cible aléatoire pour le mode practice
   *
   * @param wordLength - Longueur souhaitée du mot (4-10, défaut: 5)
   * @returns Un mot aléatoire en majuscules
   */
  generateRandomWord(wordLength?: number): string {
    const length = wordLength || this.DEFAULT_WORD_LENGTH;

    // Valider la longueur
    if (length < this.MIN_WORD_LENGTH || length > this.MAX_WORD_LENGTH) {
      console.warn(`[PracticeService] Longueur invalide: ${length}, utilisation de ${this.DEFAULT_WORD_LENGTH}`);
      return this.generateRandomWord(this.DEFAULT_WORD_LENGTH);
    }

    const wordsOfLength = this.WORDS_BY_LENGTH.get(length) || [];

    if (wordsOfLength.length === 0) {
      throw new Error(`Aucun mot de ${length} lettres disponible`);
    }

    const randomIndex = Math.floor(Math.random() * wordsOfLength.length);
    const word = wordsOfLength[randomIndex];

    console.log(`[PracticeService] Mot généré pour practice: ${word} (longueur: ${word.length})`);
    return word;
  }

  /**
   * Vérifie si un mot existe dans le dictionnaire
   *
   * @param word - Le mot à valider (sera normalisé en majuscules)
   * @returns true si le mot existe dans le dictionnaire
   */
  isValidWord(word: string): boolean {
    const normalized = word.toUpperCase().trim();

    // Vérifier le format
    if (!/^[A-Z]+$/.test(normalized)) {
      return false;
    }

    // Vérifier la longueur
    if (normalized.length < this.MIN_WORD_LENGTH || normalized.length > this.MAX_WORD_LENGTH) {
      return false;
    }

    // Vérifier l'existence dans le dictionnaire
    return WORDS.includes(normalized);
  }

  /**
   * Compare une tentative avec le mot cible selon les règles du Wordle
   * 
   * Algorithme en deux passes :
   * 1. Marquer les lettres correctement placées (correct)
   * 2. Marquer les lettres présentes mais mal placées (present)
   * 3. Les autres sont absentes (absent)
   * 
   * Gère correctement les lettres répétées.
   * 
   * @param guess - La tentative du joueur
   * @param target - Le mot cible à trouver
   * @returns Un objet avec les statuts de chaque lettre
   */
  compareGuess(guess: string, target: string): LocalGuessResult {
    // Normaliser les entrées
    const normalizedGuess = guess.toUpperCase().trim();
    const normalizedTarget = target.toUpperCase().trim();

    // Vérifier que les longueurs correspondent
    if (normalizedGuess.length !== normalizedTarget.length) {
      console.warn(
        `[PracticeService] Longueurs différentes: guess=${normalizedGuess.length}, target=${normalizedTarget.length}`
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

    console.log(
      `[PracticeService] "${normalizedGuess}" vs "${normalizedTarget}" => ` +
      `[${result.join(', ')}] (${isCorrect ? 'CORRECT' : 'incorrect'})`
    );

    return {
      guess: normalizedGuess,
      statuses: result,
      isCorrect,
    };
  }

  /**
   * Récupère le nombre de mots disponibles pour une longueur donnée
   *
   * @param wordLength - Longueur souhaitée (défaut: 5)
   * @returns Le nombre total de mots pour cette longueur
   */
  getWordCount(wordLength?: number): number {
    const length = wordLength || this.DEFAULT_WORD_LENGTH;
    return this.WORDS_BY_LENGTH.get(length)?.length || 0;
  }
}

// Export du singleton
export const practiceService = new PracticeService();

// Export par défaut pour compatibilité
export default practiceService;