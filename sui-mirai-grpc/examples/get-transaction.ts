/**
 * Example: Get transaction details by digest
 *
 * Note: Replace TX_DIGEST with an actual transaction digest from a checkpoint
 */

import { SuiGrpcClient } from '../src/client';

async function main() {
  console.log('🔍 Getting Transaction Details from Mirai Cloud\n');

  const client = new SuiGrpcClient();

  try {
    // First, get a checkpoint to find a transaction digest
    console.log('Getting latest checkpoint to find a transaction...');
    const checkpoint = await client.getCheckpoint(undefined, undefined, {
      paths: ['sequence_number', 'transactions']
    });

    if (!checkpoint.transactions || checkpoint.transactions.length === 0) {
      console.log('No transactions found in latest checkpoint. Try another checkpoint.');
      client.close();
      return;
    }

    const txDigest = checkpoint.transactions[0].digest;
    console.log(`Found transaction: ${txDigest}\n`);

    // Get transaction details
    console.log('Fetching transaction details...');
    const tx = await client.getTransaction(txDigest, {
      paths: [
        'digest',
        'timestamp',
        'checkpoint',
        'effects',
        'effects.status',
        'effects.gas_used',
        'events'
      ]
    });

    // Display transaction info
    console.log('\n✅ Transaction Details:');
    console.log(`  Digest: ${tx.digest || 'N/A'}`);
    console.log(`  Checkpoint: ${tx.checkpoint || 'N/A'}`);

    // Handle timestamp
    if (tx.timestamp) {
      const ts = tx.timestamp;
      const date = ts.seconds
        ? new Date(parseInt(ts.seconds) * 1000).toISOString()
        : JSON.stringify(ts);
      console.log(`  Timestamp: ${date}`);
    }

    // Effects
    if (tx.effects) {
      console.log('\n  Effects:');
      console.log(`    Status: ${tx.effects.status?.status || 'N/A'}`);

      if (tx.effects.gas_used) {
        const gas = tx.effects.gas_used;
        console.log(`    Gas Used:`);
        console.log(`      Computation: ${gas.computation_cost || 'N/A'}`);
        console.log(`      Storage Cost: ${gas.storage_cost || 'N/A'}`);
        console.log(`      Storage Rebate: ${gas.storage_rebate || 'N/A'}`);
      }
    }

    // Events
    if (tx.events && tx.events.length > 0) {
      console.log(`\n  Events: ${tx.events.length}`);
      tx.events.slice(0, 3).forEach((event: any, i: number) => {
        console.log(`    ${i + 1}. Type: ${event.type || 'N/A'}`);
      });
    }

    client.close();
  } catch (error: any) {
    console.error('\n❌ Error:', error.message);
    console.error('Details:', error.details);
    client.close();
    process.exit(1);
  }
}

main().catch(error => {
  console.error('Error:', error);
  process.exit(1);
});
