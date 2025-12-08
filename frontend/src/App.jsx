import { useState, useEffect, useRef, useCallback } from 'react';
import { useCryptoData } from './useCryptoData';
import PriceChart from './PriceChart';
import PriceAlertModal from './PriceAlertModal';
import NotificationToast from './NotificationToast';

const NOTIFICATION_COOLDOWN = 10000; // 10 seconds between notifications per alert

/**
 * Main App component
 */
function App() {
  const { isConnected, chartData, latestPrices, stats } = useCryptoData();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [priceAlerts, setPriceAlerts] = useState([]);
  const [editingAlert, setEditingAlert] = useState(null);
  const [notifications, setNotifications] = useState([]);
  
  // Track last notification time and pending count per alert
  const alertCooldowns = useRef({});
  const pendingNotifications = useRef({});

  // Check price alerts against current prices
  const checkPriceAlerts = useCallback(() => {
    if (!latestPrices || Object.values(latestPrices).every(p => p === 0)) return;

    priceAlerts.forEach((alert) => {
      if (!alert.enabled) return;

      const currentPrice = latestPrices[alert.coin];
      if (!currentPrice) return;

      let shouldTrigger = false;

      if (alert.type === 'above' && currentPrice > alert.threshold) {
        shouldTrigger = true;
      } else if (alert.type === 'below' && currentPrice < alert.threshold) {
        shouldTrigger = true;
      }

      if (shouldTrigger) {
        const now = Date.now();
        const lastNotification = alertCooldowns.current[alert.id] || 0;
        const timeSinceLastNotification = now - lastNotification;

        if (timeSinceLastNotification >= NOTIFICATION_COOLDOWN) {
          // Can show notification - reset pending count
          const pendingCount = pendingNotifications.current[alert.id] || 0;
          
          const newNotification = {
            id: `${alert.id}-${now}`,
            alertId: alert.id,
            coin: alert.coin,
            coinName: alert.coinName,
            coinIcon: alert.coinIcon,
            threshold: alert.threshold,
            currentPrice: currentPrice,
            type: alert.type,
            timestamp: now,
            pendingCount: pendingCount,
          };

          setNotifications(prev => [...prev, newNotification]);
          alertCooldowns.current[alert.id] = now;
          pendingNotifications.current[alert.id] = 0;
        } else {
          // In cooldown period - increment pending count
          pendingNotifications.current[alert.id] = 
            (pendingNotifications.current[alert.id] || 0) + 1;
        }
      }
    });
  }, [latestPrices, priceAlerts]);

  // Monitor prices and check alerts
  useEffect(() => {
    checkPriceAlerts();
  }, [latestPrices, checkPriceAlerts]);

  const handleSaveAlert = (newAlert) => {
    if (editingAlert !== null) {
      // Update existing alert
      setPriceAlerts(prev => 
        prev.map((alert, idx) => idx === editingAlert ? newAlert : alert)
      );
      setEditingAlert(null);
    } else {
      // Add new alert
      setPriceAlerts(prev => [...prev, newAlert]);
    }
  };

  const handleDeleteAlert = (index) => {
    const alertId = priceAlerts[index]?.id;
    if (alertId) {
      delete alertCooldowns.current[alertId];
      delete pendingNotifications.current[alertId];
    }
    setPriceAlerts(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleEditAlert = (index) => {
    setEditingAlert(index);
    setIsModalOpen(true);
  };

  const handleToggleAlert = (index) => {
    setPriceAlerts(prev => 
      prev.map((alert, idx) => 
        idx === index ? { ...alert, enabled: !alert.enabled } : alert
      )
    );
  };

  const handleDismissNotification = (notificationId) => {
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
  };

  const handleDismissAllNotifications = () => {
    setNotifications([]);
  };

  const formatPrice = (price) => {
    if (price >= 1000) {
      return price.toFixed(2);
    } else if (price >= 1) {
      return price.toFixed(4);
    } else {
      return price.toFixed(6);
    }
  };

  return (
    <>
      <h1>🚀 Real-Time Resilient Dashboard</h1>
      
      {/* Notification Toast */}
      <NotificationToast 
        notifications={notifications}
        onDismiss={handleDismissNotification}
        onDismissAll={handleDismissAllNotifications}
      />
      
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

        {/* Price Alerts Section */}
        <div className="alerts-section">
          <div className="alerts-header">
            <h2>🔔 Price Alerts</h2>
            <button 
              className="add-alert-btn"
              onClick={() => setIsModalOpen(true)}
            >
              + New Alert
            </button>
          </div>

          {priceAlerts.length === 0 ? (
            <div className="no-alerts">
              <div className="no-alerts-icon">🔕</div>
              <p>No price alerts set</p>
              <p className="no-alerts-hint">
                Create an alert to get notified when prices cross your threshold
              </p>
            </div>
          ) : (
            <div className="alerts-list">
              {priceAlerts.map((alert, index) => (
                <div 
                  key={alert.id} 
                  className={`alert-card ${alert.enabled ? '' : 'disabled'}`}
                >
                  <div className="alert-icon">
                    {alert.coinIcon}
                  </div>
                  
                  <div className="alert-details">
                    <div className="alert-coin">{alert.coinName}</div>
                    <div className="alert-condition">
                      <span className={`alert-type-badge ${alert.type}`}>
                        {alert.type === 'above' ? '📈 Above' : '📉 Below'}
                      </span>
                      <span className="alert-threshold">${formatPrice(alert.threshold)}</span>
                    </div>
                    <div className="alert-current">
                      Current: ${formatPrice(latestPrices[alert.coin] || 0)}
                    </div>
                  </div>

                  <div className="alert-actions">
                    <button 
                      className={`alert-toggle ${alert.enabled ? 'on' : 'off'}`}
                      onClick={() => handleToggleAlert(index)}
                      title={alert.enabled ? 'Disable alert' : 'Enable alert'}
                    >
                      {alert.enabled ? '🔔' : '🔕'}
                    </button>
                    <button 
                      className="alert-btn edit" 
                      onClick={() => handleEditAlert(index)}
                      title="Edit"
                    >
                      ✏️
                    </button>
                    <button 
                      className="alert-btn delete" 
                      onClick={() => handleDeleteAlert(index)}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Price Alert Modal */}
        <PriceAlertModal 
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingAlert(null);
          }}
          onSave={handleSaveAlert}
          editAlert={editingAlert !== null ? priceAlerts[editingAlert] : null}
          currentPrices={latestPrices}
        />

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
            <div className="debug-stat">
              <strong>Active Alerts:</strong> {priceAlerts.filter(a => a.enabled).length}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default App;

