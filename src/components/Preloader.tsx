/**
 * Preloader - Yeti Crossing loading screen
 * Shows for 6 seconds with snowfall, video, and fade out with pinch effect
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const SNOWFLAKE_COUNT = 50;
const PRELOADER_DURATION = 6000; // 6 seconds

interface SnowflakeProps {
  delay: number;
  duration: number;
  startX: number;
  size: number;
  opacity: number;
}

function Snowflake({ delay, duration, startX, size, opacity }: SnowflakeProps) {
  const translateY = useRef(new Animated.Value(-20)).current;
  const translateX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animate = () => {
      translateY.setValue(-20);
      translateX.setValue(0);

      Animated.parallel([
        Animated.timing(translateY, {
          toValue: SCREEN_HEIGHT + 20,
          duration: duration,
          delay: delay,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(translateX, {
            toValue: 15,
            duration: duration / 4,
            delay: delay,
            useNativeDriver: true,
          }),
          Animated.timing(translateX, {
            toValue: -15,
            duration: duration / 2,
            useNativeDriver: true,
          }),
          Animated.timing(translateX, {
            toValue: 0,
            duration: duration / 4,
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => animate());
    };

    animate();
  }, []);

  return (
    <Animated.View
      style={[
        styles.snowflake,
        {
          left: startX,
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity: opacity,
          transform: [{ translateY }, { translateX }],
        },
      ]}
    />
  );
}

interface PreloaderProps {
  onComplete: () => void;
}

export default function Preloader({ onComplete }: PreloaderProps) {
  const [isVisible, setIsVisible] = useState(true);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textScale = useRef(new Animated.Value(0.8)).current;

  // Generate snowflakes
  const snowflakes = useRef(
    Array.from({ length: SNOWFLAKE_COUNT }, (_, i) => ({
      id: i,
      delay: Math.random() * 3000,
      duration: 3000 + Math.random() * 4000,
      startX: Math.random() * SCREEN_WIDTH,
      size: 3 + Math.random() * 6,
      opacity: 0.4 + Math.random() * 0.6,
    }))
  ).current;

  useEffect(() => {
    // Animate text in
    Animated.parallel([
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 1000,
        delay: 500,
        useNativeDriver: true,
      }),
      Animated.spring(textScale, {
        toValue: 1,
        delay: 500,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }),
    ]).start();

    // After 5 seconds, start fade out with pinch
    const fadeOutTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration: 800,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setIsVisible(false);
        onComplete();
      });
    }, PRELOADER_DURATION - 800);

    return () => {
      clearTimeout(fadeOutTimer);
    };
  }, [onComplete]);

  if (!isVisible) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      {/* Background */}
      <View style={styles.background} />

      {/* Video */}
      <Video
        source={require('../../assets/videos/preloader.mp4')}
        style={styles.video}
        resizeMode={ResizeMode.STRETCH}
        shouldPlay
        isLooping
        isMuted
        videoStyle={{ width: '100%', height: '100%' }}
      />

      {/* Dark overlay for better text visibility */}
      <View style={styles.overlay} />

      {/* Snowflakes */}
      {snowflakes.map((flake) => (
        <Snowflake key={flake.id} {...flake} />
      ))}

      {/* Quote text */}
      <View style={styles.quoteContainer}>
        <Text style={styles.quoteText}>time is an illusion</Text>
        <Text style={styles.quoteSubtext}>(i'm running late)</Text>
      </View>

      {/* Title */}
      <Animated.View
        style={[
          styles.titleContainer,
          {
            opacity: textOpacity,
            transform: [{ scale: textScale }],
          },
        ]}
      >
        <View style={styles.titleBackground}>
          <Text style={styles.titleText}>YETI</Text>
          <Text style={styles.titleText}>CROSSING</Text>
        </View>
        <Text style={styles.loadingText}>Loading...</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    zIndex: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      web: {
        position: 'fixed',
      },
    }),
  },
  background: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    backgroundColor: '#1a1a2e',
  },
  video: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.6,
    ...Platform.select({
      web: {
        width: '100vw',
        height: '100vh',
      },
      default: {
        width: '100%',
        height: '100%',
      },
    }),
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(26, 26, 46, 0.5)',
  },
  snowflake: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    top: 0,
  },
  quoteContainer: {
    position: 'absolute',
    top: '15%',
    alignItems: 'center',
  },
  quoteText: {
    fontFamily: 'retro',
    fontSize: 42,
    fontWeight: '900',
    fontStyle: 'italic',
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: '#000000',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0,
  },
  quoteSubtext: {
    fontFamily: 'retro',
    fontSize: 28,
    fontWeight: '900',
    fontStyle: 'italic',
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: '#000000',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0,
    marginTop: 4,
  },
  titleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBackground: {
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    paddingHorizontal: 32,
    paddingVertical: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  titleText: {
    fontFamily: 'retro',
    fontSize: 56,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 4,
    textShadowColor: '#3b82f6',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  loadingText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 24,
    letterSpacing: 2,
  },
});
