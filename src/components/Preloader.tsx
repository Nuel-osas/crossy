/**
 * Preloader - Yeti Crossing loading screen
 * Shows for 6 seconds with snowfall, video, and fade out with pinch effect
 * Mobile optimized
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Animated,
  Dimensions,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';

const PRELOADER_DURATION = 6000; // 6 seconds

interface SnowflakeProps {
  delay: number;
  duration: number;
  startX: number;
  size: number;
  opacity: number;
  screenHeight: number;
}

function Snowflake({ delay, duration, startX, size, opacity, screenHeight }: SnowflakeProps) {
  const translateY = useRef(new Animated.Value(-20)).current;
  const translateX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animate = () => {
      translateY.setValue(-20);
      translateX.setValue(0);

      Animated.parallel([
        Animated.timing(translateY, {
          toValue: screenHeight + 20,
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
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isMobile = screenWidth < 768;
  const isSmallMobile = screenWidth < 400;

  const [isVisible, setIsVisible] = useState(true);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textScale = useRef(new Animated.Value(0.8)).current;

  // Reduce snowflakes on mobile for performance
  const snowflakeCount = isMobile ? 25 : 50;

  // Generate snowflakes
  const snowflakes = useRef(
    Array.from({ length: snowflakeCount }, (_, i) => ({
      id: i,
      delay: Math.random() * 3000,
      duration: 3000 + Math.random() * 4000,
      startX: Math.random() * screenWidth,
      size: isMobile ? 2 + Math.random() * 4 : 3 + Math.random() * 6,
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

  // Responsive font sizes
  const quoteFontSize = isSmallMobile ? 24 : isMobile ? 32 : 42;
  const quoteSubFontSize = isSmallMobile ? 16 : isMobile ? 20 : 28;
  const titleFontSize = isSmallMobile ? 32 : isMobile ? 42 : 56;
  const loadingFontSize = isSmallMobile ? 10 : isMobile ? 12 : 14;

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
        resizeMode={ResizeMode.COVER}
        shouldPlay
        isLooping
        isMuted
        videoStyle={{ width: '100%', height: '100%' }}
      />

      {/* Dark overlay for better text visibility */}
      <View style={styles.overlay} />

      {/* Snowflakes */}
      {snowflakes.map((flake) => (
        <Snowflake key={flake.id} {...flake} screenHeight={screenHeight} />
      ))}

      {/* Quote text */}
      <View style={[styles.quoteContainer, { top: isMobile ? '10%' : '15%' }]}>
        <Text style={[styles.quoteText, { fontSize: quoteFontSize }]}>
          time is an illusion
        </Text>
        <Text style={[styles.quoteSubtext, { fontSize: quoteSubFontSize }]}>
          "i am running late"
        </Text>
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
        <View style={[
          styles.titleBackground,
          {
            paddingHorizontal: isMobile ? 20 : 32,
            paddingVertical: isMobile ? 12 : 20,
          }
        ]}>
          <Text style={[styles.titleText, { fontSize: titleFontSize }]}>YETI</Text>
          <Text style={[styles.titleText, { fontSize: titleFontSize }]}>CROSSING</Text>
        </View>
        <Text style={[styles.loadingText, { fontSize: loadingFontSize }]}>Loading...</Text>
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
        position: 'fixed' as any,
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
    width: '100%',
    height: '100%',
    opacity: 0.6,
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
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  quoteText: {
    fontFamily: 'retro',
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
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  titleText: {
    fontFamily: 'retro',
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
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 24,
    letterSpacing: 2,
  },
});
