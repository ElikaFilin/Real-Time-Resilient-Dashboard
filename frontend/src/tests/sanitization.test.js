import { describe, it, expect } from 'vitest';

/**
 * Sanitizes incoming data:
 * 1. Filters out null/undefined values
 * 2. Removes duplicates (same timestamp)
 * 3. Sorts by timestamp
 * 4. Interpolates null values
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

  // Interpolate null values to prevent gaps in the chart
  const assets = ['BTC', 'ETH', 'SOL'];
  
  for (let i = 0; i < unique.length; i++) {
    for (const asset of assets) {
      if (unique[i][asset] === null || unique[i][asset] === undefined) {
        // Find previous valid value
        let prevValue = null;
        let prevIndex = i - 1;
        while (prevIndex >= 0 && prevValue === null) {
          if (unique[prevIndex][asset] !== null && unique[prevIndex][asset] !== undefined) {
            prevValue = unique[prevIndex][asset];
          }
          prevIndex--;
        }
        
        // Find next valid value
        let nextValue = null;
        let nextIndex = i + 1;
        while (nextIndex < unique.length && nextValue === null) {
          if (unique[nextIndex][asset] !== null && unique[nextIndex][asset] !== undefined) {
            nextValue = unique[nextIndex][asset];
          }
          nextIndex++;
        }
        
        // Interpolate
        if (prevValue !== null && nextValue !== null) {
          // Linear interpolation
          unique[i][asset] = (prevValue + nextValue) / 2;
        } else if (prevValue !== null) {
          // Forward fill
          unique[i][asset] = prevValue;
        } else if (nextValue !== null) {
          // Backward fill
          unique[i][asset] = nextValue;
        }
        // If still null, it will be handled by connectNulls in the chart
      }
    }
  }

  return unique;
}

/**
 * Custom throttle function (simplified for testing)
 */
function throttle(callback, delay) {
  let lastRun = 0;
  let timeoutId = null;
  
  return (...args) => {
    const now = Date.now();
    const timeSinceLastRun = now - lastRun;

    if (timeSinceLastRun >= delay) {
      lastRun = now;
      callback(...args);
    } else {
      // Schedule for later if not already scheduled
      if (!timeoutId) {
        timeoutId = setTimeout(() => {
          lastRun = Date.now();
          callback(...args);
          timeoutId = null;
        }, delay - timeSinceLastRun);
      }
    }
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

  it('should interpolate null values to prevent gaps', () => {
    const data = [
      { timestamp: 1, BTC: 30000, ETH: 2000, SOL: 20 },
      { timestamp: 2, BTC: null, ETH: 2010, SOL: 21 },     // BTC null - should interpolate
      { timestamp: 3, BTC: 30200, ETH: null, SOL: 22 },    // ETH null - should interpolate
      { timestamp: 4, BTC: 30300, ETH: 2030, SOL: null },  // SOL null - should interpolate
    ];
    
    const result = sanitizeData(data);
    
    // Should have all 4 items
    expect(result).toHaveLength(4);
    
    // BTC at timestamp 2 should be interpolated (average of 30000 and 30200)
    expect(result[1].BTC).toBe(30100);
    
    // ETH at timestamp 3 should be interpolated (average of 2010 and 2030)
    expect(result[2].ETH).toBe(2020);
    
    // SOL at timestamp 4 should be forward-filled from timestamp 3
    expect(result[3].SOL).toBe(22);
  });
});

describe('throttle', () => {
  it('should allow first call immediately', () => {
    let called = 0;
    const fn = throttle(() => { called++; }, 100);
    
    fn();
    
    expect(called).toBe(1);
  });

  it('should block rapid subsequent calls', () => {
    let called = 0;
    const fn = throttle(() => { called++; }, 100);
    
    fn(); // First call
    fn(); // Immediate second call (should be scheduled, not executed immediately)
    
    expect(called).toBe(1);
  });

  it('should allow calls after delay', async () => {
    let called = 0;
    const fn = throttle(() => { called++; }, 50);
    
    fn(); // First call
    
    expect(called).toBe(1);
    
    // Wait for delay
    await new Promise(resolve => setTimeout(resolve, 60));
    
    fn(); // Second call after delay
    
    expect(called).toBe(2);
  });
});
