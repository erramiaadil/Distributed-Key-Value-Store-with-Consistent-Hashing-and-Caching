/**
 * Represents one storage node in the simulated distributed cluster.
 */
class StorageNode {
  constructor(id) {
    this.id = id;
    this.data = new Map();
    this.online = true;
  }

  // Store or replace a value.
  put(key, value) {
    if (!this.online) {
      throw new Error(`Node ${this.id} is offline`);
    }

    this.data.set(key, value);
  }

  // Read a value from this node.
  get(key) {
    if (!this.online) {
      throw new Error(`Node ${this.id} is offline`);
    }

    return this.data.get(key);
  }

  // Delete a value from this node.
  delete(key) {
    if (!this.online) {
      throw new Error(`Node ${this.id} is offline`);
    }

    return this.data.delete(key);
  }

  // Simulate a node failure.
  fail() {
    this.online = false;
  }

  // Bring a failed node back online.
  recover() {
    this.online = true;
  }

  keys() {
    return [...this.data.keys()];
  }

  size() {
    return this.data.size;
  }
}

module.exports = StorageNode;
