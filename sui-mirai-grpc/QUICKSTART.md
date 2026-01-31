# Quick Start Guide

Get started with Sui Mirai gRPC in 5 minutes!

## 1. Install Dependencies

```bash
npm install
```

## 2. Run Your First Example

Stream live checkpoints from Sui blockchain:

```bash
npm run example:stream
```

You should see:

```
📡 Streaming Live Checkpoints from Mirai Cloud

✓ Checkpoint 1:
  Sequence: 222822458
  Digest: GoyDVB6ba332dNqTLTGMdBDjcpYn7H8GL8Q7AJBJaB38
  Timestamp: 2025-12-14T01:30:31.000Z
  Epoch: 976

✓ Checkpoint 2:
  Sequence: 222822459
  ...
```

## 3. Try Other Examples

```bash
# Get a specific checkpoint
npm run example:checkpoint

# Get transaction details
npm run example:transaction

# List objects owned by an address
npm run example:wallet
```

## 4. Use in Your Code

```typescript
import { SuiGrpcClient } from './src/client';

const client = new SuiGrpcClient();

// Stream checkpoints
const stream = client.subscribeCheckpoints({
  paths: ['sequence_number', 'digest', 'summary.timestamp']
});

stream.on('data', (checkpoint) => {
  console.log('New checkpoint:', checkpoint.checkpoint?.sequence_number);
});

// Get specific checkpoint
const checkpoint = await client.getCheckpoint('222818464');
console.log('Checkpoint:', checkpoint.sequence_number);

// Don't forget to close!
client.close();
```

## 5. Available Services

### Streaming (Real-time)
- `subscribeCheckpoints()` - Live checkpoint updates
- `subscribeTransactions()` - Live transaction updates
- `subscribeEvents()` - Live event updates

### Historical Data
- `getCheckpoint()` - Get specific checkpoint
- `getTransaction()` - Get transaction by digest

### State Queries
- `listOwnedObjects()` - List objects owned by address
- `getCoinInfo()` - Get coin metadata

## 6. Field Masks

Optimize by requesting only needed fields:

```typescript
const checkpoint = await client.getCheckpoint('123456', undefined, {
  paths: [
    'sequence_number',
    'digest',
    'summary.timestamp',
    'summary.epoch'
  ]
});
```

## Common Field Paths

**Checkpoints:**
- `sequence_number` - Checkpoint number
- `digest` - Hash
- `summary.timestamp` - Block time
- `summary.epoch` - Epoch number
- `transactions` - Transaction list

**Transactions:**
- `digest` - Transaction hash
- `effects.status` - Success/failure
- `effects.gas_used` - Gas consumed
- `events` - Emitted events

**Objects:**
- `object_id` - Object ID
- `type` - Object type
- `owner` - Owner address
- `version` - Object version

## Next Steps

1. Read the full [README.md](./README.md)
2. Check out [SETUP_GUIDE.md](./SETUP_GUIDE.md) for detailed integration
3. Browse example files in `examples/`
4. Build your own application!

## Need Help?

- Check [README.md](./README.md#troubleshooting) troubleshooting section
- Review example files in `examples/`
- See [Sui gRPC docs](https://docs.sui.io/references/sui-api/grpc-api)

## Connection Info

```
Endpoint:  slc1.rpc.mainnet.sui.mirai.cloud:443
Auth:      None required (free!)
Network:   Sui Mainnet
```

Happy coding! 🚀
