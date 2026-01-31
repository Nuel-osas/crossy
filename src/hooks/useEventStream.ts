/**
 * useEventStream Hook - Real-time WebSocket connection to gRPC event server
 * Receives on-chain events with ~250ms latency (Sui finality)
 */

import { useEffect, useState, useCallback, useRef } from 'react';

// WebSocket server URL - uses Railway in production, localhost in dev
const DEFAULT_WS_URL = process.env.NODE_ENV === 'production'
  ? 'wss://grpc-server-production-152d.up.railway.app'
  : 'ws://localhost:8080';

// Normalize session IDs for comparison (remove 0x prefix if present)
const normalizeId = (id: string | undefined): string => {
  if (!id) return '';
  return id.toLowerCase().replace(/^0x/, '');
};

// Event types from the server
export interface MoveRecordedEvent {
  sessionId: string;
  player: string;
  moveNumber: number;
  direction: number;
  directionName: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  positionX: number;
  positionZ: number;
  onChainTimestamp: number;
}

export interface GameStartedEvent {
  sessionId: string;
  player: string;
  delegator: string;
  startTime: number;
}

export interface GameEndedEvent {
  sessionId: string;
  player: string;
  score: number;
  totalMoves: number;
  durationMs: number;
  isNewPersonalBest: boolean;
  isNewGlobalRecord: boolean;
}

export interface StreamedEvent {
  type: 'MoveRecorded' | 'GameStarted' | 'GameEnded';
  data: MoveRecordedEvent | GameStartedEvent | GameEndedEvent;
  checkpoint: string;
  txDigest: string;
  timestamp: number;
  latencyMs: number;
}

export interface ConnectionStatus {
  connected: boolean;
  connecting: boolean;
  error: string | null;
  serverStats: {
    checkpointsProcessed: number;
    eventsStreamed: number;
    movesRecorded: number;
  } | null;
}

interface UseEventStreamOptions {
  wsUrl?: string;
  autoConnect?: boolean;
  sessionFilter?: string;
  playerFilter?: string;
  onMove?: (event: MoveRecordedEvent, latencyMs: number, txDigest: string) => void;
  onGameStart?: (event: GameStartedEvent, latencyMs: number) => void;
  onGameEnd?: (event: GameEndedEvent, latencyMs: number) => void;
  onAnyEvent?: (event: StreamedEvent) => void;
}

export function useEventStream(options: UseEventStreamOptions = {}) {
  const {
    wsUrl = DEFAULT_WS_URL,
    autoConnect = true,
    sessionFilter,
    playerFilter,
    onMove,
    onGameStart,
    onGameEnd,
    onAnyEvent,
  } = options;

  const [status, setStatus] = useState<ConnectionStatus>({
    connected: false,
    connecting: false,
    error: null,
    serverStats: null,
  });

  const [events, setEvents] = useState<StreamedEvent[]>([]);
  const [latestMove, setLatestMove] = useState<MoveRecordedEvent | null>(null);
  const [averageLatency, setAverageLatency] = useState<number>(0);

  const wsRef = useRef<WebSocket | null>(null);
  const latenciesRef = useRef<number[]>([]);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Connect to WebSocket server
  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setStatus(prev => ({ ...prev, connecting: true, error: null }));
    console.log('🔄 Attempting to connect to:', wsUrl);

    try {
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log('✅ Connected to gRPC event stream at', wsUrl);
        setStatus(prev => ({
          ...prev,
          connected: true,
          connecting: false,
          error: null,
        }));
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          // Handle different message types
          switch (message.type) {
            case 'connected':
              setStatus(prev => ({
                ...prev,
                serverStats: message.data.stats,
              }));
              break;

            case 'MoveRecorded':
              handleMoveEvent(message);
              break;

            case 'GameStarted':
              handleGameStartEvent(message);
              break;

            case 'GameEnded':
              handleGameEndEvent(message);
              break;

            case 'stats':
              setStatus(prev => ({
                ...prev,
                serverStats: message.data,
              }));
              break;

            case 'error':
              console.error('Server error:', message.data);
              break;

            case 'pong':
              // Ping response, ignore
              break;
          }
        } catch (err) {
          console.error('Failed to parse message:', err);
        }
      };

      ws.onerror = (error) => {
        console.error('❌ WebSocket error - Is the gRPC server running?', error);
        console.error('   Start it with: cd sui-mirai-grpc && npm run server');
        setStatus(prev => ({
          ...prev,
          error: 'Connection error - gRPC server not running?',
        }));
      };

      ws.onclose = () => {
        console.log('🔌 Disconnected from event stream server');
        setStatus(prev => ({
          ...prev,
          connected: false,
          connecting: false,
        }));

        // Auto-reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          if (autoConnect) {
            console.log('🔄 Attempting to reconnect...');
            connect();
          }
        }, 3000);
      };

      wsRef.current = ws;
    } catch (err: any) {
      console.error('Failed to connect:', err);
      setStatus(prev => ({
        ...prev,
        connecting: false,
        error: err.message,
      }));
    }
  }, [wsUrl, autoConnect]);

  // Handle move event
  const handleMoveEvent = useCallback((message: StreamedEvent) => {
    const moveData = message.data as MoveRecordedEvent;

    // Apply filters (normalize IDs to handle 0x prefix differences)
    if (sessionFilter && normalizeId(moveData.sessionId) !== normalizeId(sessionFilter)) return;
    if (playerFilter && normalizeId(moveData.player) !== normalizeId(playerFilter)) return;

    // Track latency
    if (message.latencyMs) {
      latenciesRef.current.push(message.latencyMs);
      if (latenciesRef.current.length > 50) {
        latenciesRef.current.shift();
      }
      const avg = latenciesRef.current.reduce((a, b) => a + b, 0) / latenciesRef.current.length;
      setAverageLatency(Math.round(avg));
    }

    // Update state
    setLatestMove(moveData);
    setEvents(prev => [message, ...prev].slice(0, 100));

    // Call callback with txDigest for verification toast
    onMove?.(moveData, message.latencyMs, message.txDigest);
    onAnyEvent?.(message);

    console.log(`⚡ Move #${moveData.moveNumber}: ${moveData.directionName} [${message.latencyMs}ms] tx:${message.txDigest}`);
  }, [sessionFilter, playerFilter, onMove, onAnyEvent]);

  // Handle game start event
  const handleGameStartEvent = useCallback((message: StreamedEvent) => {
    const startData = message.data as GameStartedEvent;

    // Apply filters (normalize IDs to handle 0x prefix differences)
    if (playerFilter && normalizeId(startData.player) !== normalizeId(playerFilter)) return;

    setEvents(prev => [message, ...prev].slice(0, 100));
    onGameStart?.(startData, message.latencyMs);
    onAnyEvent?.(message);

    console.log(`🎮 Game Started [${message.latencyMs}ms]`);
  }, [playerFilter, onGameStart, onAnyEvent]);

  // Handle game end event
  const handleGameEndEvent = useCallback((message: StreamedEvent) => {
    const endData = message.data as GameEndedEvent;

    // Apply filters (normalize IDs to handle 0x prefix differences)
    if (sessionFilter && normalizeId(endData.sessionId) !== normalizeId(sessionFilter)) return;
    if (playerFilter && normalizeId(endData.player) !== normalizeId(playerFilter)) return;

    setEvents(prev => [message, ...prev].slice(0, 100));
    onGameEnd?.(endData, message.latencyMs);
    onAnyEvent?.(message);

    const emoji = endData.isNewGlobalRecord ? '🏆' : endData.isNewPersonalBest ? '⭐' : '🏁';
    console.log(`${emoji} Game Ended - Score: ${endData.score} [${message.latencyMs}ms]`);
  }, [sessionFilter, playerFilter, onGameEnd, onAnyEvent]);

  // Disconnect
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  // Request stats from server
  const requestStats = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'getStats' }));
    }
  }, []);

  // Clear events
  const clearEvents = useCallback(() => {
    setEvents([]);
    setLatestMove(null);
    latenciesRef.current = [];
    setAverageLatency(0);
  }, []);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Get moves only
  const moves = events
    .filter(e => e.type === 'MoveRecorded')
    .map(e => e.data as MoveRecordedEvent);

  return {
    // Connection
    status,
    connect,
    disconnect,

    // Data
    events,
    moves,
    latestMove,
    averageLatency,

    // Actions
    requestStats,
    clearEvents,
  };
}

/**
 * Simplified hook for monitoring a specific game session
 */
export function useSessionStream(sessionId: string | null, wsUrl?: string) {
  const [moveCount, setMoveCount] = useState(0);
  const [sessionMoves, setSessionMoves] = useState<MoveRecordedEvent[]>([]);

  const handleMove = useCallback((move: MoveRecordedEvent) => {
    setMoveCount(prev => prev + 1);
    setSessionMoves(prev => [move, ...prev]);
  }, []);

  const { status, latestMove, averageLatency, connect, disconnect } = useEventStream({
    wsUrl,
    sessionFilter: sessionId || undefined,
    autoConnect: !!sessionId,
    onMove: handleMove,
  });

  const reset = useCallback(() => {
    setMoveCount(0);
    setSessionMoves([]);
  }, []);

  return {
    connected: status.connected,
    moveCount,
    sessionMoves,
    latestMove,
    averageLatency,
    connect,
    disconnect,
    reset,
  };
}
