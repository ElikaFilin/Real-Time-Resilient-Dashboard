import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

/**
 * Format timestamp for display
 */
function formatTime(timestamp) {
  const date = new Date(timestamp * 1000);
  return date.toLocaleTimeString('en-US', { hour12: false });
}

/**
 * Format price for display
 */
function formatPrice(price) {
  if (price >= 1000) {
    return `$${price.toFixed(2)}`;
  }
  return `$${price.toFixed(4)}`;
}

/**
 * PriceChart component displays real-time price data
 */
export default function PriceChart({ data }) {
  // Transform data for Recharts
  const chartData = data.map(item => ({
    time: formatTime(item.timestamp),
    timestamp: item.timestamp,
    BTC: item.BTC,
    ETH: item.ETH,
    SOL: item.SOL,
  }));

  return (
    <div className="chart-container">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
          <XAxis
            dataKey="time"
            stroke="#666"
            tick={{ fontSize: 12 }}
            interval="preserveStartEnd"
          />
          <YAxis
            stroke="#666"
            tick={{ fontSize: 12 }}
            tickFormatter={(value) => `$${value.toFixed(0)}`}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                return (
                  <div style={{
                    background: 'white',
                    border: '1px solid #ccc',
                    padding: '10px',
                    borderRadius: '5px'
                  }}>
                    <p style={{ margin: 0, fontWeight: 'bold', marginBottom: '5px' }}>
                      {formatTime(payload[0].payload.timestamp)}
                    </p>
                    {payload.map((entry, index) => (
                      <p key={index} style={{ margin: 0, color: entry.color }}>
                        {entry.name}: {formatPrice(entry.value)}
                      </p>
                    ))}
                  </div>
                );
              }
              return null;
            }}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="BTC"
            stroke="#f7931a"
            strokeWidth={2}
            dot={false}
            name="Bitcoin"
            connectNulls={true}
          />
          <Line
            type="monotone"
            dataKey="ETH"
            stroke="#627eea"
            strokeWidth={2}
            dot={false}
            name="Ethereum"
            connectNulls={true}
          />
          <Line
            type="monotone"
            dataKey="SOL"
            stroke="#00d4aa"
            strokeWidth={2}
            dot={false}
            name="Solana"
            connectNulls={true}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
