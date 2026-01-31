/**
 * Subscribe to Crossy Road Contract Events
 * Advanced event monitoring with real-time notifications
 */

import { SuiGrpcClient } from '../src/client';

// Configuration - Use the newly deployed contract
const CROSSY_CONTRACT_PACKAGE_ID = process.env.CROSSY_PACKAGE_ID || '0x7aca8aee9a84e13dfba4866c722079e16d48f0162f97866cebcce4662b76250a';
const NETWORK = process.env.NETWORK || 'testnet'; // mainnet or testnet

interface GameEvent {
  type: 'GameStarted' | 'MoveRecorded' | 'GameEnded';
  sessionId: string;
  player: string;
  timestamp: Date;
  data: any;
}

class CrossyContractMonitor {
  private client: SuiGrpcClient;
  private stream: any;
  private events: GameEvent[] = [];

  constructor() {
    this.client = new SuiGrpcClient();
  }

  /**
   * Start monitoring contract events
   */
  start(): void {
    console.log('🎮 Crossy Road Contract Event Monitor');
    console.log('=' . repeat(60));
    console.log(`📦 Package ID: ${CROSSY_CONTRACT_PACKAGE_ID}`);
    console.log(`🌐 Network: ${NETWORK}`);
    console.log(`⏰ Started at: ${new Date().toISOString()}`);
    console.log('=' . repeat(60) + '\n');

    // Subscribe to checkpoints with full transaction and event data
    this.stream = this.client.subscribeCheckpoints({
      paths: [
        'sequence_number',
        'digest',
        'summary.timestamp',
        'summary.epoch',
        'transactions',
        'transactions.digest',
        'transactions.timestamp',
        'transactions.events',
        'transactions.effects.status',
        'transactions.effects.gas_used'
      ]
    });

    this.stream.on('data', (data: any) => this.handleCheckpoint(data));
    this.stream.on('error', (error: any) => this.handleError(error));
    this.stream.on('end', () => this.handleEnd());
  }

  /**
   * Process each checkpoint
   */
  private handleCheckpoint(data: any): void {
    const checkpoint = data.checkpoint;
    if (!checkpoint || !checkpoint.transactions) return;

    // Filter transactions involving our contract
    checkpoint.transactions.forEach((tx: any) => {
      if (!tx.events) return;

      // Ensure events is an array
      const events = Array.isArray(tx.events) ? tx.events : [tx.events];

      events.forEach((event: any) => {
        // Check if event is from our contract
        if (this.isContractEvent(event)) {
          this.processEvent(event, tx, checkpoint);
        }
      });
    });
  }

  /**
   * Check if event belongs to our contract
   */
  private isContractEvent(event: any): boolean {
    const eventStr = JSON.stringify(event);
    return eventStr.includes(CROSSY_CONTRACT_PACKAGE_ID);
  }

  /**
   * Process and categorize contract events
   */
  private processEvent(event: any, tx: any, checkpoint: any): void {
    // Get event type from event_type field (not type)
    const eventType = event.event_type || event.type || '';
    const txDigest = tx.digest || 'unknown';
    const checkpointSeq = checkpoint.sequence_number || 'unknown';

    // Parse timestamp
    let timestamp = new Date();
    if (tx.timestamp?.seconds) {
      timestamp = new Date(parseInt(tx.timestamp.seconds) * 1000);
    }

    // Categorize event
    if (eventType.includes('GameStarted')) {
      this.onGameStarted(event, txDigest, checkpointSeq, timestamp);
    } else if (eventType.includes('MoveRecorded')) {
      this.onMoveRecorded(event, txDigest, checkpointSeq, timestamp);
    } else if (eventType.includes('GameEnded')) {
      this.onGameEnded(event, txDigest, checkpointSeq, timestamp);
    } else {
      this.onUnknownEvent(event, txDigest, checkpointSeq, timestamp);
    }
  }

  /**
   * Handle GameStarted event
   */
  private onGameStarted(event: any, txDigest: string, checkpoint: string, timestamp: Date): void {
    console.log('\n🎮 NEW GAME STARTED');
    console.log(`   Checkpoint: ${checkpoint}`);
    console.log(`   Transaction: ${txDigest}`);
    console.log(`   Time: ${timestamp.toISOString()}`);

    const parsedEvent = event.parsed_json || event;
    console.log(`   Session ID: ${parsedEvent.session_id || 'N/A'}`);
    console.log(`   Player: ${parsedEvent.player || 'N/A'}`);
    console.log(`   Delegator: ${parsedEvent.delegator || 'N/A'}`);

    this.events.push({
      type: 'GameStarted',
      sessionId: parsedEvent.session_id,
      player: parsedEvent.player,
      timestamp,
      data: parsedEvent
    });
  }

  /**
   * Handle MoveRecorded event
   */
  private onMoveRecorded(event: any, txDigest: string, checkpoint: string, timestamp: Date): void {
    const parsedEvent = event.parsed_json || event.json || event;

    // Direction mapping
    const directionNames: Record<number, string> = {
      0: '⬆️ UP',
      1: '⬇️ DOWN',
      2: '⬅️ LEFT',
      3: '➡️ RIGHT'
    };
    const direction = Number(parsedEvent.direction || 0);
    const directionName = directionNames[direction] || `UNKNOWN(${direction})`;

    console.log('\n🕹️  MOVE RECORDED');
    console.log(`   Checkpoint: ${checkpoint}`);
    console.log(`   Transaction: ${txDigest}`);
    console.log(`   Session: ${parsedEvent.session_id || 'N/A'}`);
    console.log(`   Player: ${parsedEvent.player || 'N/A'}`);
    console.log(`   Move #: ${parsedEvent.move_number || 'N/A'}`);
    console.log(`   Direction: ${directionName}`);
    console.log(`   Position: (${parsedEvent.position_x || 0}, ${parsedEvent.position_z || 0})`);
    console.log(`   On-chain Time: ${parsedEvent.timestamp || 'N/A'}ms`);

    this.events.push({
      type: 'MoveRecorded',
      sessionId: parsedEvent.session_id,
      player: parsedEvent.player,
      timestamp,
      data: parsedEvent
    });
  }

  /**
   * Handle GameEnded event
   */
  private onGameEnded(event: any, txDigest: string, checkpoint: string, timestamp: Date): void {
    const parsedEvent = event.parsed_json || event.json || event;

    console.log('\n🏁 GAME ENDED');
    console.log(`   Checkpoint: ${checkpoint}`);
    console.log(`   Transaction: ${txDigest}`);
    console.log(`   Time: ${timestamp.toISOString()}`);
    console.log(`   Session: ${parsedEvent.session_id || 'N/A'}`);
    console.log(`   Player: ${parsedEvent.player || 'N/A'}`);
    console.log(`   Score: ${parsedEvent.score || 'N/A'}`);
    console.log(`   Total Moves: ${parsedEvent.total_moves || 'N/A'}`);
    console.log(`   Duration: ${parsedEvent.duration_ms || 'N/A'}ms`);
    console.log(`   New Personal Best: ${parsedEvent.is_new_personal_best ? '⭐ Yes!' : 'No'}`);
    console.log(`   New Global Record: ${parsedEvent.is_new_global_record ? '🏆 YES!' : 'No'}`);

    this.events.push({
      type: 'GameEnded',
      sessionId: parsedEvent.session_id,
      player: parsedEvent.player,
      timestamp,
      data: parsedEvent
    });
  }

  /**
   * Handle unknown events
   */
  private onUnknownEvent(event: any, txDigest: string, checkpoint: string, timestamp: Date): void {
    console.log('\n❓ UNKNOWN CONTRACT EVENT');
    console.log(`   Checkpoint: ${checkpoint}`);
    console.log(`   Transaction: ${txDigest}`);
    console.log(`   Event Type: ${event.type || 'N/A'}`);
    console.log(`   Data: ${JSON.stringify(event, null, 2)}`);
  }

  /**
   * Handle stream errors
   */
  private handleError(error: any): void {
    console.error('\n❌ Stream Error:', error.message);
    console.error('Code:', error.code);

    // Attempt to reconnect after 5 seconds
    setTimeout(() => {
      console.log('\n🔄 Attempting to reconnect...');
      this.start();
    }, 5000);
  }

  /**
   * Handle stream end
   */
  private handleEnd(): void {
    console.log('\n✅ Stream ended gracefully');
    this.printSummary();
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    console.log('\n⏹️  Stopping monitor...');
    if (this.stream) {
      this.stream.cancel();
    }
    this.client.close();
    this.printSummary();
  }

  /**
   * Print event summary
   */
  private printSummary(): void {
    const gameStarts = this.events.filter(e => e.type === 'GameStarted').length;
    const moves = this.events.filter(e => e.type === 'MoveRecorded').length;
    const gameEnds = this.events.filter(e => e.type === 'GameEnded').length;

    console.log('\n' + '='.repeat(60));
    console.log('📊 EVENT SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total Events Captured: ${this.events.length}`);
    console.log(`  🎮 Games Started:    ${gameStarts}`);
    console.log(`  🕹️  Moves Recorded:   ${moves}`);
    console.log(`  🏁 Games Ended:      ${gameEnds}`);
    console.log('='.repeat(60));

    // Show active sessions (started but not ended)
    const activeSessions = new Set(
      this.events
        .filter(e => e.type === 'GameStarted')
        .map(e => e.sessionId)
    );
    const endedSessions = new Set(
      this.events
        .filter(e => e.type === 'GameEnded')
        .map(e => e.sessionId)
    );

    activeSessions.forEach(sessionId => {
      if (endedSessions.has(sessionId)) {
        activeSessions.delete(sessionId);
      }
    });

    if (activeSessions.size > 0) {
      console.log(`\n🎯 Active Game Sessions: ${activeSessions.size}`);
      Array.from(activeSessions).forEach(sessionId => {
        const sessionMoves = this.events.filter(
          e => e.type === 'MoveRecorded' && e.sessionId === sessionId
        ).length;
        console.log(`   ${sessionId}: ${sessionMoves} moves`);
      });
    }
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      totalEvents: this.events.length,
      gamesStarted: this.events.filter(e => e.type === 'GameStarted').length,
      movesRecorded: this.events.filter(e => e.type === 'MoveRecorded').length,
      gamesEnded: this.events.filter(e => e.type === 'GameEnded').length
    };
  }
}

// Main execution
async function main() {
  const monitor = new CrossyContractMonitor();

  // Start monitoring
  monitor.start();

  // Print stats every minute
  setInterval(() => {
    const stats = monitor.getStats();
    console.log(`\n📈 Stats: ${stats.gamesStarted} starts, ${stats.movesRecorded} moves, ${stats.gamesEnded} ends`);
  }, 60000);

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n\n⚠️  Received SIGINT, shutting down...');
    monitor.stop();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n\n⚠️  Received SIGTERM, shutting down...');
    monitor.stop();
    process.exit(0);
  });
}

// Run if executed directly
if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { CrossyContractMonitor };
