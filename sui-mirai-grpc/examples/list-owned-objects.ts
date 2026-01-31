/**
 * Example: List objects owned by a Sui address
 *
 * Note: Replace WALLET_ADDRESS with an actual Sui address
 */

import { SuiGrpcClient } from '../src/client';

// Example address - replace with your own
const WALLET_ADDRESS = '0x5b45da03d42b064f5e051741b6fed3b29eb817c7923b83b92f37a1d2abf4fbab';

async function main() {
  console.log('👛 Listing Owned Objects from Mirai Cloud\n');
  console.log(`Address: ${WALLET_ADDRESS}\n`);

  const client = new SuiGrpcClient();

  try {
    // List objects owned by address
    const result = await client.listOwnedObjects(WALLET_ADDRESS, 20);

    if (!result.objects || result.objects.length === 0) {
      console.log('No objects found for this address.');
      client.close();
      return;
    }

    console.log(`✅ Found ${result.objects.length} objects:\n`);

    // Display each object
    result.objects.forEach((obj: any, i: number) => {
      console.log(`${i + 1}. Object:`);
      console.log(`   ID: ${obj.object_id || 'N/A'}`);
      console.log(`   Version: ${obj.version || 'N/A'}`);
      console.log(`   Digest: ${obj.digest || 'N/A'}`);

      // Type
      if (obj.type) {
        console.log(`   Type: ${obj.type}`);
      }

      // Owner
      if (obj.owner) {
        if (obj.owner.address_owner) {
          console.log(`   Owner: ${obj.owner.address_owner}`);
        } else if (obj.owner.object_owner) {
          console.log(`   Owner: ${obj.owner.object_owner} (object)`);
        } else if (obj.owner.shared) {
          console.log(`   Owner: Shared`);
        } else if (obj.owner.immutable) {
          console.log(`   Owner: Immutable`);
        }
      }

      console.log('');
    });

    // Pagination
    if (result.next_cursor) {
      console.log(`\n📄 More objects available. Next cursor: ${result.next_cursor}`);
      console.log('   Use this cursor to fetch the next page.');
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
