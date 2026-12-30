import { createDAppKit } from "@mysten/dapp-kit-react";
import { SuiGrpcClient } from "@mysten/sui/grpc";

import { CONTRACT_CONFIG } from "./contracts";

// Sui's public fullnodes no longer answer JSON-RPC, so everything goes over gRPC.
export const dAppKit = createDAppKit({
  networks: [CONTRACT_CONFIG.NETWORK],
  createClient: (network) =>
    new SuiGrpcClient({ network, baseUrl: CONTRACT_CONFIG.GRPC_URL }),
});

declare module "@mysten/dapp-kit-react" {
  interface Register {
    dAppKit: typeof dAppKit;
  }
}
