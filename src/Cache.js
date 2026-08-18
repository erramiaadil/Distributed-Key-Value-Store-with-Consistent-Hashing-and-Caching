/**
 * A small TTL (Time-To-Live) cache.
 *
 * The cache is intentionally simple because this project is a
 * distributed-systems simulation rather than a production cache.
 */
class Cache {
  constructor(ttlMs = 5000, maxSize = 100) {
    this.ttlMs = ttlMs;
    this.maxSize = maxSize;
    this.entries = new Map();
  }

  // Return a cached value if it exists and has not expired.
  get(key) {
    const entry = this.entries.get(key);

    if (!entry) {
      return undefined;
    }

    if (Date.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }

    return entry.value;
  }

  // Store a value with a TTL.
  set(key, value) {
    if (this.entries.size >= this.maxSize && !this.entries.has(key)) {
      const oldestKey = this.entries.keys().next().value;
      this.entries.delete(oldestKey);
    }

    this.entries.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  // Remove one key from the cache.
  delete(key) {
    this.entries.delete(key);
  }

  // Clear all cached values.
  clear() {
    this.entries.clear();
  }

  size() {
    return this.entries.size;
  }
}

module.exports = Cache;
