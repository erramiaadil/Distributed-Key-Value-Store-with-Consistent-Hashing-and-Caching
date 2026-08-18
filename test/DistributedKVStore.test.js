const test = require("node:test");
const assert = require("node:assert/strict");
const DistributedKVStore = require("../src/DistributedKVStore");

test("stores and retrieves a value transparently", () => {
  const store = new DistributedKVStore({
    virtualNodes: 20,
    replicaCount: 2,
    cacheTtlMs: 1000
  });

  store.addNode("A");
  store.addNode("B");

  store.put("user:101", { name: "Alice" });

  const result = store.get("user:101");

  assert.deepEqual(result.value, { name: "Alice" });
});

test("second read can be served by the cache", () => {
  const store = new DistributedKVStore({
    virtualNodes: 20,
    replicaCount: 2,
    cacheTtlMs: 1000
  });

  store.addNode("A");
  store.addNode("B");

  store.put("user:102", { name: "Bob" });

  const first = store.get("user:102");
  const second = store.get("user:102");

  assert.notEqual(first.source, "cache");
  assert.equal(second.source, "cache");
});

test("replica keeps reads available after primary failure", () => {
  const store = new DistributedKVStore({
    virtualNodes: 20,
    replicaCount: 2,
    cacheTtlMs: 1
  });

  store.addNode("A");
  store.addNode("B");
  store.addNode("C");

  store.put("user:103", { name: "Charlie" });

  const primary = store.locate("user:103").primary;
  store.failNode(primary);

  const result = store.get("user:103");

  assert.deepEqual(result.value, { name: "Charlie" });
  assert.notEqual(result.source, primary);
});

test("adding a node changes only part of primary ownership", () => {
  const store = new DistributedKVStore({
    virtualNodes: 100,
    replicaCount: 2
  });

  store.addNode("A");
  store.addNode("B");
  store.addNode("C");

  const keys = Array.from({ length: 100 }, (_, i) => `key:${i}`);
  for (const key of keys) {
    store.put(key, { value: key });
  }

  const before = store.getPrimaryMap(keys);

  store.addNode("D");

  const after = store.getPrimaryMap(keys);
  const moved = keys.filter((key) => before[key] !== after[key]).length;

  assert.ok(moved > 0);
  assert.ok(moved < keys.length);
});

test("deleting a key removes it from the distributed store", () => {
  const store = new DistributedKVStore({
    virtualNodes: 20,
    replicaCount: 2
  });

  store.addNode("A");
  store.addNode("B");

  store.put("user:104", { name: "Diana" });
  assert.deepEqual(store.get("user:104").value, { name: "Diana" });

  assert.equal(store.delete("user:104"), true);
  assert.equal(store.get("user:104").value, null);
});
