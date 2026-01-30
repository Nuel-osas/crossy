/**
 * TransactionToast Component - Individual toast notification
 * Glassmorphic design with status dot and transaction hash
 */

import React, { useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Animated, Linking, Platform, ActivityIndicator } from 'react-native';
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
  const slideAnim = React.useRef(new Animated.Value(-300)).current; // Slide from left
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Slide in animation from left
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
      }, 8000);
      return () => clearTimeout(timer);
    } else if (status === 'verified') {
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
        toValue: -300,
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

  const formatHash = (hash: string) => {
    if (!hash) return '';
    // Format: 0X83B1D9...4DFE (uppercase, abbreviated)
    const upper = hash.toUpperCase();
    if (upper.length <= 14) return upper;
    return `${upper.slice(0, 8)}...${upper.slice(-4)}`;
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

  const getTitle = () => {
    if (status === 'pending') {
      return 'SETTLING TRANSACTION...';
    } else if (status === 'confirmed') {
      return 'TRANSACTION CONFIRMED!';
    } else if (status === 'verified') {
      return 'MOVE VERIFIED!';
    } else {
      return 'TRANSACTION FAILED';
    }
  };

  const isLoading = status === 'pending';
  const isConfirmed = status === 'confirmed' || status === 'verified';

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
        style={styles.toastInner}
        onPress={handlePress}
        activeOpacity={0.8}
      >
        {/* Glassmorphic background */}
        <View style={styles.glassBackground} />

        <View style={styles.content}>
          {/* Status indicator */}
          <View style={styles.statusContainer}>
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <View style={[
                styles.statusDot,
                isConfirmed ? styles.statusDotGreen : styles.statusDotRed
              ]} />
            )}
          </View>

          {/* Text content */}
          <View style={styles.textContainer}>
            <Text style={[styles.title, isConfirmed && styles.titleGreen]}>
              {getTitle()}
            </Text>
            {txHash && (
              <Text style={styles.hash}>
                TXN HASH:<Text style={styles.hashValue}>{formatHash(txHash)}</Text>
              </Text>
            )}
            {status === 'error' && message && (
              <Text style={styles.errorMessage} numberOfLines={1}>{message}</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    marginBottom: 8,
  },
  toastInner: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      },
    }),
  },
  glassBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(30, 30, 30, 0.85)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  statusContainer: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusDotGreen: {
    backgroundColor: '#22c55e',
    shadowColor: '#22c55e',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  statusDotRed: {
    backgroundColor: '#ef4444',
  },
  textContainer: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 0.5,
  },
  titleGreen: {
    color: '#22c55e',
  },
  hash: {
    color: '#888888',
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  hashValue: {
    color: '#FFFFFF',
    textDecorationLine: 'underline',
  },
  errorMessage: {
    color: '#ef4444',
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});
