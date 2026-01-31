# Crossy Road Contract Monitoring via gRPC

This guide explains how to monitor your Crossy Road smart contract using Sui gRPC checkpoints.

## What is gRPC Checkpoint Subscription?

**gRPC** (Google Remote Procedure Call) is a high-performance RPC framework that uses HTTP/2 for streaming.

**Checkpoints** in Sui are finalized blocks that contain:
- All transactions executed in that block
- Events emitted by those transactions
- Gas usage and execution status
- Timestamps and epoch information

By **subscribing to checkpoints**, you get real-time updates whenever new blocks are created on the Sui blockchain.

## Why Use gRPC for Monitoring?

1. **Real-time**: Get instant notifications when players interact with your contract
2. **Free**: Mirai Cloud provides free gRPC access (no API keys needed)
3. **Efficient**: Only fetch the fields you need using field masks
4. **Reliable**: Streaming connection with automatic reconnection
5. **Complete**: Access to all on-chain data (transactions, events, effects)

## How It Works

```
Sui Blockchain → Checkpoints Created → gRPC Stream → Your Monitor → React to Events
      ↓
  Game Session     GameStarted          Subscribe to        Parse           Update
  Created          MoveRecorded         checkpoints         events          leaderboard
  Move Made        GameEnded            Filter by           Extract         Send
notifications
  Game Ended                            contract            data            Analytics
```

## Setup

### 1. Install Dependencies

```bash
cd /Users/emmanuelosadebe/Downloads/x-game/sui-mirai-grpc
npm install
```

### 2. Set Your Contract Package ID

```bash
# Set environment variable
export CROSSY_PACKAGE_ID="0xYOUR_PACKAGE_ID_HERE"

# Or create a .env file
echo "CROSSY_PACKAGE_ID=0xYOUR_PACKAGE_ID_HERE" > .env
echo "NETWORK=testnet" >> .env  # or mainnet
```

## Usage

### Basic Contract Monitoring

Monitor all transactions related to your contract:

```bash
npm run monitor:contract
```

**Output:**
```
🎮 Monitoring Crossy Road Contract Checkpoints

📦 Package ID: 0x123...

🎯 Checkpoint 222818464 contains 1 contract transaction(s)
   Digest: ABC123...
   Time: 2025-12-14T01:14:24.000Z

   📝 Transaction 1:
      Digest: DEF456...
      Status: success
      🎮 Event: Game Session Created
      ⛽ Gas Used: {"computation_cost":"1000","storage_cost":"500"...}
```

### Advanced Event Subscription

Subscribe to specific contract events with detailed parsing:

```bash
npm run subscribe:events
```

**Output:**
```
🎮 Crossy Road Contract Event Monitor
============================================================
📦 Package ID: 0x123...
🌐 Network: testnet
⏰ Started at: 2025-12-14T01:30:00.000Z
============================================================

🎮 NEW GAME STARTED
   Checkpoint: 222818500
   Transaction: GHI789...
   Time: 2025-12-14T01:30:15.000Z
   Session ID: 0xabc...
   Player: 0x456...
   Delegator: 0x789...

🕹️  MOVE RECORDED
   Checkpoint: 222818501
   Transaction: JKL012...
   Session: 0xabc...
   Move #: 1
   Position: (1000000, 1000000, 1000001)
   Player: 0x456...

🏁 GAME ENDED
   Checkpoint: 222818520
   Transaction: MNO345...
   Time: 2025-12-14T01:31:45.000Z
   Session: 0xabc...
   Player: 0x456...
   Score: 15
   Duration: 90000ms
   New Personal Best: Yes
   New Global Record: 🏆 YES!

============================================================
📊 EVENT SUMMARY
============================================================
Total Events Captured: 17
  🎮 Games Started:    1
  🕹️  Moves Recorded:   15
  🏁 Games Ended:      1
============================================================
```

## Contract Events

Your Crossy Road contract emits these events:

### 1. GameStarted
Emitted when a player creates a new game session.

**Fields:**
- `session_id` - Unique game session identifier
- `player` - Player's wallet address
- `delegator` - Delegator wallet address for seamless signing
- `start_time` - Timestamp when game started

### 2. MoveRecorded
Emitted every time the player makes a move.

**Fields:**
- `session_id` - Game session identifier
- `player` - Player's wallet address
- `move_number` - Sequential move count (1, 2, 3...)
- `new_x_position` - New X coordinate (with offset)
- `new_y_position` - New Y coordinate (with offset)
- `new_z_position` - New Z coordinate (with offset)
- `timestamp` - When the move was recorded

### 3. GameEnded
Emitted when a game session ends.

**Fields:**
- `session_id` - Game session identifier
- `player` - Player's wallet address
- `score` - Final score achieved
- `duration_ms` - Game duration in milliseconds
- `is_new_personal_best` - Whether this is player's best score
- `is_new_global_record` - Whether this is a new global high score

## Use Cases

### 1. Real-time Leaderboard

Update your leaderboard instantly when games end:

```typescript
monitor.on('GameEnded', (event) => {
  if (event.is_new_global_record) {
    updateLeaderboard({
      player: event.player,
      score: event.score,
      timestamp: event.timestamp
    });

    notifyAllPlayers(`🏆 New record! ${event.player} scored ${event.score}!`);
  }
});
```

### 2. Analytics Dashboard

Track game metrics in real-time:

```typescript
const analytics = {
  totalGames: 0,
  totalMoves: 0,
  averageScore: 0,
  averageGameDuration: 0,
  activeGames: new Set()
};

monitor.on('GameStarted', (event) => {
  analytics.totalGames++;
  analytics.activeGames.add(event.session_id);
});

monitor.on('MoveRecorded', (event) => {
  analytics.totalMoves++;
});

monitor.on('GameEnded', (event) => {
  analytics.activeGames.delete(event.session_id);
  analytics.averageScore = (analytics.averageScore + event.score) / 2;
  analytics.averageGameDuration = (analytics.averageGameDuration + event.duration_ms) / 2;
});
```

### 3. Anti-Cheat Detection

Monitor suspicious patterns:

```typescript
const moveTimes = new Map();

monitor.on('MoveRecorded', (event) => {
  const lastMoveTime = moveTimes.get(event.session_id);
  const currentTime = event.timestamp.getTime();

  if (lastMoveTime) {
    const timeDiff = currentTime - lastMoveTime;

    // Flag impossibly fast moves (< 50ms)
    if (timeDiff < 50) {
      console.warn(`⚠️ Suspicious move speed: ${timeDiff}ms for session ${event.session_id}`);
    }
  }

  moveTimes.set(event.session_id, currentTime);
});
```

### 4. Player Notifications

Send notifications for important events:

```typescript
monitor.on('GameEnded', async (event) => {
  const playerEmail = await getPlayerEmail(event.player);

  if (event.is_new_personal_best) {
    await sendEmail(playerEmail, {
      subject: '🎮 New Personal Best!',
      body: `Congratulations! You scored ${event.score} points!`
    });
  }
});
```

## Technical Details

### gRPC Connection

- **Endpoint**: `slc1.rpc.mainnet.sui.mirai.cloud:443`
- **Protocol**: gRPC over HTTPS (HTTP/2)
- **Authentication**: None required (free access)
- **Encryption**: TLS/SSL enabled

### Checkpoint Frequency

- New checkpoints are created approximately **every 1-2 seconds**
- Each checkpoint contains all transactions from that time window
- Checkpoints are finalized and immutable

### Field Masks

Field masks allow you to specify exactly which data to fetch:

```typescript
const stream = client.subscribeCheckpoints({
  paths: [
    'sequence_number',         // Checkpoint number
    'digest',                  // Checkpoint hash
    'summary.timestamp',       // Block time
    'transactions',            // All transactions
    'transactions.events',     // Event data
    'transactions.effects'     // Execution results
  ]
});
```

**Benefits:**
- Reduces bandwidth usage
- Faster processing
- Only pay for what you need

### Performance

- **Latency**: < 2 seconds from on-chain to your monitor
- **Throughput**: Can handle thousands of events per minute
- **Reliability**: Auto-reconnects on connection loss
- **Memory**: Efficient streaming (doesn't store all history)

## Best Practices

1. **Use Field Masks**: Only request fields you actually need
2. **Handle Reconnections**: Implement error handling and auto-reconnect
3. **Process Async**: Don't block the stream with heavy processing
4. **Monitor Performance**: Track lag between on-chain and processing time
5. **Filter Early**: Check if checkpoint contains your contract before deep parsing
6. **Graceful Shutdown**: Clean up connections on SIGINT/SIGTERM

## Troubleshooting

### Connection Refused
```bash
# Check internet connection
ping slc1.rpc.mainnet.sui.mirai.cloud

# Verify port 443 is not blocked
telnet slc1.rpc.mainnet.sui.mirai.cloud 443
```

### No Events Detected
```bash
# Verify your package ID is correct
echo $CROSSY_PACKAGE_ID

# Check if transactions are actually happening
# Use Sui Explorer to verify recent transactions
```

### High Memory Usage
```typescript
// Limit event history
if (this.events.length > 10000) {
  this.events = this.events.slice(-1000); // Keep last 1000 events
}
```

## Integration with Your Game

Add real-time monitoring to your Expo Crossy Road frontend:

```typescript
// In your React Native app
import { CrossyContractMonitor } from './grpc/monitor';

const monitor = new CrossyContractMonitor();

useEffect(() => {
  monitor.start();

  // Listen to events
  monitor.on('GameEnded', (event) => {
    if (event.player === currentPlayerAddress) {
      showNotification(`Game ended! Score: ${event.score}`);
    }
  });

  return () => monitor.stop();
}, []);
```

## Next Steps

1. ✅ Set up your contract package ID
2. ✅ Run the basic monitor to verify it works
3. ✅ Customize event handlers for your needs
4. ✅ Integrate with your frontend/backend
5. ✅ Deploy to production with proper error handling

## Resources

- [Sui gRPC API Docs](https://docs.sui.io/references/sui-api/grpc-api)
- [gRPC Core Concepts](https://grpc.io/docs/what-is-grpc/core-concepts/)
- [Mirai Cloud](https://mirai.cloud)
- [Sui Explorer](https://suiscan.xyz)

## Support

For issues or questions:
- Check this documentation
- Review example code in `examples/`
- Open an issue on GitHub
- Ask in Sui Discord
