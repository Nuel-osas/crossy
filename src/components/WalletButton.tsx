/**
 * WalletButton - Sui wallet connection using dApp kit
 */

import React from 'react';
import { useCurrentAccount } from '@mysten/dapp-kit-react';
import { ConnectButton } from '@mysten/dapp-kit-react/ui';

// ConnectButton renders in a shadow root, so it is themed through its CSS variables.
const theme = {
  '--dapp-kit-primary': 'rgba(0, 0, 0, 0.75)',
  '--dapp-kit-primary-foreground': '#ffffff',
  '--dapp-kit-radius-md': '10px',
  '--dapp-kit-radius-lg': '10px',
  borderRadius: 12,
  borderStyle: 'solid',
  borderWidth: 2,
} as React.CSSProperties;

export function WalletButton() {
  const account = useCurrentAccount();

  return (
    <div style={{ ...theme, borderColor: account ? '#34D399' : 'rgba(255, 255, 255, 0.3)' }}>
      <ConnectButton>🔗 Connect Wallet</ConnectButton>
    </div>
  );
}
