/**
 * Monitor Crossy Road Contract Checkpoints
 * Subscribes to checkpoints and filters for contract-related transactions
 */

import { SuiGrpcClient } from '../src/client';

// Your contract package ID - Newly deployed contract
const CROSSY_CONTRACT_PACKAGE_ID = process.env.CROSSY_PACKAGE_ID || '0x7aca8aee9a84e13dfba4866c722079e16d48f0162f97866cebcce4662b76250a';

interface CheckpointData {
  checkpoint?: {
    sequence_number?: string;
    digest?: string;
    summary?: {
      timestamp?: { seconds: string; nanos: number };
      epoch?: string;
      network_total_transactions?: string;
    };
    transactions?: Array<{
      digest?: string;
      timestamp?: { seconds: string; nanos: number };
      events?: any[];
      effects?: {
        status?: { status?: string };
        gas_used?: any;
        executed?: any[];
      };
    }>;
  };
}

async function main() {
  console.log('🎮 Monitoring Crossy Road Contract Checkpoints\n');
  console.log(`📦 Package ID: ${CROSSY_CONTRACT_PACKAGE_ID}\n`);

  const client = new SuiGrpcClient();

  // Subscribe to checkpoints with transaction details
  const stream = client.subscribeCheckpoints({
    paths: [
      'sequence_number',
      'digest',
      'summary.timestamp',
      'summary.epoch',
      'transactions',
      'transactions.digest',
      'transactions.events',
      'transactions.effects'
    ]
  });

  let checkpointCount = 0;
  let gameSessionsCreated = 0;
  let movesRecorded = 0;
  let gamesEnded = 0;

  stream.on('data', (data: CheckpointData) => {
    checkpointCount++;
    const checkpoint = data.checkpoint;

    if (!checkpoint) return;

    const seq = checkpoint.sequence_number || 'N/A';
    const digest = checkpoint.digest || 'N/A';

    // Parse timestamp
    let timestamp = 'N/A';
    if (checkpoint.summary?.timestamp?.seconds) {
      const ts = checkpoint.summary.timestamp;
      timestamp = new Date(parseInt(ts.seconds) * 1000).toISOString();
    }

    // Check if checkpoint contains transactions related to our contract
    const contractTxs = checkpoint.transactions?.filter(tx => {
      // Check if transaction involves our contract package
      const txStr = JSON.stringify(tx);
      return txStr.includes(CROSSY_CONTRACT_PACKAGE_ID);
    });

    if (contractTxs && contractTxs.length > 0) {
      console.log(`\n🎯 Checkpoint ${seq} contains ${contractTxs.length} contract transaction(s)`);
      console.log(`   Digest: ${digest}`);
      console.log(`   Time: ${timestamp}`);

      // Analyze each transaction
      contractTxs.forEach((tx, index) => {
        console.log(`\n   📝 Transaction ${index + 1}:`);
        console.log(`      Digest: ${tx.digest || 'N/A'}`);
        console.log(`      Status: ${tx.effects?.status?.status || 'N/A'}`);

        // Check for specific events
        const eventsStr = JSON.stringify(tx.events || []);

        if (eventsStr.includes('GameStarted')) {
          gameSessionsCreated++;
          console.log(`      🎮 Event: Game Session Created`);
        }

        if (eventsStr.includes('MoveRecorded')) {
          movesRecorded++;
          console.log(`      🕹️  Event: Move Recorded`);
        }

        if (eventsStr.includes('GameEnded')) {
          gamesEnded++;
          console.log(`      🏁 Event: Game Ended`);
        }

        // Show gas usage
        if (tx.effects?.gas_used) {
          console.log(`      ⛽ Gas Used: ${JSON.stringify(tx.effects.gas_used)}`);
        }
      });
    }
  });

  stream.on('error', (error: any) => {
    console.error('\n❌ Stream error:', error.message);
    console.error('Code:', error.code);
  });

  stream.on('end', () => {
    console.log('\n✅ Stream ended');
    printStats();
  });

  // Print statistics
  function printStats() {
    console.log('\n' + '='.repeat(50));
    console.log('📊 Statistics:');
    console.log('='.repeat(50));
    console.log(`Total Checkpoints Scanned: ${checkpointCount}`);
    console.log(`Game Sessions Created:     ${gameSessionsCreated}`);
    console.log(`Moves Recorded:            ${movesRecorded}`);
    console.log(`Games Ended:               ${gamesEnded}`);
    console.log('='.repeat(50));
  }

  // Monitor for 5 minutes then stop
  const MONITOR_DURATION = 5 * 60 * 1000; // 5 minutes
  setTimeout(() => {
    console.log('\n⏰ Monitoring period completed');
    printStats();
    stream.cancel();
    client.close();
    process.exit(0);
  }, MONITOR_DURATION);

  // Print stats every 30 seconds
  setInterval(() => {
    console.log(`\n📈 Progress: ${checkpointCount} checkpoints, ${gameSessionsCreated} sessions, ${movesRecorded} moves, ${gamesEnded} games ended`);
  }, 30000);
}

main().catch(error => {
  console.error('Error:', error);
  process.exit(1);
});
