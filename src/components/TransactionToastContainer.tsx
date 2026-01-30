/**
 * TransactionToastContainer - Manages multiple toast notifications
 * Displays toasts in a stacked layout at the bottom-left of the screen
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { TransactionToast, type ToastProps } from './TransactionToast';

interface TransactionToastContainerProps {
  toasts: Array<Omit<ToastProps, 'onRemove'>>;
  onRemove: (id: string) => void;
}

export function TransactionToastContainer({
  toasts,
  onRemove,
}: TransactionToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <View style={styles.container} pointerEvents="box-none">
      {toasts.map((toast) => (
        <TransactionToast key={toast.id} {...toast} onRemove={onRemove} />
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
});
