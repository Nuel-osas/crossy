/**
 * useMoveToast Hook - Manages move confirmation toasts
 */

import { useState, useCallback } from 'react';
import { MoveToastData } from '../components/MoveToast';

const DIRECTION_NAMES: Record<number, 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'> = {
  0: 'UP',
  1: 'DOWN',
  2: 'LEFT',
  3: 'RIGHT',
};

export function useMoveToast() {
  const [toasts, setToasts] = useState<MoveToastData[]>([]);
  const [moveCounter, setMoveCounter] = useState(0);

  const addMoveToast = useCallback((
    direction: number,
    latencyMs: number,
    txDigest: string,
  ) => {
    const id = `move-${Date.now()}-${Math.random()}`;
    const moveNumber = moveCounter + 1;

    setMoveCounter(moveNumber);
    setToasts(prev => [
      {
        id,
        direction: DIRECTION_NAMES[direction] || 'UP',
        moveNumber,
        latencyMs,
        txDigest,
      },
      ...prev,
    ].slice(0, 10)); // Keep max 10 toasts

    return id;
  }, [moveCounter]);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const resetCounter = useCallback(() => {
    setMoveCounter(0);
    setToasts([]);
  }, []);

  return {
    toasts,
    moveCounter,
    addMoveToast,
    removeToast,
    clearToasts,
    resetCounter,
  };
}
