/**
 * Sui Smart Contract Configuration
 * Deployed to Sui Testnet
 */

export const CONTRACT_CONFIG = {
  // Network configuration
  NETWORK: 'testnet' as const,

  // Package ID - main contract package
  PACKAGE_ID: '0x67aa95b6ed25c50bf667ebbd638809883df56b79b35998bcda43247e12b93941',

  // Shared Objects
  GAME_STATS_ID: '0xcc8c96ac2fdcf6e8cbc21f8124e81ade5c50df8b1effd4133f77be75741447d9',
  LEADERBOARD_ID: '0xb618cc1325523965165307886b39fbdce771d2ec16149504feab802040d947ab',

  // System Objects
  CLOCK_ID: '0x6', // Sui clock object

  // Gas configuration
  GAME_GAS_AMOUNT: 500_000_000, // 0.5 SUI for delegator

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

// Move direction constants (must match contract)
export const MOVE_DIRECTIONS = {
  UP: 0,
  DOWN: 1,
  LEFT: 2,
  RIGHT: 3,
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
