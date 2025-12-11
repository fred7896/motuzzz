import { useEffect, useState, useRef } from 'react';
import './Countdown.less';

interface CountdownProps {
  onComplete: () => void;
  duration?: number; // in seconds
}

const Countdown = ({ onComplete, duration = 4 }: CountdownProps) => {
  const [count, setCount] = useState(duration);
  const hasCompletedRef = useRef(false);

  useEffect(() => {
    if (count === 0) {
      if (!hasCompletedRef.current) {
        hasCompletedRef.current = true;
        onComplete();
      }
      return;
    }

    const timer = setTimeout(() => {
      setCount(count - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [count, onComplete]);

  return (
    <div className="countdown-overlay">
      <div className="countdown-content">
        <h2>La partie commence dans...</h2>
        <div className="countdown-number">{count}</div>
        <p className="countdown-message">Préparez-vous !</p>
      </div>
    </div>
  );
};

export default Countdown;
