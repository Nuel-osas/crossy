import React from "react";
import { DAppKitProvider } from "@mysten/dapp-kit-react";

import { dAppKit } from "../config/dappKit";

export function SuiProviders({ children }: { children: React.ReactNode }) {
  return <DAppKitProvider dAppKit={dAppKit}>{children}</DAppKitProvider>;
}
