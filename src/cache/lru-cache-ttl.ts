interface CacheEntry<V> {
  value: V;
  expiresAt: number;
}

export class TtlLruCache<K, V> {
  private map = new Map<K, CacheEntry<V>>();

  constructor(private capacity: number = 200, private defaultTtlMs: number = 60000) {
    if (!Number.isFinite(capacity) || capacity < 1) {
      this.capacity = 1;
    } else {
      this.capacity = Math.floor(capacity);
    }
    this.defaultTtlMs = Number.isFinite(defaultTtlMs) && defaultTtlMs > 0 ? defaultTtlMs : 0;
  }

  private isExpired(entry: CacheEntry<V>): boolean {
    return Date.now() > entry.expiresAt;
  }

  private evictIfExpired(key: K, entry: CacheEntry<V>): boolean {
    if (!this.isExpired(entry)) return false;
    this.map.delete(key);
    return true;
  }

  public get(key: K): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (this.evictIfExpired(key, entry)) return undefined;
    // Refresh position for LRU
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  public set(key: K, value: V, ttlMs: number = this.defaultTtlMs): void {
    const effectiveTtlMs = Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : 0;
    if (this.map.size >= this.capacity) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: Date.now() + effectiveTtlMs });
  }
}
