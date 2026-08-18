# Consistent Hashing Distributed Key-Value Store

A Node.js simulation of a distributed key-value storage system using:

- Consistent hashing
- Virtual nodes
- Dynamic node join/leave
- Minimal key movement when topology changes
- TTL-based caching
- Node failure simulation
- Limited availability through replica fallback
- Transparency: clients use keys without knowing which node stores them

## Project structure

```text
consistent-hashing-kv-store/
├── data/
│   └── sample-data.json
├── src/
│   ├── Cache.js
│   ├── ConsistentHashRing.js
│   ├── DistributedKVStore.js
│   ├── StorageNode.js
│   └── index.js
├── .gitignore
├── package.json
└── README.md
```

## Run

No external npm packages are required.

```bash
npm start
```

The demo will:

1. Create a cluster with three nodes.
2. Insert the six requested sample users.
3. Read users through the transparent store API.
4. Demonstrate cache hits.
5. Add a node and measure key movement.
6. Simulate a node failure and retrieve data through a replica.
7. Remove a node and show redistribution.
8. Print the final cluster state.

## Main concepts

### Consistent hashing

Keys and node positions are hashed onto the same circular hash ring. A key is assigned to the first node encountered clockwise from the key's hash position.

Virtual nodes are used so that each physical node owns multiple positions on the ring. This produces a more balanced distribution.

### Node join / leave

When a node joins, only the keys whose hash positions fall into the new node's range need to move.

When a node leaves, its ranges are reassigned to the next available nodes.

The demo reports how many keys changed their primary owner.

### Replication and failures

Each key is stored on a primary node and additional replica nodes.

If the primary node is down, reads can fall back to an available replica. This demonstrates limited availability rather than pretending that a failed node is still available.

### Cache

The store contains a small TTL cache. Successful reads are cached for a short period.

Repeated reads can therefore be served without accessing the storage node.

### Transparency

The public API is:

```js
store.put(key, value)
store.get(key)
store.delete(key)
```

The caller does not need to know which node owns a key.

## Sample data

```json
{
  "user:101": { "name": "Alice" },
  "user:102": { "name": "Bob" },
  "user:103": { "name": "Charlie" },
  "user:104": { "name": "Diana" },
  "user:105": { "name": "Eve" },
  "user:106": { "name": "Frank" }
}
```

## Important note

This is an educational simulation. It models the main distributed-system ideas in one Node.js process rather than creating real networked machines. The storage nodes are represented as in-memory objects.
