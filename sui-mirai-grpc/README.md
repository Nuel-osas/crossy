# Sui Mirai gRPC Client

Free, no-authentication Sui blockchain access via gRPC using [Mirai Cloud](https://mirai.cloud).

## Features

- ✅ **Free to use** - No API keys or authentication required
- ✅ **Real-time streaming** - Subscribe to live checkpoints and transactions
- ✅ **Full gRPC API** - Access all Sui gRPC services
- ✅ **TypeScript support** - Fully typed client
- ✅ **Easy setup** - Just install and start coding

## Quick Start

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd sui-mirai-grpc

# Install dependencies
npm install
```

### Run Examples

```bash
# Stream live checkpoints (runs for 30 seconds)
npm run example:stream

# Get a specific checkpoint
npm run example:checkpoint

# Get transaction details
npm run example:transaction

# List objects owned by an address
npm run example:wallet
```

## Usage

### Stream Live Checkpoints

```typescript
import { SuiGrpcClient } from './src/client';

const client = new SuiGrpcClient();

const stream = client.subscribeCheckpoints({
  paths: ['sequence_number', 'digest', 'summary.timestamp']
});

stream.on('data', (checkpoint) => {
  console.log('New checkpoint:', checkpoint.checkpoint?.sequence_number);
});
```

### Get Specific Checkpoint

```typescript
const checkpoint = await client.getCheckpoint('222818464', undefined, {
  paths: ['sequence_number', 'digest', 'summary', 'transactions']
});

console.log('Checkpoint:', checkpoint.sequence_number);
console.log('Transactions:', checkpoint.transactions?.length);
```

### Get Transaction Details

```typescript
const tx = await client.getTransaction('YOUR_TX_DIGEST', {
  paths: ['digest', 'effects', 'events']
});

console.log('Status:', tx.effects?.status);
console.log('Gas used:', tx.effects?.gas_used);
```

### List Owned Objects

```typescript
const result = await client.listOwnedObjects('0x123...', 20);

result.objects?.forEach(obj => {
  console.log('Object:', obj.object_id);
  console.log('Type:', obj.type);
});
```

## API Reference

### SuiGrpcClient

Main client class for interacting with Sui blockchain.

#### Constructor

```typescript
new SuiGrpcClient(endpoint?: string)
```

- `endpoint` - gRPC endpoint (default: `slc1.rpc.mainnet.sui.mirai.cloud:443`)

#### Methods

##### subscribeCheckpoints(readMask?)

Subscribe to live checkpoint stream.

```typescript
subscribeCheckpoints(readMask?: { paths: string[] }): grpc.ClientReadableStream<any>
```

**Example:**
```typescript
const stream = client.subscribeCheckpoints({
  paths: ['sequence_number', 'digest', 'summary.timestamp', 'summary.epoch']
});

stream.on('data', (checkpoint) => {
  console.log(checkpoint);
});
```

##### getCheckpoint(sequenceNumber?, digest?, readMask?)

Get checkpoint by sequence number or digest.

```typescript
getCheckpoint(
  sequenceNumber?: string,
  digest?: string,
  readMask?: { paths: string[] }
): Promise<any>
```

**Example:**
```typescript
const checkpoint = await client.getCheckpoint('222818464', undefined, {
  paths: ['sequence_number', 'digest', 'summary']
});
```

##### getTransaction(digest, readMask?)

Get transaction details by digest.

```typescript
getTransaction(digest: string, readMask?: { paths: string[] }): Promise<any>
```

**Example:**
```typescript
const tx = await client.getTransaction('ABC123...', {
  paths: ['digest', 'effects', 'events']
});
```

##### listOwnedObjects(owner, pageSize?, pageToken?)

List objects owned by an address.

```typescript
listOwnedObjects(
  owner: string,
  pageSize?: number,
  pageToken?: string
): Promise<any>
```

**Example:**
```typescript
const result = await client.listOwnedObjects('0x123...', 20);
```

##### getCoinInfo(coinType)

Get coin information by coin type.

```typescript
getCoinInfo(coinType: string): Promise<any>
```

**Example:**
```typescript
const coinInfo = await client.getCoinInfo('0x2::sui::SUI');
```

##### close()

Close all gRPC connections.

```typescript
close(): void
```

## Field Masks (readMask)

Field masks allow you to specify exactly which fields to retrieve, reducing bandwidth and improving performance.

### Common Field Paths

**Checkpoints:**
- `sequence_number` - Checkpoint number
- `digest` - Checkpoint hash
- `summary.timestamp` - Block time
- `summary.epoch` - Epoch number
- `summary.network_total_transactions` - Total transaction count
- `transactions` - List of transactions
- `contents` - Full checkpoint contents

**Transactions:**
- `digest` - Transaction hash
- `timestamp` - Transaction time
- `effects` - Execution results
- `effects.status` - Success/failure status
- `effects.gas_used` - Gas consumed
- `events` - Emitted events
- `checkpoint` - Parent checkpoint

**Objects:**
- `object_id` - Object ID
- `version` - Object version
- `digest` - Object digest
- `type` - Object type
- `owner` - Owner address
- `storage_rebate` - Storage rebate amount

### Example

```typescript
const checkpoint = await client.getCheckpoint('123456', undefined, {
  paths: [
    'sequence_number',
    'digest',
    'summary.timestamp',
    'summary.epoch',
    'summary.network_total_transactions'
  ]
});
```

## Connection Details

```
Endpoint:  slc1.rpc.mainnet.sui.mirai.cloud
Port:      443
Protocol:  gRPC over HTTPS (HTTP/2)
Auth:      None required
Network:   Sui Mainnet
```

## Project Structure

```
sui-mirai-grpc/
├── src/
│   ├── client.ts         # Main gRPC client
│   └── index.ts          # Exports
├── examples/
│   ├── stream-checkpoints.ts     # Stream live checkpoints
│   ├── get-checkpoint.ts         # Get specific checkpoint
│   ├── get-transaction.ts        # Get transaction details
│   └── list-owned-objects.ts     # List wallet objects
├── protos/               # Sui proto files
│   └── sui/rpc/v2/
├── package.json
├── tsconfig.json
└── README.md
```

## Available gRPC Services

### LedgerService
Historical blockchain data:
- `GetCheckpoint` - Get checkpoint by sequence or digest
- `GetTransaction` - Get transaction by digest
- `GetTransactionBlock` - Get full transaction block

### StateService
Current blockchain state:
- `GetObject` - Get object by ID
- `ListOwnedObjects` - List objects owned by address
- `GetCoinInfo` - Get coin metadata
- `GetDynamicField` - Get dynamic field value

### SubscriptionService
Real-time data streams:
- `SubscribeCheckpoints` - Stream new checkpoints
- `SubscribeTransactions` - Stream new transactions
- `SubscribeEvents` - Stream emitted events

## Building

```bash
# Compile TypeScript
npm run build

# Output will be in dist/
```

## Troubleshooting

### Connection Issues

**Error: Failed to connect**
- Ensure you're using port 443
- Check your internet connection
- Verify SSL credentials are properly configured

### Proto Loading Issues

**Error: Cannot find proto files**
```bash
# Verify proto files exist
ls -la protos/sui/rpc/v2/
```

### Data Parsing

**Timestamps showing as objects:**
```typescript
// Timestamps come as { seconds: string, nanos: number }
const ts = checkpoint.summary?.timestamp;
const date = ts.seconds ? new Date(parseInt(ts.seconds) * 1000) : null;
```

**Fields showing as undefined:**
- Make sure you include them in the `readMask` parameter

## Examples Output

### Stream Checkpoints
```
📡 Streaming Live Checkpoints from Mirai Cloud

✓ Checkpoint 1:
  Sequence: 222818464
  Digest: 3wRrrwq6pQy4ba1zzfLbX7xdXkgjstDXK6ZBccfcizxH
  Timestamp: 2025-12-14T01:14:24.000Z
  Epoch: 976

✓ Checkpoint 2:
  Sequence: 222818465
  Digest: EUdB4pnTRs3MMuzjqy3uf7QgEot7fm2b7U7qbAV8k4aU
  Timestamp: 2025-12-14T01:14:25.000Z
  Epoch: 976

⏰ Total checkpoints received: 39
```

## Performance Tips

1. **Use Field Masks** - Only request fields you need
2. **Limit Stream Duration** - Set timeouts for streams
3. **Handle Errors** - Implement proper error handling
4. **Connection Reuse** - Reuse client instances
5. **Backpressure** - Pause streams if processing falls behind

## Comparison with Other Providers

| Feature | Mirai Cloud | QuickNode | Private Node |
|---------|-------------|-----------|--------------|
| Cost | Free | Paid | Infrastructure |
| Auth | None | API token | VPN/Config |
| Setup | Instant | Sign up | Complex |
| Best For | Development | Production | Enterprise |

## Resources

- [Sui gRPC Documentation](https://docs.sui.io/references/sui-api/grpc-api)
- [Sui Proto Files](https://github.com/MystenLabs/sui/tree/main/crates/sui-rpc-api/proto)
- [gRPC Node.js Guide](https://grpc.io/docs/languages/node/)

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## Support

For issues or questions:
- Open an issue on GitHub
- Check the troubleshooting section above
- Visit [Sui Discord](https://discord.gg/sui)
