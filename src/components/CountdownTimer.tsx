/**
 * CountdownTimer - Glassmorphic 2-minute game timer
 * Shows MM:SS format with color changes at 30s and 10s
 */

import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Animated, Platform } from 'react-native';

interface CountdownTimerProps {
  timeRemaining: number; // seconds
  isPlaying: boolean;
}

export function CountdownTimer({ timeRemaining, isPlaying }: CountdownTimerProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  // Fade in when playing
  useEffect(() => {
    Animated.timing(opacityAnim, {
      toValue: isPlaying ? 1 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [isPlaying]);

  // Pulse animation when critical (under 10 seconds)
  useEffect(() => {
    if (timeRemaining <= 10 && timeRemaining > 0 && isPlaying) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [timeRemaining <= 10, isPlaying]);

  if (!isPlaying && timeRemaining === 120) {
    return null;
  }

  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  const formattedTime = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  // Color based on time remaining
  const getTimeColor = () => {
    if (timeRemaining <= 10) return '#ef4444'; // Red - critical
    if (timeRemaining <= 30) return '#eab308'; // Yellow - warning
    return '#FFFFFF'; // White - normal
  };

  const isCritical = timeRemaining <= 10;
  const isWarning = timeRemaining <= 30 && timeRemaining > 10;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: opacityAnim,
          transform: [{ scale: pulseAnim }],
        },
      ]}
    >
      <View style={styles.timerInner}>
        {/* Glassmorphic background */}
        <View style={[
          styles.glassBackground,
          isCritical && styles.glassBackgroundCritical,
          isWarning && styles.glassBackgroundWarning,
        ]} />

        <View style={styles.content}>
          <Text style={[styles.timeText, { color: getTimeColor() }]}>
            {formattedTime}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 100,
    alignSelf: 'center',
    zIndex: 1000,
  },
  timerInner: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      },
    }),
  },
  glassBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(30, 30, 30, 0.75)',
  },
  glassBackgroundWarning: {
    backgroundColor: 'rgba(60, 40, 10, 0.85)',
  },
  glassBackgroundCritical: {
    backgroundColor: 'rgba(80, 20, 20, 0.85)',
  },
  content: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontSize: 24,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 2,
  },
});

export default CountdownTimer;
