import crypto from "crypto";
import { AgentConfig, ExecutionRecord, X402Receipt } from "../types";
import { X402PaymentHandler } from "../x402/client";

/**
 * AgentIntentSolver
 * ERC-7683 Cross-Chain Intent Auction Solver and Execution Pipeline for Kite Agents
 */
export class AgentIntentSolver {
  private readonly config: AgentConfig;
  private readonly records: Map<string, ExecutionRecord> = new Map();
  private readonly paymentHandler: X402PaymentHandler;

  constructor(config: AgentConfig, privateKey: string) {
    this.config = config;
    this.paymentHandler = new X402PaymentHandler(privateKey, config.accountAddress);
  }

  public initialize(): void {
    console.log(`[AgentIntentSolver] Initialized for agent ${this.config.agentId} on Kite Network (chainId: 2368)`);
  }

  public processOperation(payload: Record<string, unknown>, receipt?: X402Receipt): ExecutionRecord {
    const id = `op_${crypto.randomBytes(8).toString("hex")}`;
    const payloadStr = JSON.stringify(payload);
    const digest = crypto.createHash("sha256").update(payloadStr).digest("hex");

    const record: ExecutionRecord = {
      id,
      status: receipt ? "VERIFIED" : "PENDING",
      timestamp: Date.now(),
      payloadDigest: digest,
      receipt,
    };

    this.records.set(id, record);
    return record;
  }

  public getRecord(id: string): ExecutionRecord | undefined {
    return this.records.get(id);
  }

  private isVerified(record: ExecutionRecord): boolean {
    return record.status === "VERIFIED";
  }

  public getStats(): { totalRecords: number; verifiedCount: number } {
    let verified = 0;
    for (const rec of this.records.values()) {
      if (this.isVerified(rec)) verified++;
    }
    return { totalRecords: this.records.size, verifiedCount: verified };
  }
}

/**
 * Edge-case assertion: an empty payload must still produce a deterministic
 * SHA-256 digest and a PENDING record when no receipt is provided.
 */
(() => {
  const solver = new AgentIntentSolver(
    {
      agentId: "test-agent",
      accountAddress: "0x0000000000000000000000000000000000000000",
    } as AgentConfig,
    "0x" + "00".repeat(32),
  );

  const record = solver.processOperation({});
  const expectedDigest = crypto
    .createHash("sha256")
    .update(JSON.stringify({}))
    .digest("hex");

  if (record.payloadDigest !== expectedDigest) {
    throw new Error(
      `Expected empty payload digest ${expectedDigest}, got ${record.payloadDigest}`,
    );
  }
  if (record.status !== "PENDING") {
    throw new Error(`Expected PENDING status without receipt, got ${record.status}`);
  }
  if (solver.getRecord(record.id) !== record) {
    throw new Error("Expected record to be retrievable by id");
  }

  const stats = solver.getStats();
  if (stats.totalRecords !== 1 || stats.verifiedCount !== 0) {
    throw new Error(
      `Unexpected stats: totalRecords=${stats.totalRecords}, verifiedCount=${stats.verifiedCount}`,
    );
  }
})();
