/**
 * Sui Smart Contract Configuration
 * Deployed to Sui Testnet
 */

export const CONTRACT_CONFIG = {
  // Network configuration
  NETWORK: 'testnet' as const,

  // Package ID - main contract package
  PACKAGE_ID: '0x9911f3e898b2f9d094d396fe425fa9050999f812f4cb228b225217bc6ea27e28',

  // Shared Objects
  GAME_STATS_ID: '0x7ba0f05517dfc5f24417b0c124a0b02024d219ca786cc98482ab044bf210a039',
  LEADERBOARD_ID: '0xea6c093929d0b13286649c9fcc473f543be7a50c2958c94dbb40f10b9a598f43',

  // System Objects
  CLOCK_ID: '0x6', // Sui clock object

  // Gas configuration
  GAME_GAS_AMOUNT: 100_000_000, // 0.1 SUI for delegator

  // RPC endpoints
  RPC_ENDPOINTS: {
    testnet: 'https://fullnode.testnet.sui.io:443',
    mainnet: 'https://fullnode.mainnet.sui.io:443',
  },

  // Explorer URLs
  EXPLORER_URLS: {
    testnet: 'https://suiscan.xyz/testnet',
    mainnet: 'https://suiscan.xyz/mainnet',
  },

} as const;

// Contract function targets
export const CONTRACT_FUNCTIONS = {
  START_GAME: `${CONTRACT_CONFIG.PACKAGE_ID}::crossy_contracts::start_game`,
  END_GAME: `${CONTRACT_CONFIG.PACKAGE_ID}::crossy_contracts::end_game`,
  GET_PLAYER_STATS: `${CONTRACT_CONFIG.PACKAGE_ID}::crossy_contracts::get_player_stats`,
  GET_GLOBAL_STATS: `${CONTRACT_CONFIG.PACKAGE_ID}::crossy_contracts::get_global_stats`,
  SUBMIT_SCORE: `${CONTRACT_CONFIG.PACKAGE_ID}::leaderboard::submit_score`,
} as const;

// Helper function to get explorer URL for transaction
export function getExplorerUrl(digest: string, network: 'testnet' | 'mainnet' = 'testnet'): string {
  return `${CONTRACT_CONFIG.EXPLORER_URLS[network]}/tx/${digest}`;
}

// Helper function to get explorer URL for address
export function getAddressExplorerUrl(address: string, network: 'testnet' | 'mainnet' = 'testnet'): string {
  return `${CONTRACT_CONFIG.EXPLORER_URLS[network]}/account/${address}`;
}

// Helper function to get explorer URL for object
export function getObjectExplorerUrl(objectId: string, network: 'testnet' | 'mainnet' = 'testnet'): string {
  return `${CONTRACT_CONFIG.EXPLORER_URLS[network]}/object/${objectId}`;
}
