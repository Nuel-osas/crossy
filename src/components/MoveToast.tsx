/**
 * MoveToast - Toast for on-chain move confirmations
 * Shows pending spinner, then confirms with green dot
 */

import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Animated, Platform, ActivityIndicator, TouchableOpacity, Linking } from 'react-native';
import { MoveToastData } from '../hooks/useMoveToast';
import { getExplorerUrl } from '../config/contracts';

interface MoveToastProps extends MoveToastData {
  onRemove: (id: string) => void;
}

export function MoveToast({ id, status, txDigest, moveNumber, onRemove }: MoveToastProps) {
  const slideAnim = useRef(new Animated.Value(-300)).current; // Slide from left
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Slide in from left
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

    // Auto-dismiss confirmed toasts after 5s
    if (status === 'confirmed') {
      const timer = setTimeout(() => {
        dismissToast();
      }, 5000);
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
    ]).start(() => onRemove(id));
  };

  const formatHash = (hash: string) => {
    if (!hash) return '';
    const upper = hash.toUpperCase();
    if (upper.length <= 14) return upper;
    return `${upper.slice(0, 8)}...${upper.slice(-4)}`;
  };

  const handlePress = () => {
    if (txDigest) {
      const explorerUrl = getExplorerUrl(txDigest, 'testnet');
      Linking.openURL(explorerUrl);
    }
  };

  const isLoading = status === 'pending';
  const isConfirmed = status === 'confirmed';

  const getTitle = () => {
    if (isLoading) return 'SETTLING TRANSACTION...';
    if (isConfirmed) return 'TRANSACTION CONFIRMED!';
    return 'TRANSACTION FAILED';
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
        style={styles.toastInner}
        onPress={handlePress}
        activeOpacity={0.8}
        disabled={!txDigest}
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
            {txDigest && (
              <Text style={styles.hash}>
                TXN HASH:<Text style={styles.hashValue}>{formatHash(txDigest)}</Text>
              </Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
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
    <View style={styles.container} pointerEvents="box-none">
      {toasts.slice(0, 3).map((toast) => (
        <MoveToast key={toast.id} {...toast} onRemove={onRemove} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    zIndex: 1000,
    alignItems: 'flex-start',
    maxWidth: 280,
  },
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
});
