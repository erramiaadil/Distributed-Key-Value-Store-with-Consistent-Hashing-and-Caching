const fs = require("fs");
const path = require("path");
const DistributedKVStore = require("./DistributedKVStore");

function printTitle(title) {
  console.log(`\n=== ${title} ===`);
}

function printObject(object) {
  console.log(JSON.stringify(object, null, 2));
}

// Load the sample data required by the assignment.
const samplePath = path.join(__dirname, "..", "data", "sample-data.json");
const sampleData = JSON.parse(fs.readFileSync(samplePath, "utf8"));

const store = new DistributedKVStore({
  virtualNodes: 100,
  replicaCount: 2,
  cacheTtlMs: 5000,
  cacheMaxSize: 50,
});

printTitle("1. Create the cluster");
store.addNode("node-A");
store.addNode("node-B");
store.addNode("node-C");
printObject(store.getNodeStats());

printTitle("2. Insert sample users");
for (const [key, value] of Object.entries(sampleData)) {
  store.put(key, value);
  console.log(`PUT ${key} ->`, value);
}

const keys = Object.keys(sampleData);

printTitle("3. Consistent-hashing ownership");
printObject(store.getPrimaryMap(keys));

printTitle("4. Transparent reads");
for (const key of keys) {
  // The client only supplies the key. It does not select a node.
  console.log(`GET ${key}:`, store.get(key));
}

printTitle("5. Cache demonstration");
console.log("First read:", store.get("user:101"));
console.log("Second read:", store.get("user:101"));
console.log("The second read should come from the cache.");

printTitle("6. Node join and minimal movement");
const beforeJoin = store.getPrimaryMap(keys);

store.addNode("node-D");

const afterJoin = store.getPrimaryMap(keys);
const movedAfterJoin = keys.filter((key) => beforeJoin[key] !== afterJoin[key]);

console.log("Ownership before node-D joined:");
printObject(beforeJoin);
console.log("Ownership after node-D joined:");
printObject(afterJoin);
console.log(
  `Primary ownership changed for ${movedAfterJoin.length}/${keys.length} keys.`,
);
console.log("Moved keys:", movedAfterJoin);

printTitle("7. Simulate node failure");
const failureKey =
  keys.find((key) => store.locate(key).primary === "node-A") || keys[0];

const failureLocation = store.locate(failureKey);
console.log(`Selected ${failureKey} for failure simulation.`);
console.log("Primary + replicas before failure:");
printObject(failureLocation);

store.failNode(failureLocation.primary);

console.log(`Node ${failureLocation.primary} is now OFFLINE.`);
console.log("Read after primary failure:", store.get(failureKey));
console.log("The read remains available because a replica can answer.");

printTitle("8. Recover failed node");
store.recoverNode(failureLocation.primary);
console.log(`Node ${failureLocation.primary} is ONLINE again.`);
console.log("Read after recovery:", store.get(failureKey));

printTitle("9. Node leave");
const beforeLeave = store.getPrimaryMap(keys);
store.removeNode("node-B");
const afterLeave = store.getPrimaryMap(keys);
const movedAfterLeave = keys.filter(
  (key) => beforeLeave[key] !== afterLeave[key],
);

console.log("Ownership after node-B left:");
printObject(afterLeave);
console.log(
  `Primary ownership changed for ${movedAfterLeave.length}/${keys.length} keys.`,
);

printTitle("10. Final cluster state");
printObject(store.getNodeStats());

printTitle("11. Final data verification");
for (const key of keys) {
  console.log(`${key}:`, store.get(key).value);
}

printTitle("Demo complete");
console.log(
  "The public store API hides node-level details while demonstrating hashing, replication, caching, joins, leaves, and failure recovery.",
);
