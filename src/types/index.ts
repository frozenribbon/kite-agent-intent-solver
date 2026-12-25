/**
 * Core Type Definitions for kite-agent-intent-solver
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

/**
 * Payment requirement advertised by an x402-enabled resource.
 *
 * A requirement describes what a payer must settle on-chain before the
 * resource will serve the requested content. It is only usable while
 * `now < expiry`; see {@link isX402RequirementExpired}.
 */
export interface X402PaymentRequirement {
  /** Payment scheme identifier; always `"x402"` for this protocol. */
  scheme: "x402";
  /** Human-readable Kite network name corresponding to `chainId`. */
  network: "kite-testnet" | "kite-mainnet";
  /** EIP-155 chain id of the settlement network (2368 for Kite Testnet). */
  chainId: number; // 2368 for Kite Testnet
  /** Address that receives the settlement payment. */
  payee: string;
  /** Amount to settle, in the smallest unit of `tokenAddress` (e.g. wei). */
  amount: bigint;
  /** ERC-20 token contract used for settlement. */
  tokenAddress: string;
  /** Unique nonce preventing replay of the same requirement. Must be non-empty. */
  nonce: string;
  /** Unix timestamp in milliseconds after which the requirement is unusable. */
  expiry: number;
}

/**
 * Proof of an x402 settlement, produced after a payment has been submitted.
 *
 * Receipts are attached to {@link ExecutionRecord} entries once a payment
 * has been observed on-chain.
 */
export interface X402Receipt {
  /** Unique identifier of the settlement receipt. */
  receiptId: string;
  /** Address that paid the requirement. */
  payer: string;
  /** Address that received the payment. */
  payee: string;
  /** Settled amount, in the smallest unit of the settlement token. */
  amount: bigint;
  /** Signature authorizing the settlement, encoded per protocol spec. */
  signature: string;
  /** Unix timestamp in milliseconds when the receipt was created. */
  timestamp: number;
  /** Block number containing the settlement, when known. */
  blockNumber?: number;
}

/**
 * Runtime configuration for a single Kite agent.
 */
export interface AgentConfig {
  /** Stable identifier of the agent. */
  agentId: string;
  /** On-chain address the agent uses to sign and settle payments. */
  accountAddress: string;
  /** JSON-RPC endpoint used to read chain state and submit settlements. */
  rpcEndpoint: string;
  /** Minimum amount (in smallest token units) that triggers settlement. */
  settlementThreshold: bigint;
  /** Maximum time in milliseconds to wait for an operation before timing out. */
  timeoutMs: number;
}

/**
 * Record of a single intent execution attempt and its verification outcome.
 */
export interface ExecutionRecord {
  /** Unique identifier of the execution attempt. */
  id: string;
  /** Lifecycle status of the execution. */
  status: "PENDING" | "VERIFIED" | "FAILED";
  /** Unix timestamp in milliseconds when the record was created. */
  timestamp: number;
  /** Digest of the executed payload, used for integrity verification. */
  payloadDigest: string;
  /** Settlement receipt, present once payment has been observed. */
  receipt?: X402Receipt;
}

/**
 * Returns true when an x402 payment requirement is no longer usable.
 * Requirements are considered expired at or past their `expiry` timestamp.
 *
 * @param requirement - The requirement to check.
 * @param nowMs - Current time in milliseconds since the Unix epoch.
 *                Defaults to `Date.now()`.
 * @returns `true` if `nowMs >= requirement.expiry`, otherwise `false`.
 */
export function isX402RequirementExpired(
  requirement: X402PaymentRequirement,
  nowMs: number = Date.now()
): boolean {
  return nowMs >= requirement.expiry;
}

/**
 * Validates that an x402 payment requirement is well-formed before use.
 *
 * Throws when the expiry window is invalid (non-finite or non-positive) or
 * the nonce is empty or whitespace-only.
 *
 * @param requirement - The requirement to validate.
 * @throws {Error} If `expiry` is not a positive finite timestamp.
 * @throws {Error} If `nonce` is empty after trimming.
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
