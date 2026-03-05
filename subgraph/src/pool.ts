/**
 * Atlas Subgraph - Pool Event Handlers
 *
 * Handles Deposit and Withdrawal events from PoolLogic contracts.
 */

import { BigInt, BigDecimal, Address } from "@graphprotocol/graph-ts";
import { Deposit as DepositEvent, Withdrawal as WithdrawalEvent } from "../generated/templates/PoolLogic/PoolLogic";
import { Pool, Deposit, Withdrawal, User, PoolDailySnapshot, Protocol } from "../generated/schema";

const PROTOCOL_ID = "atlas-base";
const ZERO_BD = BigDecimal.fromString("0");
const ZERO_BI = BigInt.fromI32(0);
const SECONDS_PER_DAY = 86400;

function getOrCreateUser(address: Address, timestamp: BigInt): User {
  let id = address.toHexString();
  let user = User.load(id);
  if (!user) {
    user = new User(id);
    user.address = address;
    user.firstDepositAt = timestamp;
    user.totalDepositsUSD = ZERO_BD;
    user.totalWithdrawalsUSD = ZERO_BD;
    user.poolCount = 0;
    user.save();

    // Update protocol depositor count
    let protocol = Protocol.load(PROTOCOL_ID);
    if (protocol) {
      protocol.totalDepositors = protocol.totalDepositors + 1;
      protocol.save();
    }
  }
  return user;
}

function getOrCreateDailySnapshot(pool: Pool, timestamp: BigInt): PoolDailySnapshot {
  let dayId = timestamp.toI32() / SECONDS_PER_DAY;
  let snapshotId = pool.id + "-" + dayId.toString();

  let snapshot = PoolDailySnapshot.load(snapshotId);
  if (!snapshot) {
    snapshot = new PoolDailySnapshot(snapshotId);
    snapshot.pool = pool.id;
    snapshot.date = dayId;
    snapshot.tvl = ZERO_BI;
    snapshot.sharePrice = ZERO_BD;
    snapshot.totalSupply = pool.totalSupply;
    snapshot.totalDeposits = ZERO_BI;
    snapshot.totalWithdrawals = ZERO_BI;
    snapshot.depositorCount = pool.depositorCount;
    snapshot.timestamp = timestamp;
  }
  return snapshot;
}

export function handleDeposit(event: DepositEvent): void {
  let poolAddress = event.params.fundAddress;
  let pool = Pool.load(poolAddress.toHexString());
  if (!pool) return;

  // Get or create user first
  let user = getOrCreateUser(event.params.investor, event.params.time);

  // Create Deposit entity
  let depositId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let deposit = new Deposit(depositId);
  deposit.pool = pool.id;
  deposit.user = user.id;
  deposit.userAddress = event.params.investor;
  deposit.assetDeposited = event.params.assetDeposited;
  deposit.amountDeposited = event.params.amountDeposited;
  deposit.valueDeposited = event.params.valueDeposited;
  deposit.sharesReceived = event.params.fundTokensReceived;
  deposit.timestamp = event.params.time;
  deposit.blockNumber = event.block.number;
  deposit.txHash = event.transaction.hash;
  deposit.save();

  // Update Pool stats
  pool.totalSupply = event.params.totalSupply;
  let valueUSD = event.params.valueDeposited.toBigDecimal().div(BigDecimal.fromString("1e18"));
  pool.totalDepositsUSD = pool.totalDepositsUSD.plus(valueUSD);
  pool.save();

  // Update User stats (user already created above)
  user.totalDepositsUSD = user.totalDepositsUSD.plus(valueUSD);
  user.save();

  // Update daily snapshot
  let snapshot = getOrCreateDailySnapshot(pool, event.params.time);
  snapshot.totalDeposits = snapshot.totalDeposits.plus(event.params.valueDeposited);
  snapshot.totalSupply = event.params.totalSupply;
  snapshot.tvl = event.params.fundValue;
  if (event.params.totalSupply.gt(ZERO_BI)) {
    snapshot.sharePrice = event.params.fundValue.toBigDecimal().div(event.params.totalSupply.toBigDecimal());
  }
  snapshot.save();

  // Update Protocol stats
  let protocol = Protocol.load(PROTOCOL_ID);
  if (protocol) {
    protocol.totalDepositsUSD = protocol.totalDepositsUSD.plus(valueUSD);
    protocol.lastUpdated = event.block.timestamp;
    protocol.save();
  }
}

export function handleWithdrawal(event: WithdrawalEvent): void {
  let poolAddress = event.params.fundAddress;
  let pool = Pool.load(poolAddress.toHexString());
  if (!pool) return;

  // Get or create user first (user should exist from deposit, but handle edge case)
  let user = getOrCreateUser(event.params.investor, event.params.time);

  // Create Withdrawal entity
  let withdrawalId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let withdrawal = new Withdrawal(withdrawalId);
  withdrawal.pool = pool.id;
  withdrawal.user = user.id;
  withdrawal.userAddress = event.params.investor;
  withdrawal.sharesWithdrawn = event.params.fundTokensWithdrawn;
  withdrawal.valueWithdrawn = event.params.valueWithdrawn;
  withdrawal.timestamp = event.params.time;
  withdrawal.blockNumber = event.block.number;
  withdrawal.txHash = event.transaction.hash;
  withdrawal.save();

  // Update Pool stats
  pool.totalSupply = event.params.totalSupply;
  let valueUSD = event.params.valueWithdrawn.toBigDecimal().div(BigDecimal.fromString("1e18"));
  pool.totalWithdrawalsUSD = pool.totalWithdrawalsUSD.plus(valueUSD);
  pool.save();

  // Update User stats
  user.totalWithdrawalsUSD = user.totalWithdrawalsUSD.plus(valueUSD);
  user.save();

  // Update daily snapshot
  let snapshot = getOrCreateDailySnapshot(pool, event.params.time);
  snapshot.totalWithdrawals = snapshot.totalWithdrawals.plus(event.params.valueWithdrawn);
  snapshot.totalSupply = event.params.totalSupply;
  snapshot.tvl = event.params.fundValue;
  if (event.params.totalSupply.gt(ZERO_BI)) {
    snapshot.sharePrice = event.params.fundValue.toBigDecimal().div(event.params.totalSupply.toBigDecimal());
  }
  snapshot.save();

  // Update Protocol stats
  let protocol = Protocol.load(PROTOCOL_ID);
  if (protocol) {
    protocol.totalWithdrawalsUSD = protocol.totalWithdrawalsUSD.plus(valueUSD);
    protocol.lastUpdated = event.block.timestamp;
    protocol.save();
  }
}
