import { useCryptoData } from './useCryptoData';
import PriceChart from './PriceChart';

/**
 * Main App component
 */
function App() {
  const { isConnected, chartData, latestPrices, stats } = useCryptoData();

  return (
    <>
      <h1>🚀 Real-Time Resilient Dashboard</h1>
      <div className="dashboard">
        {/* Connection Status */}
        <div className={`status ${isConnected ? 'connected' : 'disconnected'}`}>
          {isConnected ? '🟢 Connected to WebSocket' : '🔴 Disconnected'}
        </div>

        {/* Current Prices */}
        <div className="stats">
          <div className="stat-card">
            <h3>Bitcoin (BTC)</h3>
            <div className="value">${latestPrices.BTC.toFixed(2)}</div>
          </div>
          <div className="stat-card">
            <h3>Ethereum (ETH)</h3>
            <div className="value">${latestPrices.ETH.toFixed(2)}</div>
          </div>
          <div className="stat-card">
            <h3>Solana (SOL)</h3>
            <div className="value">${latestPrices.SOL.toFixed(4)}</div>
          </div>
        </div>

        {/* Price Chart */}
        <h2 style={{ marginTop: '2rem', marginBottom: '1rem', color: '#333' }}>
          📈 Price Movement (Last 60 seconds)
        </h2>
        <PriceChart data={chartData} />

        {/* Debug Panel */}
        <div className="debug-panel">
          <h3>🛠️ Debug Statistics</h3>
          <div className="debug-stats">
            <div className="debug-stat">
              <strong>Total Received:</strong> {stats.totalReceived}
            </div>
            <div className="debug-stat">
              <strong>Nulls Filtered:</strong> {stats.nullsFiltered}
            </div>
            <div className="debug-stat">
              <strong>Duplicates:</strong> {stats.duplicatesFiltered}
            </div>
            <div className="debug-stat">
              <strong>Out-of-Order:</strong> {stats.outOfOrderFiltered}
            </div>
            <div className="debug-stat">
              <strong>Data Points:</strong> {chartData.length}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default App;
