/**
 * TransactionToast Component - Individual toast notification
 * Features glassmorphic styling for a modern, elegant look
 */

import React, { useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Animated, Linking, Platform } from 'react-native';
import { getExplorerUrl } from '../config/contracts';

export interface ToastProps {
  id: string;
  status: 'pending' | 'confirmed' | 'error' | 'verified';
  txHash?: string;
  message?: string;
  latencyMs?: number;
  moveNumber?: number;
  direction?: string;
  onRemove: (id: string) => void;
}

export function TransactionToast({ id, status, txHash, message, latencyMs, moveNumber, direction, onRemove }: ToastProps) {
  const slideAnim = React.useRef(new Animated.Value(300)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Slide in animation
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-dismiss timers
    if (status === 'confirmed') {
      const timer = setTimeout(() => {
        dismissToast();
      }, 10000);
      return () => clearTimeout(timer);
    } else if (status === 'verified') {
      // Verified moves dismiss faster
      const timer = setTimeout(() => {
        dismissToast();
      }, 4000);
      return () => clearTimeout(timer);
    } else if (status === 'error') {
      const timer = setTimeout(() => {
        dismissToast();
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [status]);

  const dismissToast = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 300,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onRemove(id);
    });
  };

  const truncateHash = (hash: string) => {
    if (hash.length <= 16) return hash;
    return `${hash.slice(0, 8)}...${hash.slice(-4)}`;
  };

  const handlePress = () => {
    if (status === 'error') {
      dismissToast();
      return;
    }
    if (txHash) {
      const explorerUrl = getExplorerUrl(txHash, 'testnet');
      Linking.openURL(explorerUrl);
    }
  };

  const getStatusIcon = () => {
    if (status === 'pending') {
      return '⏳';
    } else if (status === 'confirmed') {
      return '✅';
    } else if (status === 'verified') {
      return '⚡';
    } else {
      return '❌';
    }
  };

  const getStatusColor = () => {
    if (status === 'pending') {
      return '#60A5FA'; // Blue
    } else if (status === 'confirmed') {
      return '#34D399'; // Green
    } else if (status === 'verified') {
      return '#A78BFA'; // Purple for verified
    } else {
      return '#F87171'; // Red
    }
  };

  const getTitle = () => {
    if (status === 'pending') {
      return 'SETTLING TRANSACTION...';
    } else if (status === 'confirmed') {
      return 'TRANSACTION CONFIRMED!';
    } else if (status === 'verified') {
      return `MOVE #${moveNumber} ${direction} VERIFIED`;
    } else {
      return 'TRANSACTION ERROR';
    }
  };

  return (
    <Animated.View
      style={[
        styles.toast,
        {
          transform: [{ translateX: slideAnim }],
          opacity: opacityAnim,
        },
      ]}
    >
      <TouchableOpacity
        style={[styles.toastInner, { borderColor: getStatusColor() }]}
        onPress={handlePress}
        activeOpacity={0.8}
      >
        {/* Glassmorphic background effect */}
        <View style={styles.glassBackground} />

        <View style={styles.content}>
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>{getStatusIcon()}</Text>
          </View>

          <View style={styles.textContainer}>
            <Text style={styles.title}>{getTitle()}</Text>
            {status === 'verified' && txHash && (
              <Text style={styles.hash}>TX: {truncateHash(txHash)} | {latencyMs}ms</Text>
            )}
            {status !== 'error' && status !== 'verified' && txHash && (
              <Text style={styles.hash}>TXN HASH: {truncateHash(txHash)}</Text>
            )}
            {status === 'error' && message && (
              <Text style={styles.errorMessage}>{message}</Text>
            )}
          </View>

          {status !== 'error' && (
            <Text style={styles.arrow}>→</Text>
          )}

          {status === 'error' && (
            <TouchableOpacity onPress={dismissToast} style={styles.closeButton}>
              <Text style={styles.closeIcon}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    marginBottom: 12,
    width: '100%',
    maxWidth: 400,
  },
  toastInner: {
    borderRadius: 16,
    borderWidth: 2,
    overflow: 'hidden',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
      },
    }),
  },
  glassBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 18,
  },
  textContainer: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  hash: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  errorMessage: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 11,
    lineHeight: 16,
  },
  arrow: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 20,
    fontWeight: '300',
  },
  closeButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 16,
    fontWeight: '600',
  },
});
