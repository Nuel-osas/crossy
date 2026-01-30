/**
 * useMoveQueue - Queues moves and processes them sequentially on-chain
 *
 * Sui doesn't allow concurrent transactions on the same shared object.
 * This hook buffers rapid moves and sends them one at a time,
 * waiting for each to settle before sending the next.
 */

import React, { useRef, useCallback } from 'react';

interface QueuedMove {
  id: string;  // Unique ID for toast tracking
  direction: number;
  positionX: number;
  positionZ: number;
  timestamp: number;
}

interface UseMoveQueueOptions {
  recordMove: (sessionId: string, direction: number, posX: number, posZ: number) => Promise<{ digest: string; success: boolean }>;
  sessionIdRef: React.MutableRefObject<string | null>;  // Use ref for latest value
  onMoveQueued?: (moveId: string, direction: number) => void;  // Called when move starts processing
  onMoveRecorded?: (moveId: string, digest: string, latencyMs: number, queueLength: number) => void;
  onMoveError?: (error: Error, move: QueuedMove) => void;
  maxQueueSize?: number;  // Drop oldest moves if queue gets too long
}

export function useMoveQueue(options: UseMoveQueueOptions) {
  const {
    recordMove,
    sessionIdRef,  // Use ref directly - always has latest value
    onMoveQueued,
    onMoveRecorded,
    onMoveError,
    maxQueueSize = 10,
  } = options;

  const queueRef = useRef<QueuedMove[]>([]);
  const isProcessingRef = useRef(false);
  const moveCounterRef = useRef(0);

  // Store callbacks in refs to keep functions stable
  const recordMoveRef = useRef(recordMove);
  const onMoveQueuedRef = useRef(onMoveQueued);
  const onMoveRecordedRef = useRef(onMoveRecorded);
  const onMoveErrorRef = useRef(onMoveError);

  // Keep refs in sync
  recordMoveRef.current = recordMove;
  onMoveQueuedRef.current = onMoveQueued;
  onMoveRecordedRef.current = onMoveRecorded;
  onMoveErrorRef.current = onMoveError;

  // Process the queue - sends moves one at a time
  // No dependencies - uses refs for everything to stay stable
  const processQueue = useCallback(async () => {
    if (isProcessingRef.current) {
      return; // Already processing
    }

    if (queueRef.current.length === 0) {
      return; // Nothing to process
    }

    if (!sessionIdRef.current) {
      console.warn('⚠️ No session ID, clearing queue');
      queueRef.current = [];
      return;
    }

    isProcessingRef.current = true;

    while (queueRef.current.length > 0) {
      const move = queueRef.current[0];
      const startTime = Date.now();

      try {
        console.log(`📤 Processing queued move: ${move.direction} (queue: ${queueRef.current.length})`);

        // Notify that move is being processed (show pending toast)
        onMoveQueuedRef.current?.(move.id, move.direction);

        const result = await recordMoveRef.current(
          sessionIdRef.current,
          move.direction,
          move.positionX,
          move.positionZ
        );

        const latencyMs = Date.now() - startTime;
        console.log(`⚡ Move confirmed in ${latencyMs}ms | tx: ${result.digest} | queue: ${queueRef.current.length - 1}`);

        // Remove processed move from queue
        queueRef.current.shift();

        // Notify with move ID so toast can be updated
        onMoveRecordedRef.current?.(move.id, result.digest, latencyMs, queueRef.current.length);

      } catch (error: any) {
        console.error('❌ Move failed:', error.message);

        // Check if it's an object lock error (retriable)
        if (error.message?.includes('already locked')) {
          // Wait a bit and retry - the previous tx might still be settling
          console.log('🔄 Object locked, waiting 500ms before retry...');
          await new Promise(resolve => setTimeout(resolve, 500));
          // Don't shift - retry the same move
          continue;
        }

        // For other errors, remove from queue and notify
        queueRef.current.shift();
        onMoveErrorRef.current?.(error, move);
      }
    }

    isProcessingRef.current = false;
  }, [sessionIdRef]); // Only sessionIdRef which is stable

  // Store maxQueueSize in ref too
  const maxQueueSizeRef = useRef(maxQueueSize);
  maxQueueSizeRef.current = maxQueueSize;

  // Add a move to the queue - stable function, no changing dependencies
  const enqueueMove = useCallback((direction: number, positionX: number, positionZ: number) => {
    moveCounterRef.current++;
    const moveId = `move-${Date.now()}-${moveCounterRef.current}`;

    const move: QueuedMove = {
      id: moveId,
      direction,
      positionX,
      positionZ,
      timestamp: Date.now(),
    };

    // Enforce max queue size - drop oldest if too many
    if (queueRef.current.length >= maxQueueSizeRef.current) {
      const dropped = queueRef.current.shift();
      console.log(`⚠️ Queue full, dropped oldest move: ${dropped?.direction}`);
    }

    queueRef.current.push(move);
    console.log(`📥 Queued move: ${direction} (queue size: ${queueRef.current.length})`);

    // Start processing if not already
    processQueue();
  }, [processQueue]);

  // Clear the queue (e.g., on game over)
  const clearQueue = useCallback(() => {
    const cleared = queueRef.current.length;
    queueRef.current = [];
    console.log(`🗑️ Cleared ${cleared} queued moves`);
  }, []);

  // Get current queue status
  const getQueueStatus = useCallback(() => ({
    length: queueRef.current.length,
    isProcessing: isProcessingRef.current,
  }), []);

  return {
    enqueueMove,
    clearQueue,
    getQueueStatus,
    queueLength: queueRef.current.length,
  };
}
