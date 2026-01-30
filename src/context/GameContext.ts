import { createContext } from 'react';
import { MoveToastData } from '../components/MoveToast';

export interface GameContextType {
  character: string;
  setCharacter: (character: string) => void;
  highscore: number;
  setHighscore: (score: number) => void;
  // Blockchain state
  gameSessionId: string | null;
  setGameSessionId: (id: string | null) => void;
  // On-chain move recording
  recordMoveOnChain: ((direction: number, positionX: number, positionZ: number) => Promise<void>) | null;
  setRecordMoveOnChain: (fn: ((direction: number, positionX: number, positionZ: number) => Promise<void>) | null) => void;
  // Move pending state - blocks new moves until current one settles
  isMovePending: boolean;
  setIsMovePending: (pending: boolean) => void;
  // Move toasts for on-chain confirmations
  moveToasts: MoveToastData[];
  addMoveToast: (direction: number, latencyMs: number, txDigest: string) => void;
  removeMoveToast: (id: string) => void;
  resetMoveCounter: () => void;
}

export default createContext<GameContextType>({
  character: 'icelofi',
  setCharacter() {},
  highscore: 0,
  setHighscore() {},
  gameSessionId: null,
  setGameSessionId() {},
  recordMoveOnChain: null,
  setRecordMoveOnChain() {},
  isMovePending: false,
  setIsMovePending() {},
  moveToasts: [],
  addMoveToast() {},
  removeMoveToast() {},
  resetMoveCounter() {},
});
