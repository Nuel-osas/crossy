import { GLView } from "expo-gl";
import React, { Component } from "react";
import {
  Animated,
  Dimensions,
  StyleSheet,
  Platform,
  Vibration,
  View,
  useColorScheme,
} from "react-native";

import GestureRecognizer, { swipeDirections } from "@/components/GestureView";
import Score from "@/components/ScoreText";
import Engine from "@/GameEngine";
import State from "@/state";
import GameOverScreen from "@/screens/GameOverScreen";
import HomeScreen from "@/screens/HomeScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import GameContext from "@/context/GameContext";
import { MoveToastContainer } from "@/components/MoveToast";
import { VerificationIndicator } from "@/components/VerificationIndicator";
import { CountdownTimer } from "@/components/CountdownTimer";

const GAME_DURATION_SECONDS = 120; // 2 minutes

const DEBUG_CAMERA_CONTROLS = false;

class Game extends Component {
  /// Reserve State for UI related updates...
  state = {
    ready: false,
    score: 0,
    viewKey: 0,
    gameState: State.Game.none,
    showSettings: false,
    timerRemaining: GAME_DURATION_SECONDS,
    // gameState: State.Game.gameOver
  };

  timerIntervalRef: ReturnType<typeof setInterval> | null = null;

  transitionScreensValue = new Animated.Value(1);

  UNSAFE_componentWillReceiveProps(nextProps, nextState) {
    if (nextState.gameState && nextState.gameState !== this.state.gameState) {
      this.updateWithGameState(nextState.gameState, this.state.gameState);
    }
    if (this.engine && nextProps.character !== this.props.character) {
      this.engine._hero.setCharacter(nextProps.character);
    }
    // if ((this.state.gameState === State.Game.playing || this.state.gameState === State.Game.paused) && nextProps.isPaused !== this.props.isPaused) {
    //   this.setState({ gameState: nextProps.isPaused ? State.Game.paused : State.Game.playing })
    // }
    // if (nextProps.character.id !== this.props.character.id) {
    //   (async () => {
    //     this.world.remove(this._hero);
    //     this._hero = this.hero.getNode(nextProps.character.id);
    //     this.world.add(this._hero);
    //     this._hero.position.set(0, groundLevel, startingRow);
    //     this._hero.scale.set(1, 1, 1);
    //     this.init();
    //   })();
    // }
  }

  startTimer = () => {
    this.clearTimer();
    this.setState({ timerRemaining: GAME_DURATION_SECONDS });
    this.timerIntervalRef = setInterval(() => {
      this.setState((prevState) => {
        const newTime = prevState.timerRemaining - 1;
        if (newTime <= 0) {
          this.clearTimer();
          // Trigger death as if hit by car
          this.engine.onCollide({}, "feathers", "car");
          return { timerRemaining: 0 };
        }
        return { timerRemaining: newTime };
      });
    }, 1000);
  };

  clearTimer = () => {
    if (this.timerIntervalRef) {
      clearInterval(this.timerIntervalRef);
      this.timerIntervalRef = null;
    }
  };

  pauseTimer = () => {
    this.clearTimer();
  };

  resumeTimer = () => {
    if (this.state.timerRemaining > 0) {
      this.clearTimer();
      this.timerIntervalRef = setInterval(() => {
        this.setState((prevState) => {
          const newTime = prevState.timerRemaining - 1;
          if (newTime <= 0) {
            this.clearTimer();
            // Trigger death as if hit by car
            this.engine.onCollide({}, "feathers", "car");
            return { timerRemaining: 0 };
          }
          return { timerRemaining: newTime };
        });
      }, 1000);
    }
  };

  transitionToGamePlayingState = () => {
    Animated.timing(this.transitionScreensValue, {
      toValue: 0,
      useNativeDriver: true,
      duration: 200,
      onComplete: ({ finished }) => {
        this.engine.setupGame(this.props.character);
        this.engine.init();

        if (finished) {
          Animated.timing(this.transitionScreensValue, {
            toValue: 1,
            useNativeDriver: true,
            duration: 300,
          }).start();
        }
      },
    }).start();
  };

  updateWithGameState = (gameState) => {
    if (!gameState) throw new Error("gameState cannot be undefined");

    if (gameState === this.state.gameState) {
      return;
    }
    const lastState = this.state.gameState;

    this.setState({ gameState });
    this.engine.gameState = gameState;
    const { playing, gameOver, paused, none } = State.Game;

    // Notify parent of playing state change
    if (this.props.onPlayingChange) {
      this.props.onPlayingChange(gameState === playing);
    }
    switch (gameState) {
      case playing:
        if (lastState === paused) {
          this.engine.unpause();
          this.resumeTimer();
        } else if (lastState !== none) {
          this.transitionToGamePlayingState();
          this.startTimer();
        } else {
          // Coming straight from the menu.
          this.engine._hero.stopIdle();
          this.onSwipe(swipeDirections.SWIPE_UP);
          this.startTimer();
        }

        break;
      case gameOver:
        this.clearTimer();
        break;
      case paused:
        this.engine.pause();
        this.pauseTimer();
        break;
      case none:
        this.clearTimer();
        this.setState({ timerRemaining: GAME_DURATION_SECONDS });
        if (lastState === gameOver) {
          this.transitionToGamePlayingState();
        }
        this.newScore();

        break;
      default:
        break;
    }
  };

  componentWillUnmount() {
    cancelAnimationFrame(this.engine.raf);
    this.clearTimer();
  }

  async componentDidMount() {
    // AudioManager.sounds.bg_music.setVolumeAsync(0.05);
    // await AudioManager.playAsync(
    //   AudioManager.sounds.bg_music, true
    // );

    Dimensions.addEventListener("change", this.onScreenResize);
  }

  onScreenResize = ({ window }) => {
    this.engine.updateScale();
  };

  componentWillUnmount() {
    Dimensions.removeEventListener("change", this.onScreenResize);
    this.clearTimer();
  }

  UNSAFE_componentWillMount() {
    this.engine = new Engine();
    // this.engine.hideShadows = this.hideShadows;
    this.engine.onUpdateScore = (position) => {
      if (this.state.score < position) {
        this.setState({ score: position });
      }
    };
    this.engine.onGameInit = () => {
      this.setState({ score: 0 });
    };
    this.engine._isGameStateEnded = () => {
      return this.state.gameState !== State.Game.playing;
    };
    this.engine.onGameReady = () => this.setState({ ready: true });
    this.engine.onGameEnded = () => {
      this.setState({ gameState: State.Game.gameOver });
      // this.props.navigation.navigate('GameOver')
    };
    this.engine.setupGame(this.props.character);
    this.engine.init();
  }

  newScore = () => {
    Vibration.cancel();
    // this.props.setGameState(State.Game.playing);
    this.setState({ score: 0 });
    this.engine.init();
  };

  onSwipe = (gestureName) => {
    // OPTIMISTIC: Don't block - allow rapid moves, gRPC stream confirms
    this.engine.moveWithDirection(gestureName, this.props.recordMoveOnChain);
  };

  renderGame = () => {
    if (!this.state.ready) return;

    return (
      <GestureView
        style={{ pointerEvents: DEBUG_CAMERA_CONTROLS ? "none" : undefined }}
        onStartGesture={this.engine.beginMoveWithDirection}
        onSwipe={this.onSwipe}
      >
        <GLView
          style={{ flex: 1, height: "100%", overflow: "hidden" }}
          onContextCreate={this.engine._onGLContextCreate}
        />
      </GestureView>
    );
  };

  renderGameOver = () => {
    if (this.state.gameState !== State.Game.gameOver) {
      return null;
    }

    return (
      <View style={StyleSheet.absoluteFillObject}>
        <GameOverScreen
          showSettings={() => {
            this.setState({ showSettings: true });
          }}
          setGameState={(state) => {
            this.updateWithGameState(state);
          }}
        />
      </View>
    );
  };

  renderHomeScreen = () => {
    if (this.state.gameState !== State.Game.none) {
      return null;
    }

    return (
      <View style={StyleSheet.absoluteFillObject}>
        <HomeScreen
          onPlay={() => {
            this.updateWithGameState(State.Game.playing);
          }}
        />
      </View>
    );
  };

  renderSettingsScreen() {
    return (
      <View style={StyleSheet.absoluteFillObject}>
        <SettingsScreen goBack={() => this.setState({ showSettings: false })} />
      </View>
    );
  }

  render() {
    const { isDarkMode, isPaused } = this.props;

    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          { flex: 1, backgroundColor: "#B8D4E8", pointerEvents: "box-none" },
          Platform.select({
            web: { position: "fixed" },
            default: { position: "absolute" },
          }),
          this.props.style,
        ]}
      >
        <Animated.View
          style={{ flex: 1, opacity: this.transitionScreensValue }}
        >
          {this.renderGame()}
        </Animated.View>
        <Score
          score={this.state.score}
          gameOver={this.state.gameState === State.Game.gameOver}
        />
        <CountdownTimer
          timeRemaining={this.state.timerRemaining}
          isPlaying={this.state.gameState === State.Game.playing}
        />
        {this.renderGameOver()}

        {this.renderHomeScreen()}

        {this.state.showSettings && this.renderSettingsScreen()}

        {isPaused && (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: "rgba(184, 212, 232, 0.8)",
                justifyContent: "center",
                alignItems: "center",
              },
            ]}
          />
        )}
      </View>
    );
  }
}

const GestureView = ({ onStartGesture, onSwipe, ...props }) => {
  const config = {
    velocityThreshold: 0.2,
    directionalOffsetThreshold: 80,
  };

  return (
    <GestureRecognizer
      onResponderGrant={() => {
        onStartGesture();
      }}
      onSwipe={(direction) => {
        onSwipe(direction);
      }}
      config={config}
      onTap={() => {
        onSwipe(swipeDirections.SWIPE_UP);
      }}
      style={{ flex: 1 }}
      {...props}
    />
  );
};

function GameScreen(props) {
  const scheme = useColorScheme();
  const { character, recordMoveOnChain, gameSessionId, moveToasts, removeMoveToast } = React.useContext(GameContext);
  const [isPlaying, setIsPlaying] = React.useState(false);

  // OPTIMISTIC MOVES: Don't wait for confirmation, let gRPC stream verify
  // This enables 3+ moves per second to showcase Sui's speed
  const recordMoveOptimistic = React.useCallback((direction: number, positionX: number, positionZ: number) => {
    if (!recordMoveOnChain) return Promise.resolve();

    // Fire and forget - return promise but don't await in game loop
    return recordMoveOnChain(direction, positionX, positionZ).catch((err) => {
      console.error('Move failed:', err);
    });
  }, [recordMoveOnChain]);

  // Track playing state for verification indicator
  const handleGameStateChange = React.useCallback((playing: boolean) => {
    setIsPlaying(playing);
  }, []);

  return (
    <>
      <Game
        {...props}
        character={character}
        isDarkMode={scheme === "dark"}
        recordMoveOnChain={recordMoveOnChain ? recordMoveOptimistic : null}
        onPlayingChange={handleGameStateChange}
      />
      {/* On-chain verification indicator - shows proof from gRPC stream */}
      <VerificationIndicator sessionId={gameSessionId} isPlaying={isPlaying} />
      {/* On-chain move confirmation toasts */}
      <MoveToastContainer toasts={moveToasts} onRemove={removeMoveToast} />
    </>
  );
}

export default GameScreen;
