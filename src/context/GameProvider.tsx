import AsyncStorage from "@react-native-async-storage/async-storage";
import * as React from "react";

import GameContext from "./GameContext";
import { useMoveToast } from "../hooks/useMoveToast";

const STORAGE_KEY = "@BouncyBacon:Character:v2"; // Changed to reset cached character
const SHOULD_REHYDRATE = true;

const defaultState = { character: "icelofi", highscore: 0 };

async function cacheAsync(value) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

async function rehydrateAsync() {
  if (!SHOULD_REHYDRATE || !AsyncStorage) {
    return defaultState;
  }
  try {
    const item = await AsyncStorage.getItem(STORAGE_KEY);
    const data = JSON.parse(item);
    return data;
  } catch (ignored) {
    return defaultState;
  }
}

export default function GameProvider({ children }) {
  const [character, setCharacter] = React.useState(defaultState.character);
  const [highscore, setHighscore] = React.useState(defaultState.highscore);
  const [gameSessionId, setGameSessionId] = React.useState<string | null>(null);
  const [recordMoveOnChain, setRecordMoveOnChain] = React.useState<((direction: number, positionX: number, positionZ: number) => Promise<void>) | null>(null);
  const [isMovePending, setIsMovePending] = React.useState(false);

  // Move toast for on-chain confirmations
  const {
    toasts: moveToasts,
    addPendingToast,
    confirmToast,
    addMoveToast,
    removeToast: removeMoveToast,
    resetCounter: resetMoveCounter
  } = useMoveToast();

  React.useEffect(() => {
    const parseModulesAsync = async () => {
      try {
        const { character, highscore } = await rehydrateAsync();
        setCharacter(character);
        setHighscore(highscore);
      } catch (ignored) {}
      //   setLoaded(true);
    };

    parseModulesAsync();
  }, []);

  return (
    <GameContext.Provider
      value={{
        character,
        setCharacter: (character) => {
          setCharacter(character);
          cacheAsync({ character, highscore });
        },
        highscore,
        setHighscore: (highscore) => {
          setHighscore(highscore);
          cacheAsync({ character, highscore });
        },
        gameSessionId,
        setGameSessionId,
        recordMoveOnChain,
        setRecordMoveOnChain: (fn) => setRecordMoveOnChain(() => fn),
        isMovePending,
        setIsMovePending,
        moveToasts,
        addPendingMoveToast: addPendingToast,
        confirmMoveToast: confirmToast,
        addMoveToast,
        removeMoveToast,
        resetMoveCounter,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}
