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
import { Transaction } from "@mysten/sui/transactions";
import { CONTRACT_CONFIG, CONTRACT_FUNCTIONS } from "@/config/contracts";

let hasShownTitle = false;

interface HomeScreenProps {
  coins: number;
  onPlay: () => void;
}

interface KeyboardEvent {
  keyCode: number;
}

interface SuiObjectChange {
  type: string;
  objectId?: string;
  owner?: {
    Shared?: {
      initial_shared_version: number;
    };
  };
}

function Screen(props: HomeScreenProps): JSX.Element {
  const { setCharacter, character, gameSessionId, setGameSessionId } = React.useContext(GameContext);
  const animation = new Animated.Value(0);

  // Blockchain integration
  const account = useCurrentAccount();
  const { mutate: signAndExecute } = useSignAndExecuteTransaction();
  const { delegatorAddress, isInitialized: isDelegatorReady, fundDelegatorForGame } = useDelegator();
  const { toasts, addToast, addErrorToast, updateToast, removeToast } = useTransactionToast();
  const [isCreatingSession, setIsCreatingSession] = React.useState<boolean>(false);
  const suiClient = useSuiClient();

  // Function to create game session on blockchain
  const startGameOnChain = React.useCallback(async (): Promise<boolean> => {
    if (!account || !isDelegatorReady || !delegatorAddress) {
      addErrorToast('Please connect your wallet first');
      return false;
    }

    if (isCreatingSession) {
      return false;
    }

    setIsCreatingSession(true);
    const toastId = addToast('pending');

    try {
      const transaction = new Transaction();
      transaction.setSender(account.address);

      // Fund delegator with gas (0.1 SUI)
      const gameGasAmount = CONTRACT_CONFIG.GAME_GAS_AMOUNT;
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
        },
        {
          onSuccess: async (result) => {
            console.log('✅ Game session created:', result.digest);

            try {
              // Fetch full transaction details to get decoded object changes
              const txDetails = await suiClient.getTransactionBlock({
                digest: result.digest,
                options: {
                  showObjectChanges: true,
                },
              });

              console.log('Transaction details:', txDetails);
              console.log('Object changes:', txDetails.objectChanges);

              // Find the shared GameSession object from objectChanges
              const gameSession = txDetails.objectChanges?.find((obj: SuiObjectChange) =>
                obj.type === 'created' &&
                obj.owner &&
                typeof obj.owner === 'object' &&
                'Shared' in obj.owner
              );

              if (gameSession?.objectId) {
                const sessionId = gameSession.objectId;
                console.log('🎮 Game session ID:', sessionId);
                setGameSessionId(sessionId);
              } else {
                console.error('⚠️ Could not find GameSession in transaction');
                console.error('Available object changes:', txDetails.objectChanges);
              }

              updateToast(toastId, 'confirmed');
              setIsCreatingSession(false);

              // Start the actual game
              props.onPlay();
            } catch (error) {
              console.error('❌ Failed to fetch transaction details:', error);
              updateToast(toastId, 'confirmed');
              setIsCreatingSession(false);
              // Still start the game even if we couldn't get session ID
              props.onPlay();
            }
          },
          onError: (error) => {
            console.error('❌ Failed to create game session:', error);
            addErrorToast(error.message || 'Failed to create game session');
            setIsCreatingSession(false);
            removeToast(toastId);
          },
        }
      );

      return true;
    } catch (error: any) {
      console.error('Error starting game on-chain:', error);
      addErrorToast(error.message || 'Failed to start game');
      setIsCreatingSession(false);
      removeToast(toastId);
      return false;
    }
  }, [account, isDelegatorReady, delegatorAddress, signAndExecute, addToast, updateToast, addErrorToast, removeToast, props, isCreatingSession, suiClient, setGameSessionId]);

  React.useEffect(() => {
    function onKeyUp(event: KeyboardEvent) {
      // Space, up-arrow
      if ([32, 38].includes(event.keyCode)) {
        startGameOnChain();
      }
    }

    window.addEventListener("keyup", onKeyUp as any, false);
    return () => {
      window.removeEventListener("keyup", onKeyUp as any);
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
          Animated.timing(animation, {
            toValue: 0,
            duration: 400,
            useNativeDriver: process.env.EXPO_OS !== "web",
            easing: Easing.in(Easing.qubic),
            onComplete: ({ finished }) => {
              if (finished) {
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

        <Animated.Image
          source={require("../../assets/images/title.png")}
          style={[styles.title, animatedTitleStyle]}
          resizeMode="contain"
        />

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
  title: {
    // color: 'white',
    // fontSize: 48,
    // backgroundColor: 'transparent',
    // textAlign: 'center',
    maxWidth: 600,
    width: "80%",
    height: 300,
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
