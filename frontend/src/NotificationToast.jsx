import { useEffect, useState } from 'react';

/**
 * Notification Toast Component
 * Displays price alerts with rate-limiting support
 * Shows notification count if multiple alerts occur within cooldown period
 */
function NotificationToast({ notifications, onDismiss, onDismissAll }) {
  const [isExiting, setIsExiting] = useState({});

  const handleDismiss = (id) => {
    setIsExiting(prev => ({ ...prev, [id]: true }));
    setTimeout(() => {
      onDismiss(id);
      setIsExiting(prev => {
        const newState = { ...prev };
        delete newState[id];
        return newState;
      });
    }, 300);
  };

  const handleDismissAll = () => {
    const allIds = notifications.map(n => n.id);
    setIsExiting(allIds.reduce((acc, id) => ({ ...acc, [id]: true }), {}));
    setTimeout(() => {
      onDismissAll();
      setIsExiting({});
    }, 300);
  };

  // Auto-dismiss after 8 seconds
  useEffect(() => {
    const timers = notifications.map(notification => {
      return setTimeout(() => {
        handleDismiss(notification.id);
      }, 8000);
    });

    return () => timers.forEach(timer => clearTimeout(timer));
  }, [notifications]);

  if (notifications.length === 0) return null;

  // If we have a batched notification (pendingCount > 0), show special UI
  const hasBatched = notifications.some(n => n.pendingCount > 0);

  return (
    <div className="notification-container">
      {hasBatched && notifications.length > 1 && (
        <button className="dismiss-all-btn" onClick={handleDismissAll}>
          Dismiss All ({notifications.length})
        </button>
      )}
      
      {notifications.map((notification) => (
        <div
          key={notification.id}
          className={`notification-toast ${notification.type} ${isExiting[notification.id] ? 'exiting' : ''}`}
        >
          <div className="notification-icon">
            {notification.type === 'above' ? '📈' : '📉'}
          </div>
          
          <div className="notification-content">
            <div className="notification-title">
              {notification.coinIcon} {notification.coinName} Price Alert
              {notification.pendingCount > 0 && (
                <span className="notification-count">+{notification.pendingCount}</span>
              )}
            </div>
            <div className="notification-message">
              {notification.type === 'above' ? 'Rose above' : 'Dropped below'}{' '}
              <strong>${notification.threshold.toFixed(2)}</strong>
            </div>
            <div className="notification-price">
              Current: <strong>${notification.currentPrice.toFixed(2)}</strong>
            </div>
            {notification.pendingCount > 0 && (
              <div className="notification-batch-info">
                {notification.pendingCount} more alert{notification.pendingCount > 1 ? 's' : ''} triggered
              </div>
            )}
          </div>

          <button 
            className="notification-close" 
            onClick={() => handleDismiss(notification.id)}
            aria-label="Dismiss notification"
          >
            ×
          </button>

          <div className="notification-progress" />
        </div>
      ))}
    </div>
  );
}

export default NotificationToast;
