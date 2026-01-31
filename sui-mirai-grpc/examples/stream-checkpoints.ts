/**
 * Example: Stream live checkpoints from Sui blockchain
 */

import { SuiGrpcClient } from '../src/client';

async function main() {
  console.log('📡 Streaming Live Checkpoints from Mirai Cloud\n');

  const client = new SuiGrpcClient();

  // Subscribe to checkpoints with specific fields
  const stream = client.subscribeCheckpoints({
    paths: ['sequence_number', 'digest', 'summary.timestamp', 'summary.epoch']
  });

  let count = 0;

  stream.on('data', (checkpoint: any) => {
    count++;

    const seq = checkpoint.checkpoint?.sequence_number || 'N/A';
    const digest = checkpoint.checkpoint?.digest || 'N/A';
    const epoch = checkpoint.checkpoint?.summary?.epoch || 'N/A';

    // Handle timestamp
    let timestamp = 'N/A';
    if (checkpoint.checkpoint?.summary?.timestamp) {
      const ts = checkpoint.checkpoint.summary.timestamp;
      timestamp = ts.seconds
        ? new Date(parseInt(ts.seconds) * 1000).toISOString()
        : JSON.stringify(ts);
    }

    console.log(`✓ Checkpoint ${count}:`);
    console.log(`  Sequence: ${seq}`);
    console.log(`  Digest: ${digest}`);
    console.log(`  Timestamp: ${timestamp}`);
    console.log(`  Epoch: ${epoch}`);
    console.log('');
  });

  stream.on('error', (error: any) => {
    console.error('\n❌ Stream error:', error.message);
    console.error('Code:', error.code);
  });

  stream.on('end', () => {
    console.log('\n✅ Stream ended');
  });

  // Stream for 30 seconds then stop
  setTimeout(() => {
    console.log(`\n⏰ Total checkpoints received: ${count}`);
    stream.cancel();
    client.close();
    process.exit(0);
  }, 30000);
}

main().catch(error => {
  console.error('Error:', error);
  process.exit(1);
});
