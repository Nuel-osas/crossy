/**
 * WalletButton - Sui wallet connection using dApp kit
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ConnectButton, useCurrentAccount } from '@mysten/dapp-kit';

export function WalletButton() {
  const account = useCurrentAccount();

  return (
    <View style={styles.container}>
      <style jsx>{`
        :global(.wallet-connect-wrapper button) {
          background: rgba(0, 0, 0, 0.6) !important;
          color: #ffffff !important;
          border: 2px solid ${account ? '#34D399' : 'rgba(255, 255, 255, 0.3)'} !important;
          border-radius: 12px !important;
          padding: 10px 16px !important;
          font-weight: 600 !important;
          font-size: 14px !important;
          transition: all 0.2s ease !important;
          backdrop-filter: blur(20px) !important;
          -webkit-backdrop-filter: blur(20px) !important;
          min-width: 140px !important;
          cursor: pointer !important;
        }

        :global(.wallet-connect-wrapper button:hover) {
          background: rgba(0, 0, 0, 0.8) !important;
          border-color: ${account ? '#34D399' : 'rgba(255, 255, 255, 0.5)'} !important;
          transform: translateY(-2px) !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3) !important;
        }
      `}</style>
      <div className="wallet-connect-wrapper">
        <ConnectButton
          connectText="🔗 Connect Wallet"
        />
      </div>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    // Container styles if needed
  },
});
