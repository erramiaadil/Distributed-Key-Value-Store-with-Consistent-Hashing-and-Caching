const Cache = require("./Cache");
const ConsistentHashRing = require("./ConsistentHashRing");
const StorageNode = require("./StorageNode");

/**
 * Public facade for the distributed key-value store.
 *
 * Clients interact only with put/get/delete. The facade hides the
 * details of hashing, node selection, replication, cache and failures.
 */
class DistributedKVStore {
  constructor({
    virtualNodes = 50,
    replicaCount = 2,
    cacheTtlMs = 5000,
    cacheMaxSize = 100,
  } = {}) {
    this.ring = new ConsistentHashRing(virtualNodes);
    this.nodes = new Map();
    this.replicaCount = replicaCount;
    this.cache = new Cache(cacheTtlMs, cacheMaxSize);
  }

  // Add a new physical node to the cluster.
  addNode(nodeId) {
    if (this.nodes.has(nodeId)) {
      return;
    }

    this.nodes.set(nodeId, new StorageNode(nodeId));
    this.ring.addNode(nodeId);

    // Rebalance existing keys after the topology changes.
    this.rebalance();
  }

  // Remove a node from the cluster and redistribute its data.
  removeNode(nodeId) {
    const node = this.nodes.get(nodeId);

    if (!node) {
      return;
    }

    // Capture data before removing the node from the ring.
    const entries = [...node.data.entries()];

    this.nodes.delete(nodeId);
    this.ring.removeNode(nodeId);

    for (const [key, value] of entries) {
      const targets = this.ring.getNodes(key, this.replicaCount);

      for (const targetId of targets) {
        this.nodes.get(targetId).put(key, value);
      }
    }

    this.rebalance();
  }

  // Move keys so that every key exists on its current replica nodes.
  rebalance() {
    if (this.nodes.size === 0) {
      return;
    }

    const allEntries = new Map();

    for (const node of this.nodes.values()) {
      for (const [key, value] of node.data.entries()) {
        allEntries.set(key, value);
      }
    }

    // Remove stale copies first.
    for (const node of this.nodes.values()) {
      node.data.clear();
    }

    // Place each key on the primary and replica nodes.
    for (const [key, value] of allEntries.entries()) {
      const targets = this.ring.getNodes(key, this.replicaCount);

      for (const targetId of targets) {
        this.nodes.get(targetId).put(key, value);
      }
    }
  }

  // Store a value on the primary and replica nodes.
  put(key, value) {
    const targets = this.ring.getNodes(key, this.replicaCount);

    if (targets.length === 0) {
      throw new Error("No storage nodes are available");
    }

    let stored = false;

    for (const nodeId of targets) {
      const node = this.nodes.get(nodeId);

      if (node && node.online) {
        node.put(key, value);
        stored = true;
      }
    }

    if (!stored) {
      throw new Error("No available replica for this key");
    }

    // Invalidate a possibly stale cache entry.
    this.cache.delete(key);

    return {
      key,
      storedOn: targets.filter((nodeId) => this.nodes.get(nodeId).online),
    };
  }

  // Read a value from cache first, then from the primary/replicas.
  get(key) {
    const cached = this.cache.get(key);

    if (cached !== undefined) {
      return {
        value: cached,
        source: "cache",
      };
    }

    const targets = this.ring.getNodes(key, this.replicaCount);

    for (const nodeId of targets) {
      const node = this.nodes.get(nodeId);

      if (node && node.online) {
        const value = node.get(key);

        if (value !== undefined) {
          this.cache.set(key, value);

          return {
            value,
            source: nodeId,
          };
        }
      }
    }

    return {
      value: null,
      source: null,
    };
  }

  // Delete a key from all available replicas.
  delete(key) {
    const targets = this.ring.getNodes(key, this.replicaCount);
    let deleted = false;

    for (const nodeId of targets) {
      const node = this.nodes.get(nodeId);

      if (node && node.online) {
        deleted = node.delete(key) || deleted;
      }
    }

    this.cache.delete(key);

    return deleted;
  }

  // Simulate a node failure.
  failNode(nodeId) {
    const node = this.nodes.get(nodeId);

    if (!node) {
      throw new Error(`Unknown node: ${nodeId}`);
    }

    node.fail();
  }

  // Recover a failed node.
  recoverNode(nodeId) {
    const node = this.nodes.get(nodeId);

    if (!node) {
      throw new Error(`Unknown node: ${nodeId}`);
    }

    node.recover();
  }

  // Return which node currently owns a key without exposing it to clients.
  locate(key) {
    return {
      primary: this.ring.getNode(key),
      replicas: this.ring.getNodes(key, this.replicaCount),
    };
  }

  // Count how many keys each physical node currently stores.
  getNodeStats() {
    const stats = {};

    for (const [nodeId, node] of this.nodes.entries()) {
      stats[nodeId] = {
        online: node.online,
        keys: node.size(),
      };
    }

    return stats;
  }

  // Return all physical node IDs.
  getNodeIds() {
    return [...this.nodes.keys()];
  }

  // Return the unique keys currently represented in the cluster.
  getAllKeys() {
    const keys = new Set();

    for (const node of this.nodes.values()) {
      for (const key of node.keys()) {
        keys.add(key);
      }
    }

    return [...keys].sort();
  }

  // Measure primary ownership before/after a topology change.
  getPrimaryMap(keys) {
    return Object.fromEntries(keys.map((key) => [key, this.ring.getNode(key)]));
  }
}

module.exports = DistributedKVStore;
