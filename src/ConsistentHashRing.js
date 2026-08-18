const crypto = require("crypto");

/**
 * Consistent hash ring.
 *
 * Physical nodes are represented by multiple virtual nodes. This makes
 * the key distribution more balanced and reduces large ownership ranges.
 */
class ConsistentHashRing {
  constructor(virtualNodes = 50) {
    this.virtualNodes = virtualNodes;
    this.ring = new Map();
    this.sortedHashes = [];
    this.nodes = new Set();
  }

  // Convert any string into a deterministic unsigned 32-bit hash.
  hash(value) {
    const digest = crypto.createHash("sha1").update(value).digest();
    return digest.readUInt32BE(0);
  }

  // Add a physical node and all of its virtual positions.
  addNode(nodeId) {
    if (this.nodes.has(nodeId)) {
      return;
    }

    this.nodes.add(nodeId);

    for (let i = 0; i < this.virtualNodes; i += 1) {
      const hash = this.hash(`${nodeId}#${i}`);

      // Resolve an extremely unlikely hash collision deterministically.
      let finalHash = hash;
      while (this.ring.has(finalHash)) {
        finalHash = (finalHash + 1) >>> 0;
      }

      this.ring.set(finalHash, nodeId);
      this.sortedHashes.push(finalHash);
    }

    this.sortedHashes.sort((a, b) => a - b);
  }

  // Remove a physical node and all virtual positions belonging to it.
  removeNode(nodeId) {
    if (!this.nodes.has(nodeId)) {
      return;
    }

    for (let i = 0; i < this.virtualNodes; i += 1) {
      const hash = this.hash(`${nodeId}#${i}`);
      let finalHash = hash;

      // The collision resolver used during insertion is reproduced here.
      while (this.ring.has(finalHash) && this.ring.get(finalHash) !== nodeId) {
        finalHash = (finalHash + 1) >>> 0;
      }

      this.ring.delete(finalHash);
    }

    this.nodes.delete(nodeId);
    this.sortedHashes = [...this.ring.keys()].sort((a, b) => a - b);
  }

  // Return the primary node responsible for a key.
  getNode(key) {
    if (this.nodes.size === 0) {
      return null;
    }

    const keyHash = this.hash(key);

    // Find the first ring position clockwise from the key.
    let low = 0;
    let high = this.sortedHashes.length - 1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);

      if (this.sortedHashes[mid] >= keyHash) {
        high = mid - 1;
      } else {
        low = mid + 1;
      }
    }

    const index = low % this.sortedHashes.length;
    return this.ring.get(this.sortedHashes[index]);
  }

  // Return the primary node plus distinct successors as replicas.
  getNodes(key, count = 3) {
    if (this.nodes.size === 0) {
      return [];
    }

    const keyHash = this.hash(key);
    const result = [];
    const seen = new Set();

    let low = 0;
    let high = this.sortedHashes.length - 1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);

      if (this.sortedHashes[mid] >= keyHash) {
        high = mid - 1;
      } else {
        low = mid + 1;
      }
    }

    const start = low % this.sortedHashes.length;

    // Walk around the ring until enough distinct physical nodes are found.
    for (let offset = 0; offset < this.sortedHashes.length; offset += 1) {
      const index = (start + offset) % this.sortedHashes.length;
      const nodeId = this.ring.get(this.sortedHashes[index]);

      if (!seen.has(nodeId)) {
        seen.add(nodeId);
        result.push(nodeId);
      }

      if (result.length >= Math.min(count, this.nodes.size)) {
        break;
      }
    }

    return result;
  }

  getDistribution(keys) {
    const distribution = {};

    for (const nodeId of this.nodes) {
      distribution[nodeId] = [];
    }

    for (const key of keys) {
      const nodeId = this.getNode(key);
      if (nodeId) {
        distribution[nodeId].push(key);
      }
    }

    return distribution;
  }
}

module.exports = ConsistentHashRing;
