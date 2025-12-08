import React from 'react';
import { KeyboardState, KeyState } from '@/types';
import './Keyboard.less';

// New interface for the Keyboard component
interface KeyboardPropsNew {
  onKeyPress: (key: string) => void;
  onEnter: () => void;
  onBackspace: () => void;
  letterStatuses: Record<string, 'correct' | 'present' | 'absent' | null>;
  disabled?: boolean;
}

// Legacy interface for backward compatibility
interface KeyboardPropsLegacy {
  keyboard: KeyboardState;
  onKeyClick: (key: string) => void;
}

type KeyboardProps = KeyboardPropsNew | KeyboardPropsLegacy;

// Type guard to check if using legacy props
function isLegacyProps(props: KeyboardProps): props is KeyboardPropsLegacy {
  return 'keyboard' in props;
}

// AZERTY French keyboard layout
const KEYBOARD_ROWS_AZERTY = [
  ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
  ['ENTER', 'W', 'X', 'C', 'V', 'B', 'N', '⌫']
];

// QWERTY keyboard layout (for backward compatibility)
const KEYBOARD_ROWS_QWERTY = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACKSPACE'],
];

interface KeyProps {
  keyValue: string;
  status: KeyState | 'correct' | 'present' | 'absent' | null;
  onClick: () => void;
  disabled?: boolean;
}

const Key: React.FC<KeyProps> = ({ keyValue, status, onClick, disabled = false }) => {
  const isSpecial = keyValue === 'ENTER' || keyValue === 'BACKSPACE' || keyValue === '⌫';
  const displayText = keyValue === 'BACKSPACE' ? '⌫' : keyValue;
  
  // Map status to class name
  const statusClass = status && status !== 'unused' ? `keyboard__key--${status}` : '';

  const className = [
    'keyboard__key',
    isSpecial ? 'keyboard__key--special' : '',
    statusClass,
    disabled ? 'keyboard__key--disabled' : ''
  ].filter(Boolean).join(' ');

  return (
    <button 
      className={className} 
      onClick={onClick} 
      type="button"
      disabled={disabled}
    >
      {displayText}
    </button>
  );
};

export const Keyboard: React.FC<KeyboardProps> = (props) => {
  // Handle legacy props format
  if (isLegacyProps(props)) {
    const { keyboard, onKeyClick } = props;
    
    return (
      <div className="keyboard">
        {KEYBOARD_ROWS_QWERTY.map((row, rowIndex) => (
          <div key={rowIndex} className="keyboard__row">
            {row.map((key) => (
              <Key
                key={key}
                keyValue={key}
                status={keyboard.keys[key] || 'unused'}
                onClick={() => onKeyClick(key)}
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  // Handle new props format with AZERTY layout
  const { onKeyPress, onEnter, onBackspace, letterStatuses, disabled = false } = props;

  const handleKeyClick = (key: string) => {
    if (disabled) return;
    
    if (key === 'ENTER') {
      onEnter();
    } else if (key === '⌫' || key === 'BACKSPACE') {
      onBackspace();
    } else {
      onKeyPress(key);
    }
  };

  return (
    <div className="keyboard">
      {KEYBOARD_ROWS_AZERTY.map((row, rowIndex) => (
        <div key={rowIndex} className="keyboard__row">
          {row.map((key) => {
            const status = letterStatuses[key] || null;
            
            return (
              <Key
                key={key}
                keyValue={key}
                status={status}
                onClick={() => handleKeyClick(key)}
                disabled={disabled}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
};

export default Keyboard;