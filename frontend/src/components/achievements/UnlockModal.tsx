/**
 * Modal de déblocage d'achievement avec animation de confettis
 * 
 * Affiche une notification animée quand un achievement est débloqué :
 * - Animation d'entrée spectaculaire
 * - Confettis qui tombent
 * - Son de célébration (optionnel)
 * 
 * @author Wordle Multiplayer Team
 */

import React, { useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { UnlockedAchievement } from '@/services/achievement.service';
import { getDefaultIcon, getCategoryColor } from '@/services/achievement.service';
import './UnlockModal.less';

// ==========================================
// Types
// ==========================================

interface UnlockModalProps {
  /** L'achievement débloqué à afficher */
  achievement: UnlockedAchievement | null;
  
  /** Callback pour fermer le modal */
  onClose: () => void;
  
  /** Durée d'affichage automatique (ms), 0 pour désactiver */
  autoCloseDelay?: number;
  
  /** Jouer un son de célébration */
  playSound?: boolean;
}

interface Confetti {
  id: number;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  color: string;
  velocityX: number;
  velocityY: number;
  rotationSpeed: number;
}

// ==========================================
// Constantes
// ==========================================

const CONFETTI_COLORS = [
  '#ffd700', // Or
  '#ff6b6b', // Rouge
  '#4ecdc4', // Cyan
  '#45b7d1', // Bleu
  '#96ceb4', // Vert
  '#ffeaa7', // Jaune
  '#dfe6e9', // Blanc
  '#a29bfe', // Violet
];

const CONFETTI_COUNT = 50;
const AUTO_CLOSE_DEFAULT = 5000;

// ==========================================
// Composant
// ==========================================

const UnlockModal: React.FC<UnlockModalProps> = ({
  achievement,
  onClose,
  autoCloseDelay = AUTO_CLOSE_DEFAULT,
  playSound = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const confettiRef = useRef<Confetti[]>([]);
  const animationRef = useRef<number>();
  const timerRef = useRef<NodeJS.Timeout>();

  // Générer les confettis
  const generateConfetti = useCallback(() => {
    const confetti: Confetti[] = [];
    
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      confetti.push({
        id: i,
        x: Math.random() * window.innerWidth,
        y: -20,
        rotation: Math.random() * 360,
        scale: Math.random() * 0.5 + 0.5,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        velocityX: (Math.random() - 0.5) * 3,
        velocityY: Math.random() * 3 + 2,
        rotationSpeed: (Math.random() - 0.5) * 10,
      });
    }
    
    confettiRef.current = confetti;
  }, []);

  // Animer les confettis
  const animateConfetti = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Ajuster la taille du canvas
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Effacer le canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Mettre à jour et dessiner chaque confetti
    confettiRef.current.forEach((confetti) => {
      // Mettre à jour la position
      confetti.x += confetti.velocityX;
      confetti.y += confetti.velocityY;
      confetti.rotation += confetti.rotationSpeed;
      
      // Gravité
      confetti.velocityY += 0.1;
      
      // Friction
      confetti.velocityX *= 0.99;

      // Dessiner le confetti
      ctx.save();
      ctx.translate(confetti.x, confetti.y);
      ctx.rotate((confetti.rotation * Math.PI) / 180);
      ctx.scale(confetti.scale, confetti.scale);
      
      ctx.fillStyle = confetti.color;
      ctx.fillRect(-5, -5, 10, 10);
      
      ctx.restore();
    });

    // Supprimer les confettis hors écran
    confettiRef.current = confettiRef.current.filter(
      (c) => c.y < window.innerHeight + 50
    );

    // Continuer l'animation s'il reste des confettis
    if (confettiRef.current.length > 0) {
      animationRef.current = requestAnimationFrame(animateConfetti);
    }
  }, []);

  // Effet d'initialisation
  useEffect(() => {
    if (!achievement) return;

    // Générer et animer les confettis
    generateConfetti();
    animateConfetti();

    // Jouer le son si activé
    if (playSound) {
      // TODO: Ajouter le son de célébration
      // const audio = new Audio('/sounds/achievement-unlock.mp3');
      // audio.play().catch(() => {});
    }

    // Auto-fermeture
    if (autoCloseDelay > 0) {
      timerRef.current = setTimeout(() => {
        onClose();
      }, autoCloseDelay);
    }

    // Nettoyage
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [achievement, generateConfetti, animateConfetti, autoCloseDelay, onClose, playSound]);

  // Ne rien afficher si pas d'achievement
  if (!achievement) return null;

  const {
    name,
    description,
    iconUrl,
    points,
  } = achievement;

  // Déterminer l'icône et la couleur
  // Note: conditionType n'est pas dans UnlockedAchievement, on utilise une valeur par défaut
  const icon = iconUrl || getDefaultIcon('games_won');
  const categoryColor = getCategoryColor('games_won');

  // Contenu du modal
  const modalContent = (
    <div className="unlock-modal-overlay" onClick={onClose}>
      {/* Canvas pour les confettis */}
      <canvas 
        ref={canvasRef} 
        className="unlock-modal__confetti"
      />

      {/* Contenu du modal */}
      <div 
        className={`unlock-modal unlock-modal--${categoryColor}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Éclat lumineux derrière */}
        <div className="unlock-modal__glow" />

        {/* Badge "New Achievement" */}
        <div className="unlock-modal__badge">
          🎉 Nouveau succès débloqué !
        </div>

        {/* Icône avec animation */}
        <div className="unlock-modal__icon">
          {iconUrl ? (
            <img src={iconUrl} alt={name} />
          ) : (
            <span className="unlock-modal__icon-emoji">{icon}</span>
          )}
          <div className="unlock-modal__icon-ring" />
          <div className="unlock-modal__icon-ring unlock-modal__icon-ring--delayed" />
        </div>

        {/* Nom de l'achievement */}
        <h2 className="unlock-modal__name">{name}</h2>

        {/* Description */}
        <p className="unlock-modal__description">{description}</p>

        {/* Points obtenus */}
        <div className="unlock-modal__points">
          <span className="unlock-modal__points-value">+{points}</span>
          <span className="unlock-modal__points-label">points</span>
        </div>

        {/* Bouton de fermeture */}
        <button 
          className="unlock-modal__close"
          onClick={onClose}
          aria-label="Fermer"
        >
          Continuer
        </button>

        {/* Indicateur de progression automatique */}
        {autoCloseDelay > 0 && (
          <div 
            className="unlock-modal__progress"
            style={{ animationDuration: `${autoCloseDelay}ms` }}
          />
        )}
      </div>
    </div>
  );

  // Utiliser un portal pour afficher par-dessus tout
  return createPortal(modalContent, document.body);
};

export default UnlockModal;