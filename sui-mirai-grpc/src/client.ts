/**
 * Sui gRPC Client for Mirai Cloud
 * Free, no-authentication Sui blockchain access
 */

import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import * as path from 'path';

// Sui gRPC Endpoints
// Official Sui testnet - Free, no auth, rate-limited (100 req/30s)
export const SUI_TESTNET_GRPC = 'fullnode.testnet.sui.io:443';
export const SUI_MAINNET_GRPC = 'fullnode.mainnet.sui.io:443';

// Mirai Cloud endpoints - Requires Tailscale VPN
export const MIRAI_CLOUD_MAINNET = 'slc1.rpc.mainnet.sui.mirai.cloud:443';
export const MIRAI_CLOUD_TESTNET = 'slc1.rpc.testnet.sui.mirai.cloud:443';

// Default to official Sui testnet (publicly accessible)
export const DEFAULT_ENDPOINT = SUI_TESTNET_GRPC;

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

/**
 * Sui gRPC Client for Mirai Cloud
 */
export class SuiGrpcClient {
  private ledgerService: any;
  private stateService: any;
  private subscriptionService: any;
  private credentials: grpc.ChannelCredentials;
  private metadata: grpc.Metadata;

  /**
   * Create a new Sui gRPC client
   * @param endpoint - gRPC endpoint (default: Official Sui Testnet)
   */
  constructor(endpoint: string = DEFAULT_ENDPOINT) {
    // Create SSL credentials for secure connection
    this.credentials = grpc.credentials.createSsl();

    // Create empty metadata (no auth token needed for Mirai Cloud)
    this.metadata = new grpc.Metadata();

    // Load and initialize services
    this.ledgerService = this.loadService(LEDGER_SERVICE_PROTO, 'sui.rpc.v2.LedgerService', endpoint);
    this.stateService = this.loadService(STATE_SERVICE_PROTO, 'sui.rpc.v2.StateService', endpoint);
    this.subscriptionService = this.loadService(SUBSCRIPTION_SERVICE_PROTO, 'sui.rpc.v2.SubscriptionService', endpoint);
  }

  /**
   * Load a gRPC service from proto file
   */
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
   * Returns a stream that emits checkpoint updates in real-time
   *
   * @param readMask - Optional field mask to specify which fields to retrieve
   * @example
   * const stream = client.subscribeCheckpoints({
   *   paths: ['sequence_number', 'digest', 'summary.timestamp']
   * });
   */
  subscribeCheckpoints(readMask?: { paths: string[] }): grpc.ClientReadableStream<any> {
    const request: any = {};
    if (readMask) {
      request.read_mask = readMask;
    }
    return this.subscriptionService.SubscribeCheckpoints(request, this.metadata);
  }

  /**
   * Get checkpoint by sequence number or digest
   *
   * @param sequenceNumber - Checkpoint sequence number (optional)
   * @param digest - Checkpoint digest (optional)
   * @param readMask - Optional field mask to specify which fields to retrieve
   * @example
   * const checkpoint = await client.getCheckpoint('222818464', undefined, {
   *   paths: ['sequence_number', 'digest', 'summary']
   * });
   */
  async getCheckpoint(
    sequenceNumber?: string,
    digest?: string,
    readMask?: { paths: string[] }
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const request: any = {};
      if (sequenceNumber) request.sequence_number = sequenceNumber;
      if (digest) request.digest = digest;
      if (readMask) request.read_mask = readMask;

      this.ledgerService.GetCheckpoint(request, this.metadata, (err: any, response: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      });
    });
  }

  /**
   * Get transaction details by digest
   *
   * @param digest - Transaction digest in Base58 format
   * @param readMask - Optional field mask to specify which fields to retrieve
   * @example
   * const tx = await client.getTransaction('ABC123...', {
   *   paths: ['digest', 'effects', 'events']
   * });
   */
  async getTransaction(digest: string, readMask?: { paths: string[] }): Promise<any> {
    return new Promise((resolve, reject) => {
      const request: any = { digest };
      if (readMask) {
        request.read_mask = readMask;
      }

      this.ledgerService.GetTransaction(request, this.metadata, (err: any, response: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      });
    });
  }

  /**
   * List objects owned by an address
   *
   * @param owner - Sui address
   * @param pageSize - Number of objects per page (optional)
   * @param pageToken - Pagination token (optional)
   * @example
   * const result = await client.listOwnedObjects('0x1234...', 10);
   */
  async listOwnedObjects(
    owner: string,
    pageSize?: number,
    pageToken?: string
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const request: any = { owner };
      if (pageSize) request.page_size = pageSize;
      if (pageToken) request.page_token = pageToken;

      this.stateService.ListOwnedObjects(request, this.metadata, (err: any, response: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      });
    });
  }

  /**
   * Get coin information by coin type
   *
   * @param coinType - Coin type string (e.g., '0x2::sui::SUI')
   * @example
   * const coinInfo = await client.getCoinInfo('0x2::sui::SUI');
   */
  async getCoinInfo(coinType: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const request = { coin_type: coinType };

      this.stateService.GetCoinInfo(request, this.metadata, (err: any, response: any) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      });
    });
  }

  /**
   * Close all service connections
   */
  close(): void {
    if (this.ledgerService) {
      grpc.closeClient(this.ledgerService);
    }
    if (this.stateService) {
      grpc.closeClient(this.stateService);
    }
    if (this.subscriptionService) {
      grpc.closeClient(this.subscriptionService);
    }
  }
}
