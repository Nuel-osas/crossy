/**
 * useDelegator Hook - Enables seamless transaction signing
 * Generates a delegator keypair that signs transactions automatically
 * without requiring wallet popups for every game action
 */

import { useEffect, useState, useCallback } from 'react';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { Transaction } from '@mysten/sui/transactions';
import { CONTRACT_CONFIG } from '../config/contracts';
import { useSuiClient } from '@mysten/dapp-kit';

// Use localStorage for web, AsyncStorage would be for React Native
const storage = typeof window !== 'undefined' ? window.localStorage : null;

const DELEGATOR_KEY_STORAGE = 'crossy_delegator_key';

export interface DelegatorState {
  keypair: Ed25519Keypair | null;
  address: string | null;
  balance: bigint;
  isInitialized: boolean;
}

export function useDelegator() {
  const [delegatorState, setDelegatorState] = useState<DelegatorState>({
    keypair: null,
    address: null,
    balance: BigInt(0),
    isInitialized: false,
  });

  const suiClient = useSuiClient();

  // Initialize or load delegator keypair
  useEffect(() => {
    const initDelegator = () => {
      if (!storage) {
        console.error('localStorage not available');
        return;
      }

      try {
        const storedKey = storage.getItem(DELEGATOR_KEY_STORAGE);
        let keypair: Ed25519Keypair;

        if (storedKey) {
          // Restore existing keypair
          const privateKeyBytes = Uint8Array.from(JSON.parse(storedKey));
          const actualPrivateKey = privateKeyBytes.slice(0, 32);
          keypair = Ed25519Keypair.fromSecretKey(actualPrivateKey);
          console.log('✅ Restored existing delegator keypair');
        } else {
          // Generate new keypair
          keypair = new Ed25519Keypair();
          // Store only the first 32 bytes (actual private key)
          const secretKey = keypair.getSecretKey();
          const privateKeyArray = Array.from(secretKey.slice(0, 32));
          storage.setItem(DELEGATOR_KEY_STORAGE, JSON.stringify(privateKeyArray));
          console.log('🔑 Generated new delegator keypair');
        }

        const address = keypair.getPublicKey().toSuiAddress();

        setDelegatorState({
          keypair,
          address,
          balance: BigInt(0),
          isInitialized: true,
        });

        console.log('🎮 Delegator address:', address);
      } catch (error) {
        console.error('Failed to initialize delegator:', error);
      }
    };

    initDelegator();
  }, []);

  // Check delegator balance
  const checkBalance = useCallback(async (): Promise<bigint> => {
    if (!delegatorState.address) {
      return BigInt(0);
    }

    try {
      const balance = await suiClient.getBalance({
        owner: delegatorState.address,
        coinType: '0x2::sui::SUI',
      });

      const totalBalance = BigInt(balance.totalBalance);
      setDelegatorState(prev => ({ ...prev, balance: totalBalance }));
      return totalBalance;
    } catch (error) {
      console.error('Failed to check delegator balance:', error);
      return BigInt(0);
    }
  }, [delegatorState.address, suiClient]);

  // Fund delegator for a game session (called from main wallet)
  const fundDelegatorForGame = useCallback(async (
    mainWalletAddress: string,
  ): Promise<{ success: boolean; tx?: Transaction }> => {
    if (!delegatorState.address) {
      throw new Error('Delegator not initialized');
    }

    const tx = new Transaction();
    tx.setSender(mainWalletAddress);

    // Calculate gas needed for game session
    const gasNeeded = BigInt(CONTRACT_CONFIG.GAME_GAS_AMOUNT);

    // Split gas for delegator
    const [gasCoin] = tx.splitCoins(tx.gas, [tx.pure.u64(gasNeeded)]);
    tx.transferObjects([gasCoin], tx.pure.address(delegatorState.address));

    console.log(`💰 Funding delegator with ${Number(gasNeeded) / 1_000_000_000} SUI`);

    return { success: true, tx };
  }, [delegatorState.address]);

  // Record move using delegator (seamless - no wallet popup!)
  const recordMove = useCallback(async (
    gameSessionId: string,
    x: number,
    y: number,
    z: number,
  ): Promise<{ digest: string; success: boolean }> => {
    console.log('🎯 recordMove called', {
      gameSessionId,
      position: { x, y, z },
      hasKeypair: !!delegatorState.keypair,
      delegatorAddress: delegatorState.address,
    });

    if (!delegatorState.keypair || !delegatorState.address) {
      const error = 'Delegator not initialized';
      console.error('❌', error);
      throw new Error(error);
    }

    try {
      const tx = new Transaction();
      tx.setSender(delegatorState.address);

      console.log('🔧 Building transaction...', {
        packageId: CONTRACT_CONFIG.PACKAGE_ID,
        sessionId: gameSessionId,
        position: {
          x: Math.floor(x),
          y: Math.floor(y),
          z: Math.floor(z),
        },
      });

      // Call record_move with delegator signing
      tx.moveCall({
        target: `${CONTRACT_CONFIG.PACKAGE_ID}::crossy_contracts::record_move`,
        arguments: [
          tx.object(gameSessionId),
          tx.pure.u64(Math.floor(x)),
          tx.pure.u64(Math.floor(y)),
          tx.pure.u64(Math.floor(z)),
          tx.object(CONTRACT_CONFIG.CLOCK_ID),
        ],
      });

      console.log('📤 Signing and executing transaction...');

      // Execute with delegator keypair (no wallet popup!)
      const result = await suiClient.signAndExecuteTransaction({
        signer: delegatorState.keypair,
        transaction: tx,
        options: {
          showEffects: true,
        },
      });

      console.log('🎮 Move recorded on-chain:', result.digest);

      return {
        digest: result.digest,
        success: result.effects?.status.status === 'success',
      };
    } catch (error: any) {
      console.error('❌ Failed to record move:', error);
      console.error('Error details:', {
        message: error?.message,
        code: error?.code,
        data: error?.data,
      });
      throw error;
    }
  }, [delegatorState.keypair, delegatorState.address, suiClient]);

  // Submit score using delegator (seamless - no wallet popup!)
  const submitGameScore = useCallback(async (
    gameSessionId: string,
    score: number,
  ): Promise<{ digest: string; success: boolean }> => {
    if (!delegatorState.keypair || !delegatorState.address) {
      throw new Error('Delegator not initialized');
    }

    try {
      const tx = new Transaction();
      tx.setSender(delegatorState.address);

      // Call end_game with delegator signing
      tx.moveCall({
        target: `${CONTRACT_CONFIG.PACKAGE_ID}::crossy_contracts::end_game`,
        arguments: [
          tx.object(gameSessionId),
          tx.object(CONTRACT_CONFIG.GAME_STATS_ID),
          tx.pure.u64(score),
          tx.object(CONTRACT_CONFIG.CLOCK_ID),
        ],
      });

      // Execute with delegator keypair (no wallet popup!)
      const result = await suiClient.signAndExecuteTransaction({
        signer: delegatorState.keypair,
        transaction: tx,
        options: {
          showEffects: true,
        },
      });

      console.log('🎯 Score submitted seamlessly:', result.digest);

      return {
        digest: result.digest,
        success: result.effects?.status.status === 'success',
      };
    } catch (error) {
      console.error('Failed to submit score:', error);
      throw error;
    }
  }, [delegatorState.keypair, delegatorState.address, suiClient]);

  // Auto-reclaim remaining gas after game (seamless)
  const autoReclaimGas = useCallback(async (
    mainWalletAddress: string,
  ): Promise<{ digest: string; recovered: bigint }> => {
    if (!delegatorState.keypair || !delegatorState.address) {
      throw new Error('Delegator not initialized');
    }

    try {
      const balance = await suiClient.getBalance({
        owner: delegatorState.address,
        coinType: '0x2::sui::SUI',
      });

      const totalBalance = BigInt(balance.totalBalance);

      if (totalBalance === BigInt(0)) {
        console.log('Delegator wallet is empty');
        return { digest: '', recovered: BigInt(0) };
      }

      const tx = new Transaction();
      tx.setSender(delegatorState.address);

      // Transfer gas coin itself - SUI automatically deducts gas from it
      tx.transferObjects([tx.gas], tx.pure.address(mainWalletAddress));

      // Execute with delegator keypair - NO USER SIGNATURE NEEDED!
      const result = await suiClient.signAndExecuteTransaction({
        signer: delegatorState.keypair,
        transaction: tx,
        options: {
          showEffects: true,
          showBalanceChanges: true,
        },
      });

      console.log(`✅ Auto-recovered ${Number(totalBalance) / 1_000_000_000} SUI`);

      return {
        digest: result.digest,
        recovered: totalBalance,
      };
    } catch (error: unknown) {
      console.error('Failed to auto-reclaim gas:', error);
      return { digest: '', recovered: BigInt(0) };
    }
  }, [delegatorState.keypair, delegatorState.address, suiClient]);

  return {
    // State
    delegatorAddress: delegatorState.address,
    delegatorBalance: delegatorState.balance,
    isInitialized: delegatorState.isInitialized,

    // Actions
    checkBalance,
    fundDelegatorForGame,
    recordMove,
    submitGameScore,
    autoReclaimGas,
  };
}
