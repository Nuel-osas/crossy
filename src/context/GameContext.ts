import { createContext } from 'react';

export default createContext({
  character: 'bacon',
  setCharacter() {},
  highscore: 0,
  setHighscore() {},
  gameSessionId: null as string | null,
  setGameSessionId: (_id: string | null) => {},
});
