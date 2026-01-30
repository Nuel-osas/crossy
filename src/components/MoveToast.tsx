/**
 * MoveToast - Compact, fast toast for on-chain move confirmations
 * Shows direction emoji + latency, auto-dismisses in 1.5s
 */

import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Animated, Platform } from 'react-native';

export interface MoveToastData {
  id: string;
  direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  moveNumber: number;
  latencyMs: number;
  txDigest: string;
}

interface MoveToastProps extends MoveToastData {
  onRemove: (id: string) => void;
}

const DIRECTION_EMOJI: Record<string, string> = {
  UP: '⬆️',
  DOWN: '⬇️',
  LEFT: '⬅️',
  RIGHT: '➡️',
};

export function MoveToast({ id, direction, moveNumber, latencyMs, onRemove }: MoveToastProps) {
  const slideAnim = useRef(new Animated.Value(100)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    // Slide in with bounce
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-dismiss after 1.5s
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 100,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => onRemove(id));
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  const isFast = latencyMs < 300;

  return (
    <Animated.View
      style={[
        styles.toast,
        {
          transform: [
            { translateX: slideAnim },
            { scale: scaleAnim },
          ],
          opacity: opacityAnim,
        },
      ]}
    >
      <View style={styles.content}>
        <Text style={styles.emoji}>{DIRECTION_EMOJI[direction]}</Text>
        <View style={styles.info}>
          <Text style={styles.moveText}>Move #{moveNumber}</Text>
          <Text style={[styles.latency, isFast && styles.fastLatency]}>
            {latencyMs}ms
          </Text>
        </View>
        <Text style={styles.checkmark}>✓</Text>
      </View>
    </Animated.View>
  );
}

interface MoveToastContainerProps {
  toasts: MoveToastData[];
  onRemove: (id: string) => void;
}

export function MoveToastContainer({ toasts, onRemove }: MoveToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      {toasts.slice(0, 5).map((toast) => (
        <MoveToast key={toast.id} {...toast} onRemove={onRemove} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 80,
    right: 16,
    zIndex: 1000,
    alignItems: 'flex-end',
    gap: 8,
  },
  toast: {
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(76, 175, 80, 0.5)',
    overflow: 'hidden',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(10px)',
      },
    }),
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  emoji: {
    fontSize: 18,
  },
  info: {
    alignItems: 'flex-start',
  },
  moveText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'retro',
  },
  latency: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 10,
    fontFamily: 'monospace',
  },
  fastLatency: {
    color: '#4caf50',
  },
  checkmark: {
    color: '#4caf50',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
