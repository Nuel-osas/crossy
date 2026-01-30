/**
 * useTransactionToast Hook - Manages transaction toast notifications
 * Provides toast state management for pending, confirmed, and error states
 */

import { useState, useCallback } from 'react';

export interface Toast {
  id: string;
  status: 'pending' | 'confirmed' | 'error' | 'verified';
  txHash?: string;
  message?: string;
  latencyMs?: number;
  moveNumber?: number;
  direction?: string;
}

export function useTransactionToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((txHash: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, status: 'pending', txHash }]);
    return id;
  }, []);

  const addErrorToast = useCallback((message: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, status: 'error', message }]);
    return id;
  }, []);

  // Add verified toast from gRPC stream (on-chain proof)
  const addVerifiedToast = useCallback((txHash: string, latencyMs: number, moveNumber: number, direction: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, status: 'verified', txHash, latencyMs, moveNumber, direction }]);
    return id;
  }, []);

  const updateToast = useCallback((id: string, status: 'confirmed') => {
    setToasts((prev) =>
      prev.map((toast) => (toast.id === id ? { ...toast, status } : toast))
    );
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  return {
    toasts,
    addToast,
    addErrorToast,
    addVerifiedToast,
    updateToast,
    removeToast,
  };
}
