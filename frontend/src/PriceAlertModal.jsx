import { useState, useEffect } from 'react';

/**
 * Available coins for price alerts
 */
const AVAILABLE_COINS = [
  { symbol: 'BTC', name: 'Bitcoin', icon: '₿' },
  { symbol: 'ETH', name: 'Ethereum', icon: 'Ξ' },
  { symbol: 'SOL', name: 'Solana', icon: '◎' },
];

/**
 * Price Alert Modal Component
 * Allows users to set price thresholds for notifications
 */
function PriceAlertModal({ isOpen, onClose, onSave, editAlert, currentPrices }) {
  const [selectedCoin, setSelectedCoin] = useState('BTC');
  const [thresholdPrice, setThresholdPrice] = useState('');
  const [alertType, setAlertType] = useState('above'); // 'above' or 'below'
  const [error, setError] = useState('');

  const isEditing = editAlert !== null && editAlert !== undefined;

  // Pre-populate form when editing
  useEffect(() => {
    if (isOpen && editAlert) {
      setSelectedCoin(editAlert.coin || 'BTC');
      setThresholdPrice(editAlert.threshold?.toString() || '');
      setAlertType(editAlert.type || 'above');
    } else if (!isOpen) {
      // Reset when closing
      setSelectedCoin('BTC');
      setThresholdPrice('');
      setAlertType('above');
      setError('');
    }
  }, [isOpen, editAlert]);

  // Get current price for selected coin
  const currentPrice = currentPrices?.[selectedCoin] || 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const price = parseFloat(thresholdPrice);
    if (isNaN(price) || price <= 0) {
      setError('Please enter a valid price greater than 0');
      return;
    }

    // Validate that threshold makes sense (only if we have live data)
    if (currentPrice > 0) {
      if (alertType === 'above' && price <= currentPrice) {
        setError(`Threshold must be above current price ($${currentPrice.toFixed(2)})`);
        return;
      }
      if (alertType === 'below' && price >= currentPrice) {
        setError(`Threshold must be below current price ($${currentPrice.toFixed(2)})`);
        return;
      }
    }

    const coinInfo = AVAILABLE_COINS.find(c => c.symbol === selectedCoin);

    onSave({
      id: editAlert?.id || Date.now(),
      coin: selectedCoin,
      coinName: coinInfo?.name || selectedCoin,
      coinIcon: coinInfo?.icon || '🪙',
      threshold: price,
      type: alertType,
      enabled: true,
      createdAt: editAlert?.createdAt || Date.now(),
      triggered: false,
    });

    // Reset form
    setSelectedCoin('BTC');
    setThresholdPrice('');
    setAlertType('above');
    setError('');
    onClose();
  };

  const handleClose = () => {
    setSelectedCoin('BTC');
    setThresholdPrice('');
    setAlertType('above');
    setError('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{isEditing ? '✏️ Edit Price Alert' : '🔔 Set Price Alert'}</h2>
          <button className="modal-close-btn" onClick={handleClose}>
            ×
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="modal-form">
          {/* Coin Selection */}
          <div className="form-group">
            <label>Select Cryptocurrency</label>
            <div className="coin-selector">
              {AVAILABLE_COINS.map((coin) => (
                <button
                  key={coin.symbol}
                  type="button"
                  className={`coin-option ${selectedCoin === coin.symbol ? 'selected' : ''}`}
                  onClick={() => setSelectedCoin(coin.symbol)}
                >
                  <span className="coin-icon">{coin.icon}</span>
                  <span className="coin-name">{coin.symbol}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Current Price Display */}
          <div className="current-price-display">
            <span className="label">Current Price:</span>
            <span className="price">${currentPrice.toFixed(2)}</span>
          </div>

          {/* Alert Type */}
          <div className="form-group">
            <label>Alert me when price goes</label>
            <div className="alert-type-selector">
              <button
                type="button"
                className={`alert-type-btn ${alertType === 'above' ? 'selected above' : ''}`}
                onClick={() => setAlertType('above')}
              >
                <span className="icon">📈</span>
                <span>Above</span>
              </button>
              <button
                type="button"
                className={`alert-type-btn ${alertType === 'below' ? 'selected below' : ''}`}
                onClick={() => setAlertType('below')}
              >
                <span className="icon">📉</span>
                <span>Below</span>
              </button>
            </div>
          </div>

          {/* Threshold Price */}
          <div className="form-group">
            <label htmlFor="thresholdPrice">
              Alert when {selectedCoin} goes {alertType}
            </label>
            <div className="price-input-wrapper">
              <span className="currency-symbol">$</span>
              <input
                id="thresholdPrice"
                type="number"
                placeholder={alertType === 'above' 
                  ? `More than ${currentPrice.toFixed(2)}` 
                  : `Less than ${currentPrice.toFixed(2)}`}
                value={thresholdPrice}
                onChange={(e) => setThresholdPrice(e.target.value)}
                step="0.01"
                min="0"
                autoFocus
              />
            </div>
          </div>

          {error && <div className="form-error">{error}</div>}
          
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={handleClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {isEditing ? 'Update Alert' : 'Create Alert'}
            </button>
          </div>
        </form>

        <div className="modal-hint">
          <span>💡</span> You'll receive a notification when the price crosses your threshold.
        </div>
      </div>
    </div>
  );
}

export default PriceAlertModal;
