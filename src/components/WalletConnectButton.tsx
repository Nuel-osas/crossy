/**
 * WalletConnectButton - Glassmorphic Sui wallet connection button
 */

import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Platform } from 'react-native';
import { SuiClient } from '@mysten/sui/client';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { CONTRACT_CONFIG } from '../config/contracts';
import AsyncStorage from '@react-native-async-storage/async-storage';

const WALLET_ADDRESS_STORAGE = 'sui_wallet_address';

interface WalletConnectButtonProps {
  onConnect?: (address: string) => void;
  onDisconnect?: () => void;
}

export function WalletConnectButton({ onConnect, onDisconnect }: WalletConnectButtonProps) {
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  React.useEffect(() => {
    loadWalletAddress();
  }, []);

  const loadWalletAddress = async () => {
    try {
      const stored = await AsyncStorage.getItem(WALLET_ADDRESS_STORAGE);
      if (stored) {
        setWalletAddress(stored);
      }
    } catch (error) {
      console.error('Failed to load wallet address:', error);
    }
  };

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      // For demo purposes, generate a keypair
      // In production, you'd integrate with Sui Wallet or other wallet providers
      const keypair = new Ed25519Keypair();
      const address = keypair.getPublicKey().toSuiAddress();

      // Store the address
      await AsyncStorage.setItem(WALLET_ADDRESS_STORAGE, address);
      setWalletAddress(address);

      console.log('✅ Wallet connected:', address);
      onConnect?.(address);
    } catch (error) {
      console.error('Failed to connect wallet:', error);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await AsyncStorage.removeItem(WALLET_ADDRESS_STORAGE);
      setWalletAddress(null);
      onDisconnect?.();
      console.log('👋 Wallet disconnected');
    } catch (error) {
      console.error('Failed to disconnect wallet:', error);
    }
  };

  const truncateAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  if (walletAddress) {
    return (
      <TouchableOpacity
        style={styles.connectedButton}
        onPress={handleDisconnect}
        activeOpacity={0.8}
      >
        <View style={styles.glassBackground} />
        <View style={styles.content}>
          <View style={styles.statusDot} />
          <Text style={styles.connectedText}>{truncateAddress(walletAddress)}</Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={styles.disconnectedButton}
      onPress={handleConnect}
      activeOpacity={0.8}
      disabled={isConnecting}
    >
      <View style={styles.glassBackground} />
      <View style={styles.content}>
        <Text style={styles.disconnectedText}>
          {isConnecting ? '⏳ Connecting...' : '🔗 Connect Wallet'}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  connectedButton: {
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#34D399',
    overflow: 'hidden',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
      },
    }),
  },
  disconnectedButton: {
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    overflow: 'hidden',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
      },
    }),
  },
  glassBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34D399',
  },
  connectedText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  disconnectedText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
