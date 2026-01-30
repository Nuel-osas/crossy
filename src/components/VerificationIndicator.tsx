/**
 * VerificationIndicator - Shows on-chain verification status from gRPC stream
 * Provides proof that moves were actually recorded on the Sui blockchain
 * Shows toasts with tx hash when moves are verified
 */

import React from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useEventStream, MoveRecordedEvent } from '@/hooks/useEventStream';
import { useTransactionToast } from '@/hooks/useTransactionToast';
import { TransactionToastContainer } from '@/components/TransactionToastContainer';

interface VerificationIndicatorProps {
  sessionId: string | null;
  isPlaying: boolean;
}

const DIRECTION_NAMES: Record<number, string> = {
  0: 'UP',
  1: 'DOWN',
  2: 'LEFT',
  3: 'RIGHT',
};

// Normalize session IDs for comparison (remove 0x prefix if present)
const normalizeSessionId = (id: string | null | undefined): string => {
  if (!id) return '';
  return id.toLowerCase().replace(/^0x/, '');
};

export function VerificationIndicator({ sessionId, isPlaying }: VerificationIndicatorProps) {
  const [verifiedMoves, setVerifiedMoves] = React.useState(0);
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  // Toast system for verified moves
  const { toasts, addVerifiedToast, removeToast } = useTransactionToast();

  // Connect to gRPC WebSocket stream when we have a session
  const { status, averageLatency, connect } = useEventStream({
    autoConnect: isPlaying && !!sessionId,
    sessionFilter: sessionId || undefined,
    onMove: (move, latencyMs, txDigest) => {
      // Only count moves for our session (normalize IDs to handle 0x prefix differences)
      const ourSession = normalizeSessionId(sessionId);
      const eventSession = normalizeSessionId(move.sessionId);
      console.log('🔍 Comparing sessions:', { ourSession: ourSession.slice(0, 16), eventSession: eventSession.slice(0, 16), match: ourSession === eventSession });
      if (sessionId && ourSession === eventSession) {
        setVerifiedMoves(prev => prev + 1);

        // Show toast with tx hash and latency
        const directionName = DIRECTION_NAMES[move.direction] || 'UNKNOWN';
        addVerifiedToast(
          txDigest,
          latencyMs,
          move.moveNumber,
          directionName
        );

        // Pulse animation on verification
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 100,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start();
      }
    },
  });

  // Reset on new game and connect when playing
  React.useEffect(() => {
    if (sessionId) {
      setVerifiedMoves(0);
    }
    // Manually connect when game starts
    if (isPlaying && sessionId) {
      connect();
    }
  }, [sessionId, isPlaying, connect]);

  // Log connection status for debugging (must be before early return!)
  React.useEffect(() => {
    if (isPlaying) {
      const connectionText = status.connected ? 'gRPC LIVE' : status.connecting ? 'CONNECTING...' : 'gRPC OFFLINE';
      console.log('📡 gRPC Status:', connectionText, status.error || '');
    }
  }, [status.connected, status.connecting, status.error, isPlaying]);

  // Don't show if not playing
  if (!isPlaying) return null;

  const connectionColor = status.connected ? '#4ade80' : status.connecting ? '#fbbf24' : '#ef4444';
  const connectionText = status.connected ? 'gRPC LIVE' : status.connecting ? 'CONNECTING...' : 'gRPC OFFLINE';

  return (
    <>
      {/* Connection Status Indicator */}
      <View style={styles.container}>
        <View style={styles.row}>
          <Animated.View
            style={[
              styles.statusDot,
              { backgroundColor: connectionColor, transform: [{ scale: pulseAnim }] }
            ]}
          />
          <Text style={styles.statusText}>{connectionText}</Text>
        </View>

        {status.connected && averageLatency > 0 && (
          <View style={styles.row}>
            <Text style={styles.label}>Avg:</Text>
            <Text style={[styles.value, styles.latency]}>{averageLatency}ms</Text>
          </View>
        )}
      </View>

      {/* Verification Toasts */}
      <TransactionToastContainer toasts={toasts} onRemove={removeToast} />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 8,
    padding: 8,
    minWidth: 100,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  label: {
    color: '#9ca3af',
    fontSize: 10,
    marginRight: 4,
  },
  value: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  latency: {
    color: '#4ade80',
  },
});

export default VerificationIndicator;
