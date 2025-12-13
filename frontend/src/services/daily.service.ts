/**
 * Service pour le mode Daily (mot du jour)
 *
 * En mode daily, le mot est le même pour tous les joueurs.
 * Ce service récupère le mot du jour depuis le backend et
 * permet de valider les tentatives localement (sans authentification)
 * ou via le backend (avec authentification pour le leaderboard).
 */

import { LetterStatus } from './practice.service';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

export interface DailyWordInfo {
  date: string;
  difficulty: 'easy' | 'medium' | 'hard';
  wordLength: number;
  firstLetter: string;
}

export interface DailyGuessResult {
  result: Array<{
    letter: string;
    state: LetterStatus;
    position: number;
  }>;
  isCorrect: boolean;
}

/**
 * Classe de service pour le mode daily
 */
class DailyService {
  private cachedWord: string | null = null;
  private cachedDate: string | null = null;

  /**
   * Récupère les informations du mot du jour
   */
  async getDailyWordInfo(): Promise<DailyWordInfo | null> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/words/daily`);

      if (!response.ok) {
        console.error('[DailyService] Failed to fetch daily word info:', response.status);
        return null;
      }

      const data = await response.json();

      if (data.success && data.data) {
        console.log('[DailyService] Daily word info fetched:', data.data);
        return data.data;
      }

      return null;
    } catch (error) {
      console.error('[DailyService] Error fetching daily word info:', error);
      return null;
    }
  }

  /**
   * Vérifie une tentative avec le backend
   * Retourne le résultat de la comparaison
   */
  async verifyGuess(guess: string): Promise<DailyGuessResult | null> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/words/daily/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ guess: guess.toUpperCase() }),
      });

      if (!response.ok) {
        console.error('[DailyService] Failed to verify guess:', response.status);
        return null;
      }

      const data = await response.json();

      if (data.success && data.data) {
        console.log('[DailyService] Guess verified:', data.data);
        return data.data;
      }

      return null;
    } catch (error) {
      console.error('[DailyService] Error verifying guess:', error);
      return null;
    }
  }

  /**
   * Vérifie si le mot est dans le dictionnaire (utilise le même que practice)
   */
  async isValidWord(word: string): Promise<boolean> {
    // Pour l'instant, on accepte tous les mots de 5 lettres
    // Dans une vraie implémentation, on vérifierait contre un dictionnaire
    const normalized = word.toUpperCase().trim();
    return /^[A-Z]{5}$/.test(normalized);
  }

  /**
   * Cache le mot du jour pour éviter les appels répétés
   */
  // TODO: remove unused method
  // private cacheWord(word: string, date: string): void {
  //   this.cachedWord = word;
  //   this.cachedDate = date;
  // }

  /**
   * Récupère le mot caché (si disponible)
   */
  getCachedWord(): string | null {
    const today = new Date().toISOString().split('T')[0];

    // Invalider le cache si la date a changé
    if (this.cachedDate !== today) {
      this.cachedWord = null;
      this.cachedDate = null;
    }

    return this.cachedWord;
  }
}

// Export du singleton
export const dailyService = new DailyService();

// Export par défaut pour compatibilité
export default dailyService;
