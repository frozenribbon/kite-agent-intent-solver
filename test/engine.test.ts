import assert from "assert";
import { AgentIntentSolver } from "../src/core/engine";
import { X402PaymentHandler } from "../src/x402/client";
import { X402PaymentRequirement } from "../src/types";

/**
 * End-to-end smoke tests for the Kite intent solver pipeline.
 *
 * Covers three scenarios against a mock configuration:
 * 1. Creating a pending operation through {@link AgentIntentSolver.processOperation}.
 * 2. Generating and verifying an x402 payment receipt via {@link X402PaymentHandler}.
 * 3. Processing an operation with a verified receipt and checking solver stats.
 */

/**
 * Asserts that a generated x402 receipt is consistent with the payment
 * requirement it was issued for and the expected payer.
 *
 * Specifically verifies:
 * - the receipt is bound to the configured payer address;
 * - the requirement nonce is preserved verbatim;
 * - the receipt expiry does not predate the requirement expiry.
 *
 * @param receipt - Receipt produced by {@link X402PaymentHandler.generateReceipt}.
 * @param requirement - Original x402 payment requirement the receipt responds to.
 * @param payer - Expected payer address, typically the solver account address.
 */
function assertReceiptMatchesRequirement(
  receipt: ReturnType<X402PaymentHandler["generateReceipt"]>,
  requirement: X402PaymentRequirement,
  payer: string,
): void {
  assert.strictEqual(receipt.payer, payer, "receipt must bind to the configured payer address");
  assert.strictEqual(receipt.nonce, requirement.nonce, "receipt must preserve the requirement nonce");
  assert.ok(receipt.expiry >= requirement.expiry, "receipt expiry must not predate the requirement expiry");
}

function runTests() {
  console.log("Running test suite for kite-agent-intent-solver...");

  const config = {
    agentId: "test-agent-001",
    accountAddress: "0x1111111111111111111111111111111111111111",
    rpcEndpoint: "https://rpc-testnet.gokite.ai",
    settlementThreshold: 1000000n,
    timeoutMs: 5000,
  };

  const engine = new AgentIntentSolver(config, "mock-private-key-12345");
  engine.initialize();

  // Test 1: Operation processing
  // An unverified operation should be persisted as PENDING with a generated op_ id.
  const op = engine.processOperation({ action: "test_inference", query: "kite-protocol" });
  assert.strictEqual(op.status, "PENDING");
  assert.ok(op.id.startsWith("op_"));

  // Test 2: x402 receipt generation & verification
  // Build a payment requirement and confirm the handler issues a receipt that
  // binds to the configured payer address and validates against the requirement.
  const handler = new X402PaymentHandler("test-key", config.accountAddress);
  const requirement: X402PaymentRequirement = {
    scheme: "x402",
    network: "kite-testnet",
    chainId: 2368,
    payee: "0x2222222222222222222222222222222222222222",
    amount: 500000n,
    tokenAddress: "0x0000000000000000000000000000000000000000",
    nonce: "nonce-9988",
    expiry: Date.now() + 60000,
  };

  const receipt = handler.generateReceipt(requirement);
  assertReceiptMatchesRequirement(receipt, requirement, config.accountAddress);
  assert.ok(handler.verifyReceipt(receipt, requirement));

  // Test 3: Verified operation processing
  // Supplying a valid receipt should transition the operation to VERIFIED and
  // be reflected in the solver's aggregate stats.
  const verifiedOp = engine.processOperation({ action: "paid_execution" }, receipt);
  assert.strictEqual(verifiedOp.status, "VERIFIED");

  const stats = engine.getStats();
  assert.strictEqual(stats.totalRecords, 2);
  assert.strictEqual(stats.verifiedCount, 1);

  console.log("✅ All kite-agent-intent-solver test assertions passed successfully!");
}

runTests();
