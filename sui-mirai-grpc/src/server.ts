/**
 * Sui gRPC to WebSocket Bridge
 * Streams on-chain events to connected clients in real-time (~250ms latency)
 */

import { WebSocketServer, WebSocket } from 'ws';
import { SuiGrpcClient, SUI_TESTNET_GRPC } from './client';

// Configuration
const WS_PORT = parseInt(process.env.WS_PORT || '8080');
const CROSSY_PACKAGE_ID = process.env.CROSSY_PACKAGE_ID || '0x67aa95b6ed25c50bf667ebbd638809883df56b79b35998bcda43247e12b93941';
const GRPC_ENDPOINT = process.env.GRPC_ENDPOINT || SUI_TESTNET_GRPC;

// Event types
interface GameEvent {
  type: 'MoveRecorded' | 'GameStarted' | 'GameEnded' | 'checkpoint';
  data: any;
  checkpoint: string;
  txDigest: string;
  timestamp: number;
  latencyMs?: number;
}

interface ServerStats {
  connectedClients: number;
  checkpointsProcessed: number;
  eventsStreamed: number;
  movesRecorded: number;
  gamesStarted: number;
  gamesEnded: number;
  startTime: number;
  lastEventTime: number;
}

/**
 * Parse google.protobuf.Value to plain JS value
 * protobuf Value wraps each value with type info like {stringValue: "x"} or {numberValue: 1}
 */
function parseProtobufValue(value: any): any {
  if (value === null || value === undefined) return value;

  // Check for typed value wrappers
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.numberValue !== undefined) return value.numberValue;
  if (value.boolValue !== undefined) return value.boolValue;
  if (value.nullValue !== undefined) return null;

  // Handle struct (object)
  if (value.structValue) {
    return parseProtobufStruct(value.structValue);
  }

  // Handle list (array)
  if (value.listValue && value.listValue.values) {
    return value.listValue.values.map(parseProtobufValue);
  }

  // If it has fields directly, treat as struct
  if (value.fields) {
    return parseProtobufStruct(value);
  }

  // Already a plain value
  return value;
}

/**
 * Parse google.protobuf.Struct to plain JS object
 */
function parseProtobufStruct(struct: any): any {
  if (!struct || !struct.fields) return struct;

  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(struct.fields)) {
    result[key] = parseProtobufValue(val);
  }
  return result;
}

class EventStreamServer {
  private wss: WebSocketServer;
  private grpcClient: SuiGrpcClient;
  private grpcStream: any;
  private stats: ServerStats;
  private clients: Set<WebSocket> = new Set();

  constructor() {
    this.stats = {
      connectedClients: 0,
      checkpointsProcessed: 0,
      eventsStreamed: 0,
      movesRecorded: 0,
      gamesStarted: 0,
      gamesEnded: 0,
      startTime: Date.now(),
      lastEventTime: 0,
    };

    // Initialize WebSocket server
    this.wss = new WebSocketServer({ port: WS_PORT });
    this.setupWebSocketServer();

    // Initialize gRPC client
    this.grpcClient = new SuiGrpcClient(GRPC_ENDPOINT);
  }

  private setupWebSocketServer(): void {
    this.wss.on('connection', (ws: WebSocket) => {
      this.clients.add(ws);
      this.stats.connectedClients = this.clients.size;

      console.log(`✅ Client connected (${this.clients.size} total)`);

      // Send welcome message with current stats
      ws.send(JSON.stringify({
        type: 'connected',
        data: {
          packageId: CROSSY_PACKAGE_ID,
          endpoint: GRPC_ENDPOINT,
          stats: this.stats,
        },
      }));

      ws.on('close', () => {
        this.clients.delete(ws);
        this.stats.connectedClients = this.clients.size;
        console.log(`👋 Client disconnected (${this.clients.size} remaining)`);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.clients.delete(ws);
      });

      // Handle client messages (for filtering, etc.)
      ws.on('message', (message: string) => {
        try {
          const msg = JSON.parse(message.toString());
          if (msg.type === 'ping') {
            ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
          } else if (msg.type === 'getStats') {
            ws.send(JSON.stringify({ type: 'stats', data: this.stats }));
          }
        } catch (err) {
          // Ignore invalid messages
        }
      });
    });

    console.log(`🌐 WebSocket server listening on ws://localhost:${WS_PORT}`);
  }

  private broadcast(event: GameEvent): void {
    const message = JSON.stringify(event);
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
    this.stats.eventsStreamed++;
    this.stats.lastEventTime = Date.now();
  }

  public start(): void {
    console.log('\n🚀 Starting Sui Event Stream Server');
    console.log('═'.repeat(60));
    console.log(`📦 Package ID: ${CROSSY_PACKAGE_ID}`);
    console.log(`🔌 gRPC Endpoint: ${GRPC_ENDPOINT}`);
    console.log(`🌐 WebSocket Port: ${WS_PORT}`);
    console.log('═'.repeat(60) + '\n');

    // Subscribe to checkpoints with transaction and event data
    // NOTE: Paths are relative to Checkpoint object, NOT the response
    console.log('🔄 Subscribing to checkpoints with full transaction data...');
    this.grpcStream = this.grpcClient.subscribeCheckpoints({
      paths: [
        'sequence_number',
        'digest',
        'summary.timestamp',
        'transactions',
        'transactions.digest',
        'transactions.timestamp',
        'transactions.events',
        'transactions.events.events',
        'transactions.events.events.event_type',
        'transactions.events.events.json',
        'transactions.effects.status',
      ],
    });

    this.grpcStream.on('data', (data: any) => this.handleCheckpoint(data));
    this.grpcStream.on('error', (error: any) => this.handleError(error));
    this.grpcStream.on('end', () => this.handleStreamEnd());
    this.grpcStream.on('status', (status: any) => {
      console.log('📊 gRPC stream status:', status);
    });
    this.grpcStream.on('metadata', (metadata: any) => {
      console.log('📋 gRPC stream metadata received');
    });

    console.log('📡 Connected to Sui gRPC stream');
    console.log('⏳ Waiting for checkpoint data...\n');
  }

  private handleCheckpoint(data: any): void {
    const receiveTime = Date.now();

    const checkpoint = data.checkpoint;
    if (!checkpoint) return;

    this.stats.checkpointsProcessed++;
    const checkpointSeq = checkpoint.sequence_number || 'N/A';

    // Get checkpoint timestamp for latency calculation
    // Timestamp is google.protobuf.Timestamp with seconds and nanos fields
    let checkpointTime = receiveTime;
    if (checkpoint.summary?.timestamp) {
      const ts = checkpoint.summary.timestamp;
      if (ts.seconds) {
        checkpointTime = parseInt(ts.seconds) * 1000;
        if (ts.nanos) {
          checkpointTime += Math.floor(parseInt(ts.nanos) / 1_000_000);
        }
      }
    }
    const latencyMs = receiveTime - checkpointTime;

    // Process transactions
    if (!checkpoint.transactions || checkpoint.transactions.length === 0) return;

    // Log when we have transactions to process
    console.log(`📦 Checkpoint ${checkpointSeq}: ${checkpoint.transactions.length} transactions`);

    // Count transactions with events for this checkpoint
    const txWithEvents = checkpoint.transactions.filter((tx: any) => tx.events?.events?.length > 0).length;
    if (txWithEvents > 0) {
      console.log(`   ${txWithEvents} transaction(s) with events`);
    }

    checkpoint.transactions.forEach((tx: any) => {
      const txDigest = tx.digest || 'unknown';

      // Check if transaction has events
      if (!tx.events) return;

      // Events can be an array or a single object with nested events
      let events: any[] = [];
      if (Array.isArray(tx.events)) {
        events = tx.events;
      } else if (tx.events.events && Array.isArray(tx.events.events)) {
        events = tx.events.events;
      } else {
        events = [tx.events];
      }

      events.forEach((event: any) => {
        // Check if this event is from our contract (check event_type or stringify)
        const eventStr = JSON.stringify(event);
        if (!eventStr.includes(CROSSY_PACKAGE_ID)) return;

        const eventType = event.event_type || event.type || '';

        // Parse event data from google.protobuf.Value format
        // The json field contains the event data wrapped in protobuf Value types
        let eventData: any = {};
        if (event.json) {
          eventData = parseProtobufValue(event.json);
        } else if (event.parsed_json) {
          eventData = event.parsed_json;
        } else {
          eventData = event;
        }

        console.log(`🎯 Found contract event: ${eventType}`);
        console.log(`   Parsed eventData: ${JSON.stringify(eventData, null, 2).slice(0, 500)}`);

        if (eventType.includes('MoveRecorded')) {
          this.onMoveRecorded(eventData, checkpointSeq, txDigest, latencyMs);
        } else if (eventType.includes('GameStarted')) {
          this.onGameStarted(eventData, checkpointSeq, txDigest, latencyMs);
        } else if (eventType.includes('GameEnded')) {
          this.onGameEnded(eventData, checkpointSeq, txDigest, latencyMs);
        }
      });
    });
  }

  private onMoveRecorded(data: any, checkpoint: string, txDigest: string, latencyMs: number): void {
    this.stats.movesRecorded++;

    const directionNames: Record<number, string> = {
      0: 'UP', 1: 'DOWN', 2: 'LEFT', 3: 'RIGHT'
    };
    const direction = Number(data.direction || 0);

    const event: GameEvent = {
      type: 'MoveRecorded',
      data: {
        sessionId: data.session_id,
        player: data.player,
        moveNumber: Number(data.move_number),
        direction,
        directionName: directionNames[direction] || 'UNKNOWN',
        positionX: Number(data.position_x),
        positionZ: Number(data.position_z),
        onChainTimestamp: Number(data.timestamp),
      },
      checkpoint,
      txDigest,
      timestamp: Date.now(),
      latencyMs,
    };

    console.log(`⚡ Move #${event.data.moveNumber}: ${event.data.directionName} [${latencyMs}ms]`);
    this.broadcast(event);
  }

  private onGameStarted(data: any, checkpoint: string, txDigest: string, latencyMs: number): void {
    this.stats.gamesStarted++;

    const event: GameEvent = {
      type: 'GameStarted',
      data: {
        sessionId: data.session_id,
        player: data.player,
        delegator: data.delegator,
        startTime: Number(data.start_time),
      },
      checkpoint,
      txDigest,
      timestamp: Date.now(),
      latencyMs,
    };

    console.log(`🎮 Game Started - Session: ${data.session_id?.slice(0, 8)}... [${latencyMs}ms]`);
    this.broadcast(event);
  }

  private onGameEnded(data: any, checkpoint: string, txDigest: string, latencyMs: number): void {
    this.stats.gamesEnded++;

    const event: GameEvent = {
      type: 'GameEnded',
      data: {
        sessionId: data.session_id,
        player: data.player,
        score: Number(data.score),
        totalMoves: Number(data.total_moves),
        durationMs: Number(data.duration_ms),
        isNewPersonalBest: data.is_new_personal_best === true,
        isNewGlobalRecord: data.is_new_global_record === true,
      },
      checkpoint,
      txDigest,
      timestamp: Date.now(),
      latencyMs,
    };

    const recordEmoji = data.is_new_global_record ? '🏆' : data.is_new_personal_best ? '⭐' : '🏁';
    console.log(`${recordEmoji} Game Ended - Score: ${data.score}, Moves: ${data.total_moves} [${latencyMs}ms]`);
    this.broadcast(event);
  }

  private handleError(error: any): void {
    console.error('\n❌ gRPC Stream Error:', error.message);
    console.error('Code:', error.code);

    // Notify clients
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          type: 'error',
          data: { message: error.message, code: error.code },
        }));
      }
    });

    // Attempt reconnect after 3 seconds
    setTimeout(() => {
      console.log('\n🔄 Attempting to reconnect...');
      this.start();
    }, 3000);
  }

  private handleStreamEnd(): void {
    console.log('\n✅ gRPC stream ended gracefully');
    this.printStats();
  }

  public stop(): void {
    console.log('\n⏹️ Stopping server...');
    if (this.grpcStream) {
      this.grpcStream.cancel();
    }
    this.grpcClient.close();
    this.wss.close();
    this.printStats();
  }

  private printStats(): void {
    const uptime = ((Date.now() - this.stats.startTime) / 1000).toFixed(1);
    console.log('\n' + '═'.repeat(60));
    console.log('📊 SERVER STATISTICS');
    console.log('═'.repeat(60));
    console.log(`Uptime:              ${uptime}s`);
    console.log(`Checkpoints:         ${this.stats.checkpointsProcessed}`);
    console.log(`Events Streamed:     ${this.stats.eventsStreamed}`);
    console.log(`Games Started:       ${this.stats.gamesStarted}`);
    console.log(`Moves Recorded:      ${this.stats.movesRecorded}`);
    console.log(`Games Ended:         ${this.stats.gamesEnded}`);
    console.log(`Connected Clients:   ${this.stats.connectedClients}`);
    console.log('═'.repeat(60));
  }

  public getStats(): ServerStats {
    return { ...this.stats };
  }
}

// Main execution
const server = new EventStreamServer();

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n⚠️ Received SIGINT');
  server.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n\n⚠️ Received SIGTERM');
  server.stop();
  process.exit(0);
});

// Start the server
server.start();

export { EventStreamServer };
