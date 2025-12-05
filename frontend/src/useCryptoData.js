import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const BACKEND_URL = 'http://127.0.0.1:5000';
const UPDATE_INTERVAL = 1000; // Update UI every 1 second
const MAX_DATA_POINTS = 60; // Keep last 60 seconds

/**
 * Custom throttle function
 * Ensures a function is called at most once per specified delay
 */
function useThrottle(callback, delay) {
  const lastRun = useRef(Date.now());
  const timeoutRef = useRef(null);

  return (...args) => {
    const now = Date.now();
    const timeSinceLastRun = now - lastRun.current;

    if (timeSinceLastRun >= delay) {
      lastRun.current = now;
      callback(...args);
    } else {
      // Schedule for later if not already scheduled
      if (!timeoutRef.current) {
        timeoutRef.current = setTimeout(() => {
          lastRun.current = Date.now();
          callback(...args);
          timeoutRef.current = null;
        }, delay - timeSinceLastRun);
      }
    }
  };
}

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
 * Custom hook to manage WebSocket connection and data processing
 */
export function useCryptoData() {
  const [isConnected, setIsConnected] = useState(false);
  const [chartData, setChartData] = useState([]);
  const [latestPrices, setLatestPrices] = useState({ BTC: 0, ETH: 0, SOL: 0 });
  const [stats, setStats] = useState({
    totalReceived: 0,
    nullsFiltered: 0,
    duplicatesFiltered: 0,
    outOfOrderFiltered: 0,
  });

  const dataBuffer = useRef([]);
  const socketRef = useRef(null);
  const lastTimestamp = useRef(0);

  // Throttled update function - updates UI at most once per second
  const updateChartData = useThrottle(() => {
    const sanitized = sanitizeData(dataBuffer.current);
    
    // Keep only last 60 data points
    const trimmed = sanitized.slice(-MAX_DATA_POINTS);
    
    // Update chart data
    setChartData(trimmed);
    
    // Update latest prices
    if (trimmed.length > 0) {
      const latest = trimmed[trimmed.length - 1];
      setLatestPrices({
        BTC: latest.BTC || 0,
        ETH: latest.ETH || 0,
        SOL: latest.SOL || 0,
      });
    }
  }, UPDATE_INTERVAL);

  useEffect(() => {
    // Initialize Socket.IO connection
    const socket = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Connected to WebSocket server');
      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from WebSocket server');
      setIsConnected(false);
    });

    socket.on('price_update', (data) => {
      setStats(prev => ({ ...prev, totalReceived: prev.totalReceived + 1 }));

      // Track chaos types for debugging
      let isNull = false;
      let isDuplicate = false;
      let isOutOfOrder = false;

      // Check for null values
      if (data.BTC === null || data.ETH === null || data.SOL === null) {
        isNull = true;
        setStats(prev => ({ ...prev, nullsFiltered: prev.nullsFiltered + 1 }));
      }

      // Check for duplicates
      const existingIndex = dataBuffer.current.findIndex(
        item => item.timestamp === data.timestamp
      );
      if (existingIndex !== -1) {
        isDuplicate = true;
        setStats(prev => ({ ...prev, duplicatesFiltered: prev.duplicatesFiltered + 1 }));
      }

      // Check for out-of-order
      if (data.timestamp < lastTimestamp.current) {
        isOutOfOrder = true;
        setStats(prev => ({ ...prev, outOfOrderFiltered: prev.outOfOrderFiltered + 1 }));
      }

      lastTimestamp.current = Math.max(lastTimestamp.current, data.timestamp);

      // Add to buffer regardless (sanitization will handle it)
      dataBuffer.current.push(data);

      // Throttled update
      updateChartData();

      // Debug logging
      if (isNull || isDuplicate || isOutOfOrder) {
        console.log('Chaos detected:', {
          type: isNull ? 'NULL' : isDuplicate ? 'DUPLICATE' : 'OUT_OF_ORDER',
          data
        });
      }
    });

    // Cleanup on unmount
    return () => {
      socket.disconnect();
    };
  }, []);

  return {
    isConnected,
    chartData,
    latestPrices,
    stats,
  };
}
