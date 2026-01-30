/**
 * useMoveStream Hook - Real-time monitoring of on-chain moves
 * Uses Sui SDK's event query API (browser-compatible)
 *
 * For true gRPC streaming, run the sui-mirai-grpc monitor separately
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { useSuiClient } from '@mysten/dapp-kit';
import { CONTRACT_CONFIG, MOVE_DIRECTIONS } from '../config/contracts';

// Event types matching the contract
export interface MoveRecordedEvent {
  sessionId: string;
  player: string;
  moveNumber: number;
  direction: number;
  directionName: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  positionX: number;
  positionZ: number;
  timestamp: number;
  txDigest: string;
}

export interface GameStartedEvent {
  sessionId: string;
  player: string;
  delegator: string;
  startTime: number;
  txDigest: string;
}

export interface GameEndedEvent {
  sessionId: string;
  player: string;
  score: number;
  totalMoves: number;
  durationMs: number;
  isNewPersonalBest: boolean;
  isNewGlobalRecord: boolean;
  txDigest: string;
}

export interface StreamStats {
  totalMoves: number;
  gamesStarted: number;
  gamesEnded: number;
  lastUpdateTime: number;
}

interface UseMoveStreamOptions {
  sessionId?: string;
  playerAddress?: string;
  pollIntervalMs?: number;
  maxEventsBuffer?: number;
  enabled?: boolean;
  onMove?: (move: MoveRecordedEvent) => void;
  onGameStart?: (event: GameStartedEvent) => void;
  onGameEnd?: (event: GameEndedEvent) => void;
}

const DIRECTION_NAMES: Record<number, 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'> = {
  [MOVE_DIRECTIONS.UP]: 'UP',
  [MOVE_DIRECTIONS.DOWN]: 'DOWN',
  [MOVE_DIRECTIONS.LEFT]: 'LEFT',
  [MOVE_DIRECTIONS.RIGHT]: 'RIGHT',
};

export function useMoveStream(options: UseMoveStreamOptions = {}) {
  const {
    sessionId,
    playerAddress,
    pollIntervalMs = 500, // Poll every 500ms for near real-time updates
    maxEventsBuffer = 100,
    enabled = true,
    onMove,
    onGameStart,
    onGameEnd,
  } = options;

  const [isPolling, setIsPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moves, setMoves] = useState<MoveRecordedEvent[]>([]);
  const [gameStarts, setGameStarts] = useState<GameStartedEvent[]>([]);
  const [gameEnds, setGameEnds] = useState<GameEndedEvent[]>([]);
  const [stats, setStats] = useState<StreamStats>({
    totalMoves: 0,
    gamesStarted: 0,
    gamesEnded: 0,
    lastUpdateTime: Date.now(),
  });

  const suiClient = useSuiClient();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const seenDigestsRef = useRef<Set<string>>(new Set());
  const cursorRef = useRef<any>(null);

  // Parse MoveRecorded event
  const parseMoveEvent = useCallback((event: any): MoveRecordedEvent | null => {
    try {
      const parsed = event.parsedJson;
      if (!parsed) return null;

      const direction = Number(parsed.direction);

      return {
        sessionId: parsed.session_id,
        player: parsed.player,
        moveNumber: Number(parsed.move_number),
        direction,
        directionName: DIRECTION_NAMES[direction] || 'UP',
        positionX: Number(parsed.position_x),
        positionZ: Number(parsed.position_z),
        timestamp: Number(parsed.timestamp),
        txDigest: event.id?.txDigest || '',
      };
    } catch (err) {
      console.error('Failed to parse MoveRecorded event:', err);
      return null;
    }
  }, []);

  // Parse GameStarted event
  const parseGameStartEvent = useCallback((event: any): GameStartedEvent | null => {
    try {
      const parsed = event.parsedJson;
      if (!parsed) return null;

      return {
        sessionId: parsed.session_id,
        player: parsed.player,
        delegator: parsed.delegator,
        startTime: Number(parsed.start_time),
        txDigest: event.id?.txDigest || '',
      };
    } catch (err) {
      console.error('Failed to parse GameStarted event:', err);
      return null;
    }
  }, []);

  // Parse GameEnded event
  const parseGameEndEvent = useCallback((event: any): GameEndedEvent | null => {
    try {
      const parsed = event.parsedJson;
      if (!parsed) return null;

      return {
        sessionId: parsed.session_id,
        player: parsed.player,
        score: Number(parsed.score),
        totalMoves: Number(parsed.total_moves),
        durationMs: Number(parsed.duration_ms),
        isNewPersonalBest: parsed.is_new_personal_best === true,
        isNewGlobalRecord: parsed.is_new_global_record === true,
        txDigest: event.id?.txDigest || '',
      };
    } catch (err) {
      console.error('Failed to parse GameEnded event:', err);
      return null;
    }
  }, []);

  // Poll for events
  const pollEvents = useCallback(async () => {
    try {
      const events = await suiClient.queryEvents({
        query: {
          MoveModule: {
            package: CONTRACT_CONFIG.PACKAGE_ID,
            module: 'crossy_contracts',
          },
        },
        cursor: cursorRef.current,
        limit: 50,
        order: 'descending',
      });

      // Update cursor for pagination
      if (events.nextCursor) {
        cursorRef.current = events.nextCursor;
      }

      let newMoves: MoveRecordedEvent[] = [];
      let newGameStarts: GameStartedEvent[] = [];
      let newGameEnds: GameEndedEvent[] = [];

      for (const event of events.data) {
        // Skip already processed events
        const eventKey = `${event.id?.txDigest}-${event.id?.eventSeq}`;
        if (seenDigestsRef.current.has(eventKey)) {
          continue;
        }
        seenDigestsRef.current.add(eventKey);

        // Keep set size manageable
        if (seenDigestsRef.current.size > 1000) {
          const entries = Array.from(seenDigestsRef.current);
          seenDigestsRef.current = new Set(entries.slice(-500));
        }

        // Categorize by event type
        const eventType = event.type || '';

        if (eventType.includes('MoveRecorded')) {
          const move = parseMoveEvent(event);
          if (move) {
            // Apply filters
            if (sessionId && move.sessionId !== sessionId) continue;
            if (playerAddress && move.player !== playerAddress) continue;

            newMoves.push(move);
            onMove?.(move);
          }
        } else if (eventType.includes('GameStarted')) {
          const gameStart = parseGameStartEvent(event);
          if (gameStart) {
            if (playerAddress && gameStart.player !== playerAddress) continue;
            newGameStarts.push(gameStart);
            onGameStart?.(gameStart);
          }
        } else if (eventType.includes('GameEnded')) {
          const gameEnd = parseGameEndEvent(event);
          if (gameEnd) {
            if (sessionId && gameEnd.sessionId !== sessionId) continue;
            if (playerAddress && gameEnd.player !== playerAddress) continue;
            newGameEnds.push(gameEnd);
            onGameEnd?.(gameEnd);
          }
        }
      }

      // Update state if we have new events
      if (newMoves.length > 0) {
        setMoves(prev => [...newMoves, ...prev].slice(0, maxEventsBuffer));
        setStats(prev => ({
          ...prev,
          totalMoves: prev.totalMoves + newMoves.length,
          lastUpdateTime: Date.now(),
        }));
      }

      if (newGameStarts.length > 0) {
        setGameStarts(prev => [...newGameStarts, ...prev].slice(0, maxEventsBuffer));
        setStats(prev => ({
          ...prev,
          gamesStarted: prev.gamesStarted + newGameStarts.length,
          lastUpdateTime: Date.now(),
        }));
      }

      if (newGameEnds.length > 0) {
        setGameEnds(prev => [...newGameEnds, ...prev].slice(0, maxEventsBuffer));
        setStats(prev => ({
          ...prev,
          gamesEnded: prev.gamesEnded + newGameEnds.length,
          lastUpdateTime: Date.now(),
        }));
      }

      setError(null);
    } catch (err: any) {
      console.error('Event polling error:', err);
      setError(err.message || 'Failed to poll events');
    }
  }, [
    suiClient,
    sessionId,
    playerAddress,
    maxEventsBuffer,
    parseMoveEvent,
    parseGameStartEvent,
    parseGameEndEvent,
    onMove,
    onGameStart,
    onGameEnd,
  ]);

  // Start polling
  const startPolling = useCallback(() => {
    if (isPolling) return;

    setIsPolling(true);
    setError(null);
    cursorRef.current = null; // Reset cursor
    seenDigestsRef.current.clear(); // Clear seen events

    console.log(`🔄 Starting event polling (interval: ${pollIntervalMs}ms)`);

    // Initial poll
    pollEvents();

    // Start interval
    intervalRef.current = setInterval(pollEvents, pollIntervalMs);
  }, [isPolling, pollEvents, pollIntervalMs]);

  // Stop polling
  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsPolling(false);
    console.log('🔄 Stopped event polling');
  }, []);

  // Clear all events
  const clearEvents = useCallback(() => {
    setMoves([]);
    setGameStarts([]);
    setGameEnds([]);
    setStats({
      totalMoves: 0,
      gamesStarted: 0,
      gamesEnded: 0,
      lastUpdateTime: Date.now(),
    });
    seenDigestsRef.current.clear();
    cursorRef.current = null;
  }, []);

  // Auto-start when enabled
  useEffect(() => {
    if (enabled && !isPolling) {
      startPolling();
    } else if (!enabled && isPolling) {
      stopPolling();
    }

    return () => {
      stopPolling();
    };
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // Get moves for a specific session
  const getSessionMoves = useCallback((targetSessionId: string) => {
    return moves.filter(m => m.sessionId === targetSessionId);
  }, [moves]);

  // Get latest move
  const latestMove = moves[0] || null;

  return {
    // State
    isPolling,
    error,

    // Event data
    moves,
    gameStarts,
    gameEnds,
    latestMove,
    stats,

    // Actions
    startPolling,
    stopPolling,
    clearEvents,
    getSessionMoves,

    // Constants
    DIRECTION_NAMES,
  };
}

/**
 * Hook to monitor a specific game session
 */
export function useGameSessionMonitor(sessionId: string | null) {
  const [sessionMoves, setSessionMoves] = useState<MoveRecordedEvent[]>([]);
  const [moveCount, setMoveCount] = useState(0);

  const handleMove = useCallback((move: MoveRecordedEvent) => {
    if (sessionId && move.sessionId === sessionId) {
      setSessionMoves(prev => [move, ...prev]);
      setMoveCount(prev => prev + 1);
      console.log(`⚡ Move #${move.moveNumber}: ${move.directionName}`);
    }
  }, [sessionId]);

  const { startPolling, stopPolling, isPolling } = useMoveStream({
    sessionId: sessionId || undefined,
    enabled: !!sessionId,
    onMove: handleMove,
  });

  const reset = useCallback(() => {
    setSessionMoves([]);
    setMoveCount(0);
  }, []);

  return {
    sessionMoves,
    moveCount,
    isPolling,
    startPolling,
    stopPolling,
    reset,
  };
}
