# Mirai Cloud Sui gRPC Setup Guide

Complete guide for connecting to Mirai Cloud's free Sui gRPC endpoint in any TypeScript/Node.js project.

## Table of Contents
- [Overview](#overview)
- [Connection Details](#connection-details)
- [Quick Setup](#quick-setup)
- [Step-by-Step Integration](#step-by-step-integration)
- [Usage Examples](#usage-examples)
- [Troubleshooting](#troubleshooting)

---

## Overview

**Mirai Cloud** provides a free, public Sui gRPC endpoint with no authentication required. This makes it perfect for:
- Development and testing
- Public applications
- Quick prototypes
- Learning Sui gRPC APIs

### Key Features
- ✅ **No authentication required** - No API tokens needed
- ✅ **Free to use** - No cost or rate limits (as tested)
- ✅ **SSL/TLS enabled** - Secure connections on port 443
- ✅ **Full gRPC support** - All Sui gRPC services available
- ✅ **Real-time streaming** - Live checkpoint and transaction streams

---

## Connection Details

```
Endpoint:  slc1.rpc.mainnet.sui.mirai.cloud
Port:      443
Protocol:  gRPC over HTTPS (HTTP/2)
Auth:      None required
Network:   Sui Mainnet
```

**Test Command (using buf CLI):**
```bash
buf curl --protocol grpc \
  https://slc1.rpc.mainnet.sui.mirai.cloud/sui.rpc.v2.SubscriptionService/SubscribeCheckpoints \
  -d '{ "readMask": "sequenceNumber,digest,summary.timestamp" }' \
  --timeout 30s
```

---

## Quick Setup

### Prerequisites
- Node.js 16+ or TypeScript 4.5+
- npm or yarn package manager

### Installation

1. **Install required packages:**
```bash
npm install @grpc/grpc-js @grpc/proto-loader
npm install --save-dev @types/node typescript ts-node
```

2. **Get Sui Proto Files:**
```bash
# Clone the Sui repository to get proto files
git clone https://github.com/MystenLabs/sui.git
# Or download just the proto files from:
# https://github.com/MystenLabs/sui/tree/main/crates/sui-rpc-api/proto
```

3. **Project Structure:**
```
your-project/
├── protos/
│   └── sui/
│       └── rpc/
│           └── v2/
│               ├── checkpoint.proto
│               ├── checkpoint_summary.proto
│               ├── ledger_service.proto
│               ├── state_service.proto
│               ├── subscription_service.proto
│               └── ... (other proto files)
├── src/
│   ├── client.ts          # gRPC client wrapper
│   └── index.ts           # Your application code
├── package.json
└── tsconfig.json
```

---

## Step-by-Step Integration

### Step 1: Create gRPC Client

Create `src/client.ts`:

```typescript
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import * as path from 'path';

// Proto file paths
const LEDGER_SERVICE_PROTO = path.join(__dirname, '../protos/sui/rpc/v2/ledger_service.proto');
const STATE_SERVICE_PROTO = path.join(__dirname, '../protos/sui/rpc/v2/state_service.proto');
const SUBSCRIPTION_SERVICE_PROTO = path.join(__dirname, '../protos/sui/rpc/v2/subscription_service.proto');

// Proto loader options
const packageDefinitionOptions = {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
  includeDirs: [path.join(__dirname, '../protos')],
};

export class SuiGrpcClient {
  private ledgerService: any;
  private stateService: any;
  private subscriptionService: any;
  private credentials: grpc.ChannelCredentials;
  private metadata: grpc.Metadata;

  constructor(endpoint: string = 'slc1.rpc.mainnet.sui.mirai.cloud:443') {
    // Create SSL credentials for secure connection
    this.credentials = grpc.credentials.createSsl();

    // Create empty metadata (no auth token needed for Mirai Cloud)
    this.metadata = new grpc.Metadata();

    // Load and initialize services
    this.ledgerService = this.loadService(LEDGER_SERVICE_PROTO, 'sui.rpc.v2.LedgerService', endpoint);
    this.stateService = this.loadService(STATE_SERVICE_PROTO, 'sui.rpc.v2.StateService', endpoint);
    this.subscriptionService = this.loadService(SUBSCRIPTION_SERVICE_PROTO, 'sui.rpc.v2.SubscriptionService', endpoint);
  }

  private loadService(protoPath: string, serviceName: string, endpoint: string): any {
    const packageDefinition = protoLoader.loadSync(protoPath, packageDefinitionOptions);
    const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;

    // Navigate to the service using the full service name
    const [pkg, rpc, version, service] = serviceName.split('.');
    const ServiceConstructor = protoDescriptor[pkg][rpc][version][service];

    return new ServiceConstructor(endpoint, this.credentials);
  }

  /**
   * Subscribe to checkpoint stream
   */
  subscribeCheckpoints(readMask?: { paths: string[] }): grpc.ClientReadableStream<any> {
    const request: any = {};
    if (readMask) {
      request.read_mask = readMask;
    }
    return this.subscriptionService.SubscribeCheckpoints(request, this.metadata);
  }

  /**
   * Get checkpoint by sequence number
   */
  async getCheckpoint(sequenceNumber: string, readMask?: { paths: string[] }): Promise<any> {
    return new Promise((resolve, reject) => {
      const request: any = { sequence_number: sequenceNumber };
      if (readMask) request.read_mask = readMask;

      this.ledgerService.GetCheckpoint(request, this.metadata, (err: any, response: any) => {
        if (err) reject(err);
        else resolve(response);
      });
    });
  }

  /**
   * Get transaction by digest
   */
  async getTransaction(digest: string, readMask?: { paths: string[] }): Promise<any> {
    return new Promise((resolve, reject) => {
      const request: any = { digest };
      if (readMask) request.read_mask = readMask;

      this.ledgerService.GetTransaction(request, this.metadata, (err: any, response: any) => {
        if (err) reject(err);
        else resolve(response);
      });
    });
  }

  /**
   * List objects owned by an address
   */
  async listOwnedObjects(owner: string, pageSize?: number): Promise<any> {
    return new Promise((resolve, reject) => {
      const request: any = { owner };
      if (pageSize) request.page_size = pageSize;

      this.stateService.ListOwnedObjects(request, this.metadata, (err: any, response: any) => {
        if (err) reject(err);
        else resolve(response);
      });
    });
  }

  /**
   * Close all service connections
   */
  close(): void {
    if (this.ledgerService) grpc.closeClient(this.ledgerService);
    if (this.stateService) grpc.closeClient(this.stateService);
    if (this.subscriptionService) grpc.closeClient(this.subscriptionService);
  }
}
```

### Step 2: Configure TypeScript

Create or update `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### Step 3: Update package.json

```json
{
  "name": "your-sui-grpc-app",
  "version": "1.0.0",
  "scripts": {
    "build": "tsc",
    "start": "ts-node src/index.ts",
    "dev": "ts-node src/index.ts"
  },
  "dependencies": {
    "@grpc/grpc-js": "^1.9.0",
    "@grpc/proto-loader": "^0.7.10"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0",
    "ts-node": "^10.9.0"
  }
}
```

---

## Usage Examples

### Example 1: Stream Live Checkpoints

```typescript
import { SuiGrpcClient } from './client';

async function streamCheckpoints() {
  const client = new SuiGrpcClient(); // Uses Mirai Cloud by default

  console.log('Subscribing to checkpoints...\n');

  const stream = client.subscribeCheckpoints({
    paths: ['sequence_number', 'digest', 'summary.timestamp', 'summary.epoch']
  });

  let count = 0;

  stream.on('data', (checkpoint: any) => {
    count++;
    console.log(`Checkpoint ${count}:`);
    console.log(`  Sequence: ${checkpoint.checkpoint?.sequence_number}`);
    console.log(`  Digest: ${checkpoint.checkpoint?.digest}`);
    console.log(`  Epoch: ${checkpoint.checkpoint?.summary?.epoch}`);
    console.log('');
  });

  stream.on('error', (error: any) => {
    console.error('Error:', error.message);
  });

  // Stream for 30 seconds then stop
  setTimeout(() => {
    console.log(`Received ${count} total checkpoints`);
    stream.cancel();
    client.close();
  }, 30000);
}

streamCheckpoints();
```

### Example 2: Get Specific Checkpoint

```typescript
import { SuiGrpcClient } from './client';

async function getCheckpoint() {
  const client = new SuiGrpcClient();

  try {
    const checkpoint = await client.getCheckpoint('222818464', {
      paths: ['sequence_number', 'digest', 'summary', 'transactions']
    });

    console.log('Checkpoint:', checkpoint.sequence_number);
    console.log('Digest:', checkpoint.digest);
    console.log('Timestamp:', checkpoint.summary?.timestamp);
    console.log('Transaction count:', checkpoint.transactions?.length || 0);

    client.close();
  } catch (error: any) {
    console.error('Error:', error.message);
    client.close();
  }
}

getCheckpoint();
```

### Example 3: Get Transaction Details

```typescript
import { SuiGrpcClient } from './client';

async function getTransaction() {
  const client = new SuiGrpcClient();

  try {
    const tx = await client.getTransaction('YOUR_TX_DIGEST_HERE', {
      paths: ['digest', 'timestamp', 'effects', 'events']
    });

    console.log('Transaction:', tx.digest);
    console.log('Status:', tx.effects?.status);
    console.log('Gas used:', tx.effects?.gas_used);
    console.log('Events:', tx.events?.length || 0);

    client.close();
  } catch (error: any) {
    console.error('Error:', error.message);
    client.close();
  }
}

getTransaction();
```

### Example 4: List Owned Objects

```typescript
import { SuiGrpcClient } from './client';

async function listWalletObjects() {
  const client = new SuiGrpcClient();

  try {
    const result = await client.listOwnedObjects(
      '0x1234...', // Sui address
      10 // Page size
    );

    console.log('Objects owned:');
    result.objects?.forEach((obj: any, i: number) => {
      console.log(`${i + 1}. ${obj.object_id} (${obj.type})`);
    });

    client.close();
  } catch (error: any) {
    console.error('Error:', error.message);
    client.close();
  }
}

listWalletObjects();
```

---

## Understanding Field Masks (readMask)

Field masks let you specify exactly which fields to retrieve, reducing bandwidth and improving performance.

### Common Field Paths

**For Checkpoints:**
```typescript
{
  paths: [
    'sequence_number',      // Checkpoint number
    'digest',               // Checkpoint hash
    'summary.timestamp',    // Block time
    'summary.epoch',        // Epoch number
    'summary.network_total_transactions', // Total tx count
    'transactions',         // Transaction list
    'contents'             // Full checkpoint contents
  ]
}
```

**For Transactions:**
```typescript
{
  paths: [
    'digest',              // Transaction hash
    'timestamp',           // Transaction time
    'effects',             // Execution results
    'effects.status',      // Success/failure
    'effects.gas_used',    // Gas consumed
    'events',              // Emitted events
    'checkpoint'           // Parent checkpoint
  ]
}
```

**For Objects:**
```typescript
{
  paths: [
    'object_id',           // Object ID
    'version',             // Object version
    'digest',              // Object digest
    'type',                // Object type
    'owner',               // Owner address
    'storage_rebate'       // Storage rebate amount
  ]
}
```

### Example with Multiple Fields

```typescript
const stream = client.subscribeCheckpoints({
  paths: [
    'sequence_number',
    'digest',
    'summary.timestamp',
    'summary.epoch',
    'summary.network_total_transactions',
    'contents.user_signatures'
  ]
});
```

---

## Available gRPC Services

Mirai Cloud supports all three Sui gRPC services:

### 1. LedgerService
Historical blockchain data:
- `GetCheckpoint` - Get checkpoint by sequence or digest
- `GetTransaction` - Get transaction by digest
- `GetTransactionBlock` - Get full transaction block

### 2. StateService
Current blockchain state:
- `GetObject` - Get object by ID
- `ListOwnedObjects` - List objects owned by address
- `GetCoinInfo` - Get coin metadata
- `GetDynamicField` - Get dynamic field value

### 3. SubscriptionService
Real-time data streams:
- `SubscribeCheckpoints` - Stream new checkpoints
- `SubscribeTransactions` - Stream new transactions
- `SubscribeEvents` - Stream emitted events

---

## Troubleshooting

### Connection Errors

**Error: Failed to connect to remote host**
```typescript
// Make sure you're using port 443
const client = new SuiGrpcClient('slc1.rpc.mainnet.sui.mirai.cloud:443');
```

**Error: SSL handshake failed**
```typescript
// Ensure SSL credentials are created properly
this.credentials = grpc.credentials.createSsl();
```

### Proto Loading Errors

**Error: Cannot find proto files**
```bash
# Verify proto files exist
ls -la protos/sui/rpc/v2/

# Make sure includeDirs is correct
includeDirs: [path.join(__dirname, '../protos')]
```

**Error: Invalid service definition**
```typescript
// Check service name matches proto package
// From proto: package sui.rpc.v2;
// Service name: 'sui.rpc.v2.SubscriptionService'
```

### Data Parsing Issues

**Timestamps show as objects**
```typescript
// Timestamps come as { seconds: string, nanos: number }
const timestamp = checkpoint.summary?.timestamp;
if (timestamp?.seconds) {
  const date = new Date(parseInt(timestamp.seconds) * 1000);
  console.log(date.toISOString());
}
```

**Fields showing as undefined**
```typescript
// Make sure you request fields with read_mask
const checkpoint = await client.getCheckpoint('123456', {
  paths: ['sequence_number', 'digest'] // Specify needed fields
});
```

### Performance Tips

1. **Use Field Masks**: Only request fields you need
2. **Limit Stream Duration**: Set timeouts for subscription streams
3. **Handle Backpressure**: Pause streams if processing falls behind
4. **Connection Pooling**: Reuse client instances when possible
5. **Error Recovery**: Implement reconnection logic for streams

---

## Comparison: Mirai Cloud vs Other Providers

| Feature | Mirai Cloud | QuickNode | Private Node |
|---------|-------------|-----------|--------------|
| **Cost** | Free | Paid plans | Infrastructure cost |
| **Auth** | None | API token | VPN/Firewall |
| **Setup** | Instant | Sign up required | Complex setup |
| **Rate Limits** | Unknown | Plan-based | None |
| **Uptime** | Unknown | 99.9% SLA | Self-managed |
| **Best For** | Development, testing | Production apps | Enterprise, privacy |

---

## Next Steps

1. **Copy the client code** from this guide into your project
2. **Install dependencies**: `npm install @grpc/grpc-js @grpc/proto-loader`
3. **Get proto files** from the Sui repository
4. **Test connection** with a simple checkpoint stream
5. **Build your application** using the examples above

---

## Additional Resources

- [Sui gRPC Documentation](https://docs.sui.io/references/sui-api/grpc-api)
- [Sui Proto Files](https://github.com/MystenLabs/sui/tree/main/crates/sui-rpc-api/proto)
- [gRPC Node.js Guide](https://grpc.io/docs/languages/node/)
- [Mirai Cloud Website](https://mirai.cloud) (if available)

---

## Support

For issues with:
- **This guide**: Check troubleshooting section above
- **Mirai Cloud endpoint**: Contact Mirai Cloud support
- **Sui gRPC API**: See [Sui Discord](https://discord.gg/sui) or [Sui Forums](https://forums.sui.io)

---

**Last Updated**: December 2025
**Tested With**: Node.js 20.x, TypeScript 5.x, @grpc/grpc-js 1.9.x
