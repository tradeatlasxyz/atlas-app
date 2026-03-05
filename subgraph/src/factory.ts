/**
 * Atlas Subgraph - Factory Event Handlers
 * 
 * Handles FundCreated events from the PoolFactory contract.
 */

import { BigInt, BigDecimal, Address, Bytes } from "@graphprotocol/graph-ts";
import { FundCreated } from "../generated/PoolFactory/PoolFactory";
import { Pool, Protocol, Manager } from "../generated/schema";
import { PoolLogic } from "../generated/templates";

const PROTOCOL_ID = "atlas-base";
const ZERO_BD = BigDecimal.fromString("0");
const ZERO_BI = BigInt.fromI32(0);

function getOrCreateProtocol(): Protocol {
  let protocol = Protocol.load(PROTOCOL_ID);
  if (!protocol) {
    protocol = new Protocol(PROTOCOL_ID);
    protocol.totalPools = 0;
    protocol.totalDepositors = 0;
    protocol.totalTVL = ZERO_BD;
    protocol.totalDepositsUSD = ZERO_BD;
    protocol.totalWithdrawalsUSD = ZERO_BD;
    protocol.lastUpdated = ZERO_BI;
  }
  return protocol;
}

function getOrCreateManager(address: Address): Manager {
  let id = address.toHexString();
  let manager = Manager.load(id);
  if (!manager) {
    manager = new Manager(id);
    manager.address = address;
    manager.pools = [];
    manager.totalTVL = ZERO_BD;
    manager.poolCount = 0;
    manager.firstPoolCreatedAt = ZERO_BI;
  }
  return manager;
}

export function handleFundCreated(event: FundCreated): void {
  let poolAddress = event.params.fundAddress;
  let poolId = poolAddress.toHexString();
  
  // Create Pool entity
  let pool = new Pool(poolId);
  pool.address = poolAddress;
  pool.name = event.params.fundName;
  pool.symbol = ""; // Will be populated by pool events
  pool.manager = event.params.manager;
  pool.createdAt = event.params.time;
  pool.createdAtBlock = event.block.number;
  pool.totalSupply = ZERO_BI;
  pool.totalDepositsUSD = ZERO_BD;
  pool.totalWithdrawalsUSD = ZERO_BD;
  pool.depositorCount = 0;
  pool.save();
  
  // Update Protocol stats
  let protocol = getOrCreateProtocol();
  protocol.totalPools = protocol.totalPools + 1;
  protocol.lastUpdated = event.block.timestamp;
  protocol.save();
  
  // Update Manager stats
  let manager = getOrCreateManager(event.params.manager);
  let pools = manager.pools;
  pools.push(poolId);
  manager.pools = pools;
  manager.poolCount = manager.poolCount + 1;
  if (manager.firstPoolCreatedAt.equals(ZERO_BI)) {
    manager.firstPoolCreatedAt = event.params.time;
  }
  manager.save();
  
  // Create data source for pool events
  PoolLogic.create(poolAddress);
}
