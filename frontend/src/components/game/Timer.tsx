import React, { useEffect, useState, useCallback } from 'react';
import './Timer.less';

interface TimerProps {
  startTime: Date | string | null;
  isRunning: boolean;
  onTimeUpdate?: (seconds: number) => void;
}

export const Timer: React.FC<TimerProps> = ({ 
  startTime, 
  isRunning,
  onTimeUpdate 
}) => {
  const [elapsed, setElapsed] = useState(0);

  const calculateElapsed = useCallback(() => {
    if (!startTime) return 0;
    const start = typeof startTime === 'string' ? new Date(startTime) : startTime;
    return Math.floor((Date.now() - start.getTime()) / 1000);
  }, [startTime]);

  useEffect(() => {
    if (!isRunning || !startTime) {
      return;
    }

    // Set initial elapsed time
    setElapsed(calculateElapsed());

    const interval = setInterval(() => {
      const newElapsed = calculateElapsed();
      setElapsed(newElapsed);
      
      if (onTimeUpdate) {
        onTimeUpdate(newElapsed);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [isRunning, startTime, calculateElapsed, onTimeUpdate]);

  // Reset elapsed when startTime changes
  useEffect(() => {
    if (startTime) {
      setElapsed(calculateElapsed());
    } else {
      setElapsed(0);
    }
  }, [startTime, calculateElapsed]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;

  const formattedTime = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  return (
    <div className={`timer ${isRunning ? 'timer--running' : ''}`}>
      <span className="timer__icon">⏱️</span>
      <span className="timer__time">{formattedTime}</span>
    </div>
  );
};

export default Timer;