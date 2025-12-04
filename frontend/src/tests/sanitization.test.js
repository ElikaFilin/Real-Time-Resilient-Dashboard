import { describe, it, expect } from 'vitest';

/**
 * Sanitizes incoming data:
 * 1. Filters out null/undefined values
 * 2. Removes duplicates (same timestamp)
 * 3. Sorts by timestamp
 */
function sanitizeData(buffer) {
  // Filter out invalid data
  const valid = buffer.filter(item => {
    // Must have valid timestamp
    if (!item.timestamp || typeof item.timestamp !== 'number') return false;
    
    // At least one asset price must be valid
    const hasValidPrice = ['BTC', 'ETH', 'SOL'].some(asset => {
      return item[asset] !== null && item[asset] !== undefined && typeof item[asset] === 'number';
    });
    
    return hasValidPrice;
  });

  // Remove duplicates by timestamp
  const seen = new Set();
  const unique = valid.filter(item => {
    if (seen.has(item.timestamp)) {
      return false;
    }
    seen.add(item.timestamp);
    return true;
  });

  // Sort by timestamp (ascending)
  unique.sort((a, b) => a.timestamp - b.timestamp);

  return unique;
}

/**
 * Custom throttle function (simplified for testing)
 */
function throttle(callback, delay) {
  let lastRun = Date.now();
  return (...args) => {
    const now = Date.now();
    if (now - lastRun >= delay) {
      lastRun = now;
      callback(...args);
      return true;
    }
    return false;
  };
}

describe('sanitizeData', () => {
  it('should filter out null prices', () => {
    const data = [
      { timestamp: 1, BTC: null, ETH: 2000, SOL: 20 },
      { timestamp: 2, BTC: 30000, ETH: 2000, SOL: 20 },
    ];
    
    const result = sanitizeData(data);
    
    // Should keep both (first still has ETH and SOL)
    expect(result).toHaveLength(2);
  });

  it('should filter out completely null data', () => {
    const data = [
      { timestamp: 1, BTC: null, ETH: null, SOL: null },
      { timestamp: 2, BTC: 30000, ETH: 2000, SOL: 20 },
    ];
    
    const result = sanitizeData(data);
    
    // Should only keep the second one
    expect(result).toHaveLength(1);
    expect(result[0].timestamp).toBe(2);
  });

  it('should remove duplicates', () => {
    const data = [
      { timestamp: 1, BTC: 30000, ETH: 2000, SOL: 20 },
      { timestamp: 1, BTC: 30000, ETH: 2000, SOL: 20 },
      { timestamp: 2, BTC: 30100, ETH: 2010, SOL: 21 },
    ];
    
    const result = sanitizeData(data);
    
    // Should only have 2 unique timestamps
    expect(result).toHaveLength(2);
  });

  it('should sort by timestamp', () => {
    const data = [
      { timestamp: 3, BTC: 30200, ETH: 2020, SOL: 22 },
      { timestamp: 1, BTC: 30000, ETH: 2000, SOL: 20 },
      { timestamp: 2, BTC: 30100, ETH: 2010, SOL: 21 },
    ];
    
    const result = sanitizeData(data);
    
    // Should be sorted
    expect(result[0].timestamp).toBe(1);
    expect(result[1].timestamp).toBe(2);
    expect(result[2].timestamp).toBe(3);
  });

  it('should handle mixed chaos', () => {
    const data = [
      { timestamp: 3, BTC: 30200, ETH: 2020, SOL: 22 },
      { timestamp: 1, BTC: null, ETH: null, SOL: null }, // All null - filtered
      { timestamp: 2, BTC: 30100, ETH: null, SOL: 21 },
      { timestamp: 2, BTC: 30100, ETH: null, SOL: 21 }, // Duplicate
      { timestamp: 4, BTC: 30300, ETH: 2030, SOL: 23 },
    ];
    
    const result = sanitizeData(data);
    
    // Should have 3 items (1 filtered, 1 duplicate removed)
    expect(result).toHaveLength(3);
    // Should be sorted
    expect(result[0].timestamp).toBe(2);
    expect(result[1].timestamp).toBe(3);
    expect(result[2].timestamp).toBe(4);
  });
});

describe('throttle', () => {
  it('should allow first call immediately', () => {
    let called = 0;
    const fn = throttle(() => { called++; }, 100);
    
    const result = fn();
    
    expect(result).toBe(true);
    expect(called).toBe(1);
  });

  it('should block rapid subsequent calls', () => {
    let called = 0;
    const fn = throttle(() => { called++; }, 100);
    
    fn(); // First call
    const result = fn(); // Immediate second call
    
    expect(result).toBe(false);
    expect(called).toBe(1);
  });

  it('should allow calls after delay', async () => {
    let called = 0;
    const fn = throttle(() => { called++; }, 50);
    
    fn(); // First call
    
    // Wait for delay
    await new Promise(resolve => setTimeout(resolve, 60));
    
    fn(); // Second call after delay
    
    expect(called).toBe(2);
  });
});
