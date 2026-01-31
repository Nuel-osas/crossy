import React from "react";
import {
  Animated,
  Dimensions,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Hand from "@/components/HandCTA";
import Footer from "@/components/Home/Footer";
import GameContext from "@/context/GameContext";
import { WalletButton } from "@/components/WalletButton";
import { useCurrentAccount, useSignAndExecuteTransaction, useSuiClient } from "@mysten/dapp-kit";
import { useDelegator } from "@/hooks/useDelegator";
import { useTransactionToast } from "@/hooks/useTransactionToast";
import { TransactionToastContainer } from "@/components/TransactionToastContainer";
import { useMoveQueue } from "@/hooks/useMoveQueue";
import { Transaction } from "@mysten/sui/transactions";
import { CONTRACT_CONFIG, CONTRACT_FUNCTIONS } from "@/config/contracts";

let hasShownTitle = false;

function Screen(props) {
  const { setCharacter, character, setGameSessionId, setRecordMoveOnChain, addPendingMoveToast, confirmMoveToast, resetMoveCounter, setIsMovePending } = React.useContext(GameContext);
  // Use useRef to keep animation stable across renders
  const animation = React.useRef(new Animated.Value(0)).current;

  // Blockchain integration
  const account = useCurrentAccount();
  const { mutate: signAndExecute } = useSignAndExecuteTransaction();
  const suiClient = useSuiClient();
  const {
    delegatorAddress,
    isInitialized: isDelegatorReady,
    fundDelegatorForGame,
    recordMove,
    checkBalance,
    autoReclaimGas,
    MOVE_DIRECTIONS,
  } = useDelegator();
  const { toasts, addToast, addErrorToast, updateToast, removeToast } = useTransactionToast();
  const [isCreatingSession, setIsCreatingSession] = React.useState(false);
  // Use ref for synchronous guard against double-calls (state is async/batched)
  const isCreatingSessionRef = React.useRef(false);

  // Store current session ID in ref for the queue
  const currentSessionIdRef = React.useRef<string | null>(null);

  // Track pending move toasts by queue move ID -> context toast ID
  const pendingMoveToastsRef = React.useRef<Map<string, string>>(new Map());

  // Move queue - processes moves sequentially to avoid object lock errors
  const { enqueueMove, clearQueue } = useMoveQueue({
    recordMove,
    sessionIdRef: currentSessionIdRef,  // Pass ref directly for latest value
    onMoveQueued: (moveId, direction) => {
      // Show "SETTLING TRANSACTION..." toast using context (persists across screens)
      const toastId = addPendingMoveToast();
      pendingMoveToastsRef.current.set(moveId, toastId);
      console.log(`📤 Move queued | id: ${moveId} | toast: ${toastId}`);
    },
    onMoveRecorded: (moveId, digest, latencyMs, queueLength) => {
      console.log(`✅ Move recorded | tx: ${digest} | ${latencyMs}ms | pending: ${queueLength}`);
      // Update toast to "TRANSACTION CONFIRMED!" using context
      const toastId = pendingMoveToastsRef.current.get(moveId);
      if (toastId) {
        confirmMoveToast(toastId, digest);
        pendingMoveToastsRef.current.delete(moveId);
      }
    },
    onMoveError: (error, move) => {
      console.error(`❌ Move ${move.direction} failed:`, error.message);
      // Remove failed toast
      const toastId = pendingMoveToastsRef.current.get(move.id);
      if (toastId) {
        // Could add error toast here if needed
        pendingMoveToastsRef.current.delete(move.id);
      }
    },
    maxQueueSize: 20, // Allow up to 20 moves queued
  });

  // Function to create game session on blockchain
  const startGameOnChain = React.useCallback(async () => {
    if (!account || !isDelegatorReady || !delegatorAddress) {
      addErrorToast('Please connect your wallet first');
      return false;
    }

    // Synchronous guard - prevents double-calls even with rapid taps
    if (isCreatingSessionRef.current) {
      console.log('⚠️ Session creation already in progress, ignoring duplicate call');
      return false;
    }
    isCreatingSessionRef.current = true;
    setIsCreatingSession(true);
    const toastId = addToast('pending');

    try {
      // Step 1: Reclaim any leftover SUI from delegator back to wallet
      const currentBalance = await checkBalance();
      if (currentBalance > BigInt(0)) {
        console.log(`🔄 Reclaiming ${Number(currentBalance) / 1_000_000_000} SUI from delegator...`);
        try {
          const reclaimResult = await autoReclaimGas(account.address);
          if (reclaimResult.digest) {
            console.log(`✅ Reclaimed ${Number(reclaimResult.recovered) / 1_000_000_000} SUI back to wallet`);
          }
        } catch (reclaimErr) {
          console.warn('Failed to reclaim gas (continuing anyway):', reclaimErr);
        }
      }

      // Step 2: Create transaction to fund delegator and start game
      const transaction = new Transaction();
      transaction.setSender(account.address);

      // Fund delegator with fresh 0.1 SUI
      const gameGasAmount = CONTRACT_CONFIG.GAME_GAS_AMOUNT;
      console.log(`💰 Funding delegator with ${gameGasAmount / 1_000_000_000} SUI`);

      const [gasCoin] = transaction.splitCoins(transaction.gas, [
        transaction.pure.u64(gameGasAmount),
      ]);
      transaction.transferObjects([gasCoin], transaction.pure.address(delegatorAddress));

      // Call start_game to create session on-chain
      transaction.moveCall({
        target: CONTRACT_FUNCTIONS.START_GAME,
        arguments: [
          transaction.pure.address(delegatorAddress),
          transaction.object(CONTRACT_CONFIG.CLOCK_ID),
        ],
      });

      // Sign and execute with user's wallet
      signAndExecute(
        {
          transaction,
          options: {
            showEffects: true,
            showObjectChanges: true,
          },
        } as any,
        {
          onSuccess: async (result: any) => {
            console.log('✅ Game session created:', result.digest);
            updateToast(toastId, 'confirmed');
            // NOTE: Don't reset isCreatingSessionRef here - wait until game actually starts

            // Get the GameSession object ID from the transaction result
            // Since GameSession is now a shared object, we need to find it from created objects
            let sessionObjectId: string | null = null;

            try {
              // Wait for transaction to be indexed before fetching details
              // This prevents "transaction not found" errors due to RPC indexing delay
              console.log('⏳ Waiting for transaction to be indexed...');
              const txDetails = await suiClient.waitForTransaction({
                digest: result.digest,
                options: {
                  showEffects: true,
                  showObjectChanges: true,
                },
              });

              console.log('📦 Transaction object changes:', txDetails.objectChanges);

              // Find the created GameSession object
              const gameSessionChange = txDetails.objectChanges?.find(
                (change: any) =>
                  change.type === 'created' &&
                  change.objectType?.includes('GameSession')
              );

              if (gameSessionChange && 'objectId' in gameSessionChange) {
                sessionObjectId = gameSessionChange.objectId;
                console.log('🎮 GameSession object ID from tx:', sessionObjectId);
              }
            } catch (err) {
              console.error('Failed to get GameSession from transaction:', err);
            }

            if (!sessionObjectId) {
              console.error('❌ Could not find GameSession object');
              addErrorToast('Failed to get game session ID');
              isCreatingSessionRef.current = false;
              setIsCreatingSession(false);
              return;
            }

            setGameSessionId(sessionObjectId);
            currentSessionIdRef.current = sessionObjectId;

            // Reset move counter and pending state for new game
            resetMoveCounter();
            setIsMovePending(false);
            clearQueue(); // Clear any leftover moves from previous game

            console.log('🎯 Setting up recordMoveOnChain function for session:', sessionObjectId);
            // Set up the on-chain move recording function - uses queue for sequential processing
            setRecordMoveOnChain((direction: number, positionX: number, positionZ: number) => {
              console.log('📤 Queueing move:', { direction, positionX, positionZ });
              // Enqueue the move - it will be processed sequentially
              enqueueMove(direction, positionX, positionZ);
              // Return resolved promise since game doesn't need to wait
              return Promise.resolve();
            });

            // Start the actual game
            props.onPlay();

            // Reset guard AFTER game starts
            isCreatingSessionRef.current = false;
            setIsCreatingSession(false);
          },
          onError: (error) => {
            console.error('❌ Failed to create game session:', error);
            addErrorToast(error.message || 'Failed to create game session');
            isCreatingSessionRef.current = false;
            setIsCreatingSession(false);
            removeToast(toastId);
          },
        }
      );

      return true;
    } catch (error: any) {
      console.error('Error starting game on-chain:', error);
      addErrorToast(error.message || 'Failed to start game');
      isCreatingSessionRef.current = false;
      setIsCreatingSession(false);
      removeToast(toastId);
      return false;
    }
  }, [account, isDelegatorReady, delegatorAddress, signAndExecute, suiClient, addToast, updateToast, addErrorToast, removeToast, props, isCreatingSession, recordMove, setGameSessionId, setRecordMoveOnChain, resetMoveCounter, setIsMovePending, checkBalance, autoReclaimGas, enqueueMove, clearQueue]);

  React.useEffect(() => {
    function onKeyUp({ keyCode }) {
      // Space, up-arrow
      if ([32, 38].includes(keyCode)) {
        startGameOnChain();
      }
    }

    window.addEventListener("keyup", onKeyUp, false);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [startGameOnChain]);

  React.useEffect(() => {
    if (!hasShownTitle) {
      hasShownTitle = true;

      Animated.timing(animation, {
        useNativeDriver: process.env.EXPO_OS !== "web",
        toValue: 1,
        duration: 800,
        delay: 0,
      }).start();
    }
  }, []);

  const { top, bottom, left, right } = useSafeAreaInsets();

  const animatedTitleStyle = {
    transform: [
      {
        translateX: animation.interpolate({
          inputRange: [0, 1],
          outputRange: [-Dimensions.get("window").width, 0],
        }),
      },
      {
        translateY: animation.interpolate({
          inputRange: [0, 1],
          outputRange: [-100, 0],
        }),
      },
    ],
  };
  // console.log(props);
  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: top,
          paddingBottom: bottom,
          paddingLeft: left,
          paddingRight: right,
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={1.0}
        style={[
          StyleSheet.absoluteFill,
          { justifyContent: "center", alignItems: "center" },
        ]}
        onPressIn={() => {
          // Prevent multiple triggers if already creating session
          if (isCreatingSessionRef.current) {
            return;
          }
          Animated.timing(animation, {
            toValue: 0,
            duration: 400,
            useNativeDriver: process.env.EXPO_OS !== "web",
            easing: Easing.in(Easing.qubic),
            onComplete: ({ finished }) => {
              if (finished && !isCreatingSessionRef.current) {
                startGameOnChain();
              }
            },
          }).start();
        }}
      >
        {/* Wallet Connect Button - Top Left */}
        <View style={styles.walletContainer}>
          <WalletButton />
        </View>

        {/* Coins Display - Top Right */}
        <Text style={styles.coins}>{props.coins}</Text>

        <Animated.View style={[styles.titleContainer, animatedTitleStyle]}>
          <View style={styles.titleBackground}>
            <Text style={styles.titleText}>YETI</Text>
            <Text style={styles.titleText}>CROSSING</Text>
          </View>
        </Animated.View>

        <View
          style={{
            justifyContent: "center",
            alignItems: "stretch",
            position: "absolute",
            bottom: Math.max(bottom, 8),
            left: Math.max(left, 8),
            right: Math.max(right, 8),
          }}
        >
          <View style={{ height: 64, marginBottom: 48, alignItems: "center" }}>
            {!__DEV__ && <Hand style={{ width: 36 }} />}
          </View>
          <Footer
            onCharacterSelect={() => {
              // TODO(Bacon): Create a character select page
            }}
            onShop={() => {}}
            onMultiplayer={() => {}}
            onCamera={() => {}}
          />
        </View>
      </TouchableOpacity>

      {/* Transaction Toast Notifications */}
      <TransactionToastContainer toasts={toasts} onRemove={removeToast} />
    </View>
  );
}

export default Screen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  walletContainer: {
    position: "absolute",
    top: 8,
    left: 8,
    zIndex: 10,
  },
  titleContainer: {
    maxWidth: 600,
    width: "80%",
    alignItems: "center",
    justifyContent: "center",
  },
  titleBackground: {
    backgroundColor: "#1a1a1a",
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  titleText: {
    fontFamily: "retro",
    fontSize: 64,
    fontWeight: "900",
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: 4,
    textShadowColor: "#000000",
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 0,
  },
  coins: {
    fontFamily: "retro",
    position: "absolute",
    top: 8,
    right: 8,
    color: "#f8e84d",
    fontSize: 36,
    letterSpacing: 0.9,
    backgroundColor: "transparent",
    textAlign: "right",
    boxShadow: "0px 0px 0px black",
  },
  paragraph: {
    margin: 24,
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
    color: "#34495e",
  },
});
