/**
 * Core Type Definitions for kite-agent-intent-solver
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

export interface X402PaymentRequirement {
  scheme: "x402";
  network: "kite-testnet" | "kite-mainnet";
  chainId: number; // 2368 for Kite Testnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export interface ExecutionRecord {
  id: string;
  status: "PENDING" | "VERIFIED" | "FAILED";
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

/**
 * Returns true when an x402 payment requirement is no longer usable.
 * Requirements are considered expired at or past their `expiry` timestamp.
 */
export function isX402RequirementExpired(
  requirement: X402PaymentRequirement,
  nowMs: number = Date.now()
): boolean {
  return nowMs >= requirement.expiry;
}

/**
 * Validates that an x402 payment requirement is well-formed before use.
 * Throws when the expiry window is invalid or the nonce is empty.
 */
export function assertValidX402Requirement(
  requirement: X402PaymentRequirement
): void {
  if (!Number.isFinite(requirement.expiry) || requirement.expiry <= 0) {
    throw new Error("Invalid x402 requirement: expiry must be a positive timestamp");
  }
  if (requirement.nonce.trim().length === 0) {
    throw new Error("Invalid x402 requirement: nonce must not be empty");
  }
}
