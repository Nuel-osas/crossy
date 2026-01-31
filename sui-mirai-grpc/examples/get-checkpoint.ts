/**
 * Example: Get a specific checkpoint by sequence number
 */

import { SuiGrpcClient } from '../src/client';

async function main() {
  console.log('🔍 Getting Specific Checkpoint from Mirai Cloud\n');

  const client = new SuiGrpcClient();

  try {
    // Get latest checkpoint first (pass empty params)
    console.log('Getting latest checkpoint...');
    const latest = await client.getCheckpoint(undefined, undefined, {
      paths: ['sequence_number', 'digest', 'summary']
    });

    const latestSeq = latest.sequence_number;
    console.log(`Latest checkpoint: ${latestSeq}\n`);

    // Get specific checkpoint with full details
    console.log(`Getting checkpoint ${latestSeq} with details...`);
    const checkpoint = await client.getCheckpoint(latestSeq, undefined, {
      paths: [
        'sequence_number',
        'digest',
        'summary.timestamp',
        'summary.epoch',
        'summary.network_total_transactions',
        'transactions'
      ]
    });

    // Display checkpoint info
    console.log('\n✅ Checkpoint Details:');
    console.log(`  Sequence: ${checkpoint.sequence_number}`);
    console.log(`  Digest: ${checkpoint.digest}`);
    console.log(`  Epoch: ${checkpoint.summary?.epoch || 'N/A'}`);

    // Handle timestamp
    if (checkpoint.summary?.timestamp) {
      const ts = checkpoint.summary.timestamp;
      const date = ts.seconds
        ? new Date(parseInt(ts.seconds) * 1000).toISOString()
        : JSON.stringify(ts);
      console.log(`  Timestamp: ${date}`);
    }

    console.log(`  Network Total Txs: ${checkpoint.summary?.network_total_transactions || 'N/A'}`);
    console.log(`  Txs in Checkpoint: ${checkpoint.transactions?.length || 0}`);

    // Show first few transaction digests
    if (checkpoint.transactions && checkpoint.transactions.length > 0) {
      console.log('\n  Sample Transactions:');
      checkpoint.transactions.slice(0, 3).forEach((tx: any, i: number) => {
        console.log(`    ${i + 1}. ${tx.digest || 'N/A'}`);
      });
    }

    client.close();
  } catch (error: any) {
    console.error('\n❌ Error:', error.message);
    client.close();
    process.exit(1);
  }
}

main().catch(error => {
  console.error('Error:', error);
  process.exit(1);
});
