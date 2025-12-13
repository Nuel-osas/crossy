/**
 * Sui Smart Contract Configuration
 * Deployed to Sui Testnet
 */

export const CONTRACT_CONFIG = {
  // Network configuration
  NETWORK: 'testnet' as const,

  // Package ID - main contract package
  PACKAGE_ID: '0xc22d4ea5d013b142195940c0a46001d3e2525f58009147488f02a1b1c8e6db7c',

  // Shared Objects
  GAME_STATS_ID: '0x900e7b1986db25f54167ad1d57e96022f75636c0f28df2a135e358bedb634013',
  LEADERBOARD_ID: '0xa5816679cbbede52ed1d1df13dd51c9927e6179c58de63ce06a845127769c9a7',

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
  RECORD_MOVE: `${CONTRACT_CONFIG.PACKAGE_ID}::crossy_contracts::record_move`,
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
