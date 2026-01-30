/**
 * LiveEventsFeed - Real-time display of on-chain game events
 * Connects via WebSocket to gRPC event server for ~250ms latency
 */

import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import {
  useEventStream,
  StreamedEvent,
  MoveRecordedEvent,
  GameStartedEvent,
  GameEndedEvent,
} from '../hooks/useEventStream';

interface LiveEventsFeedProps {
  wsUrl?: string;
  enabled?: boolean;
  maxEvents?: number;
  compact?: boolean;
  sessionFilter?: string;
  playerFilter?: string;
  showLatency?: boolean;
}

const DIRECTION_EMOJI: Record<string, string> = {
  UP: '⬆️',
  DOWN: '⬇️',
  LEFT: '⬅️',
  RIGHT: '➡️',
};

function MoveEventRow({ event, compact, showLatency }: {
  event: StreamedEvent;
  compact?: boolean;
  showLatency?: boolean;
}) {
  const move = event.data as MoveRecordedEvent;
  const dirEmoji = DIRECTION_EMOJI[move.directionName] || '🎮';

  if (compact) {
    return (
      <View style={styles.compactRow}>
        <Text style={styles.compactText}>
          {dirEmoji} #{move.moveNumber}
          {showLatency && <Text style={styles.latencyText}> {event.latencyMs}ms</Text>}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.eventRow}>
      <View style={styles.eventIcon}>
        <Text style={styles.eventEmoji}>{dirEmoji}</Text>
      </View>
      <View style={styles.eventContent}>
        <Text style={styles.eventTitle}>Move #{move.moveNumber}</Text>
        <Text style={styles.eventDetail}>
          {move.directionName} → ({move.positionX}, {move.positionZ})
        </Text>
        <View style={styles.eventMeta}>
          <Text style={styles.txHash}>{event.txDigest.slice(0, 8)}...</Text>
          {showLatency && (
            <Text style={[styles.latencyBadge, event.latencyMs < 300 && styles.fastLatency]}>
              {event.latencyMs}ms
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

function GameStartEventRow({ event, showLatency }: { event: StreamedEvent; showLatency?: boolean }) {
  const data = event.data as GameStartedEvent;
  return (
    <View style={[styles.eventRow, styles.gameStartRow]}>
      <View style={styles.eventIcon}>
        <Text style={styles.eventEmoji}>🎮</Text>
      </View>
      <View style={styles.eventContent}>
        <Text style={styles.eventTitle}>Game Started</Text>
        <Text style={styles.eventDetail}>
          Player: {data.player.slice(0, 8)}...
        </Text>
        <View style={styles.eventMeta}>
          <Text style={styles.txHash}>{event.txDigest.slice(0, 8)}...</Text>
          {showLatency && (
            <Text style={styles.latencyBadge}>{event.latencyMs}ms</Text>
          )}
        </View>
      </View>
    </View>
  );
}

function GameEndEventRow({ event, showLatency }: { event: StreamedEvent; showLatency?: boolean }) {
  const data = event.data as GameEndedEvent;
  return (
    <View style={[styles.eventRow, styles.gameEndRow]}>
      <View style={styles.eventIcon}>
        <Text style={styles.eventEmoji}>
          {data.isNewGlobalRecord ? '🏆' : data.isNewPersonalBest ? '⭐' : '🏁'}
        </Text>
      </View>
      <View style={styles.eventContent}>
        <Text style={styles.eventTitle}>
          Game Over - Score: {data.score}
        </Text>
        <Text style={styles.eventDetail}>
          {data.totalMoves} moves in {(data.durationMs / 1000).toFixed(1)}s
        </Text>
        {data.isNewGlobalRecord && (
          <Text style={styles.recordText}>NEW GLOBAL RECORD!</Text>
        )}
        {data.isNewPersonalBest && !data.isNewGlobalRecord && (
          <Text style={styles.personalBestText}>Personal Best!</Text>
        )}
        {showLatency && (
          <Text style={styles.latencyBadge}>{event.latencyMs}ms</Text>
        )}
      </View>
    </View>
  );
}

export function LiveEventsFeed({
  wsUrl,
  enabled = true,
  maxEvents = 10,
  compact = false,
  sessionFilter,
  playerFilter,
  showLatency = true,
}: LiveEventsFeedProps) {
  const {
    status,
    events,
    averageLatency,
    connect,
  } = useEventStream({
    wsUrl,
    autoConnect: enabled,
    sessionFilter,
    playerFilter,
  });

  // Get events up to maxEvents
  const displayEvents = events.slice(0, maxEvents);

  if (!enabled) {
    return null;
  }

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.statusDot, status.connected ? styles.connected : styles.disconnected]} />
          <Text style={styles.headerTitle}>
            {status.connected ? 'LIVE' : status.connecting ? 'CONNECTING...' : 'OFFLINE'}
          </Text>
        </View>
        {showLatency && status.connected && (
          <Text style={[styles.latencyDisplay, averageLatency < 300 && styles.fastLatencyText]}>
            ~{averageLatency || '---'}ms
          </Text>
        )}
      </View>

      {/* Error display */}
      {status.error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{status.error}</Text>
        </View>
      )}

      {/* Reconnect hint */}
      {!status.connected && !status.connecting && (
        <Text
          style={styles.reconnectText}
          onPress={connect}
        >
          Tap to reconnect
        </Text>
      )}

      {/* Events list */}
      {compact ? (
        <View style={styles.compactContainer}>
          {displayEvents
            .filter(e => e.type === 'MoveRecorded')
            .slice(0, 5)
            .map((event, index) => (
              <MoveEventRow
                key={`${event.txDigest}-${index}`}
                event={event}
                compact
                showLatency={showLatency}
              />
            ))}
        </View>
      ) : (
        <ScrollView style={styles.eventsList} showsVerticalScrollIndicator={false}>
          {displayEvents.length === 0 ? (
            <Text style={styles.emptyText}>
              {status.connected ? 'Waiting for events...' : 'Connect to see events'}
            </Text>
          ) : (
            displayEvents.map((event, index) => {
              switch (event.type) {
                case 'MoveRecorded':
                  return (
                    <MoveEventRow
                      key={`move-${event.txDigest}-${index}`}
                      event={event}
                      showLatency={showLatency}
                    />
                  );
                case 'GameStarted':
                  return (
                    <GameStartEventRow
                      key={`start-${event.txDigest}-${index}`}
                      event={event}
                      showLatency={showLatency}
                    />
                  );
                case 'GameEnded':
                  return (
                    <GameEndEventRow
                      key={`end-${event.txDigest}-${index}`}
                      event={event}
                      showLatency={showLatency}
                    />
                  );
                default:
                  return null;
              }
            })
          )}
        </ScrollView>
      )}

      {/* Footer with stats */}
      {status.serverStats && !compact && (
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            {status.serverStats.movesRecorded} moves | {status.serverStats.checkpointsProcessed} checkpoints
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 12,
    padding: 12,
    minWidth: 280,
    maxHeight: 400,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  containerCompact: {
    minWidth: 120,
    maxHeight: 200,
    padding: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.2)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  connected: {
    backgroundColor: '#4caf50',
    shadowColor: '#4caf50',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  disconnected: {
    backgroundColor: '#f44336',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    fontFamily: 'retro',
    letterSpacing: 1,
  },
  latencyDisplay: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 10,
    fontFamily: 'monospace',
  },
  fastLatencyText: {
    color: '#4caf50',
  },
  errorContainer: {
    backgroundColor: 'rgba(244, 67, 54, 0.3)',
    padding: 8,
    borderRadius: 4,
    marginBottom: 8,
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 10,
    fontFamily: 'retro',
  },
  reconnectText: {
    color: '#4fc3f7',
    fontSize: 10,
    fontFamily: 'retro',
    textAlign: 'center',
    paddingVertical: 8,
    textDecorationLine: 'underline',
  },
  eventsList: {
    flex: 1,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  gameStartRow: {
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
    borderRadius: 4,
    marginVertical: 2,
    paddingHorizontal: 4,
  },
  gameEndRow: {
    backgroundColor: 'rgba(244, 67, 54, 0.15)',
    borderRadius: 4,
    marginVertical: 2,
    paddingHorizontal: 4,
  },
  eventIcon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventEmoji: {
    fontSize: 16,
  },
  eventContent: {
    flex: 1,
    marginLeft: 8,
  },
  eventTitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
    fontFamily: 'retro',
  },
  eventDetail: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 9,
    fontFamily: 'retro',
    marginTop: 2,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    gap: 8,
  },
  txHash: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 8,
    fontFamily: 'monospace',
  },
  latencyBadge: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 8,
    fontFamily: 'monospace',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  fastLatency: {
    backgroundColor: 'rgba(76, 175, 80, 0.3)',
    color: '#4caf50',
  },
  latencyText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 8,
  },
  recordText: {
    color: '#ffd700',
    fontSize: 9,
    fontWeight: 'bold',
    fontFamily: 'retro',
    marginTop: 2,
  },
  personalBestText: {
    color: '#4fc3f7',
    fontSize: 9,
    fontWeight: 'bold',
    fontFamily: 'retro',
    marginTop: 2,
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 11,
    fontFamily: 'retro',
    textAlign: 'center',
    paddingVertical: 20,
  },
  compactContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  compactRow: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  compactText: {
    color: '#fff',
    fontSize: 10,
    fontFamily: 'retro',
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    paddingTop: 6,
    marginTop: 6,
  },
  footerText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 8,
    fontFamily: 'retro',
    textAlign: 'center',
  },
});

export default LiveEventsFeed;
