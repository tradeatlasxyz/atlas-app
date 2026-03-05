# Atlas Subgraph

This subgraph indexes Atlas vault data on Base network for fast querying via GraphQL.

## Status

**Optional** - This subgraph is not required for launch. The event-based indexer in the API routes is sufficient for initial deployment.

## Prerequisites

1. Install The Graph CLI:
   ```bash
   npm install -g @graphprotocol/graph-cli
   ```

2. Create an account at [The Graph Studio](https://thegraph.com/studio/)

## Setup

1. Install dependencies:
   ```bash
   cd subgraph
   npm install
   ```

2. Update `subgraph.yaml` with your deployed contract addresses:
   - Update `address` under `dataSources[0].source` with your PoolFactory address
   - Update `startBlock` to the block where your factory was deployed

3. Generate types:
   ```bash
   npm run codegen
   ```

4. Build the subgraph:
   ```bash
   npm run build
   ```

## Deployment

### The Graph Studio (Recommended)

1. Create a new subgraph at [The Graph Studio](https://thegraph.com/studio/)
2. Authenticate:
   ```bash
   graph auth --studio <your-deploy-key>
   ```
3. Deploy:
   ```bash
   npm run deploy:studio
   ```

### Local Development

1. Run a local Graph Node (requires Docker):
   ```bash
   docker-compose up
   ```

2. Create and deploy:
   ```bash
   npm run create:local
   npm run deploy:local
   ```

## Querying

Once deployed, you can query the subgraph via GraphQL:

```graphql
# Get all pools
{
  pools(first: 10, orderBy: createdAt, orderDirection: desc) {
    id
    name
    manager
    totalSupply
    totalDepositsUSD
    depositorCount
  }
}

# Get pool daily snapshots
{
  poolDailySnapshots(
    first: 30
    where: { pool: "0x..." }
    orderBy: date
    orderDirection: desc
  ) {
    date
    tvl
    sharePrice
    totalDeposits
    totalWithdrawals
  }
}

# Get user deposits
{
  user(id: "0x...") {
    totalDepositsUSD
    totalWithdrawalsUSD
    deposits(first: 10, orderBy: timestamp, orderDirection: desc) {
      pool {
        name
      }
      valueDeposited
      timestamp
    }
  }
}

# Get protocol stats
{
  protocol(id: "<protocol-id>") {
    totalPools
    totalDepositors
    totalTVL
    totalDepositsUSD
  }
}
```

## Schema

See `schema.graphql` for the full entity definitions:

- **Pool**: Vault entity with aggregated stats
- **Deposit**: Individual deposit events
- **Withdrawal**: Individual withdrawal events
- **User**: Depositor entity with activity history
- **PoolDailySnapshot**: Daily TVL and price snapshots
- **Protocol**: Global protocol statistics
- **Manager**: Vault manager entity

## Cost Considerations

- **The Graph Studio**: Requires GRT tokens for queries on the decentralized network
- **Self-hosted**: Free but requires infrastructure maintenance
- **Hosted Service**: Being deprecated, use Studio instead

For Atlas's initial launch, the event-based indexer in the API is recommended. Migrate to the subgraph when you need:
- Historical price charts
- Complex cross-pool analytics
- Sub-second query latency
