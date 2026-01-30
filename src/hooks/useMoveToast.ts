/**
 * useMoveToast Hook - Manages move confirmation toasts with pending/confirmed states
 */

import { useState, useCallback, useRef } from 'react';

export interface MoveToastData {
  id: string;
  status: 'pending' | 'confirmed' | 'error';
  txDigest?: string;
  direction?: string;
  moveNumber?: number;
  latencyMs?: number;
  message?: string;
}

const DIRECTION_NAMES: Record<number, 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'> = {
  0: 'UP',
  1: 'DOWN',
  2: 'LEFT',
  3: 'RIGHT',
};

export function useMoveToast() {
  const [toasts, setToasts] = useState<MoveToastData[]>([]);
  const moveCounterRef = useRef(0);

  // Add a pending toast (before move is confirmed)
  const addPendingToast = useCallback(() => {
    const id = `move-${Date.now()}-${Math.random()}`;
    moveCounterRef.current++;
    const moveNumber = moveCounterRef.current;

    setToasts(prev => [
      {
        id,
        status: 'pending',
        moveNumber,
      },
      ...prev,
    ].slice(0, 10)); // Keep max 10 toasts

    return id;
  }, []);

  // Update toast to confirmed with txDigest
  const confirmToast = useCallback((id: string, txDigest: string, direction?: number) => {
    setToasts(prev =>
      prev.map(toast =>
        toast.id === id
          ? {
              ...toast,
              status: 'confirmed' as const,
              txDigest,
              direction: direction !== undefined ? DIRECTION_NAMES[direction] : toast.direction,
            }
          : toast
      )
    );
  }, []);

  // Legacy: Add confirmed toast directly (for gRPC verified moves)
  const addMoveToast = useCallback((
    direction: number,
    latencyMs: number,
    txDigest: string,
  ) => {
    const id = `move-${Date.now()}-${Math.random()}`;
    moveCounterRef.current++;
    const moveNumber = moveCounterRef.current;

    setToasts(prev => [
      {
        id,
        status: 'confirmed',
        direction: DIRECTION_NAMES[direction] || 'UP',
        moveNumber,
        latencyMs,
        txDigest,
      },
      ...prev,
    ].slice(0, 10));

    return id;
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const resetCounter = useCallback(() => {
    moveCounterRef.current = 0;
    setToasts([]);
  }, []);

  return {
    toasts,
    moveCounter: moveCounterRef.current,
    addPendingToast,
    confirmToast,
    addMoveToast,
    removeToast,
    clearToasts,
    resetCounter,
  };
}
