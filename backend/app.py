import time
import random
import threading
import json
import os
from flask import Flask
from flask_socketio import SocketIO

app = Flask(__name__)
# Allow all origins for development simplicity
# Force threading mode to avoid eventlet/gevent issues on macOS
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

# Configuration
ASSETS = ['BTC', 'ETH', 'SOL']
INTERVAL = 0.1  # 100ms
CHAOS_PROBABILITY = 0.2  # 20% chance of chaos

def generate_price(base_price):
    """Simulates a random walk price movement."""
    change = random.uniform(-0.005, 0.005)  # +/- 0.5%
    return base_price * (1 + change)

def chaos_monkey(data):
    """Injects errors into the data stream."""
    chaos_type = random.choice(['null', 'duplicate', 'out_of_order'])
    
    if chaos_type == 'null':
        # Replace a random asset's price with None
        asset = random.choice(ASSETS)
        data[asset] = None
        return [data]
    
    elif chaos_type == 'duplicate':
        # Return the same data twice
        return [data, data]
    
    elif chaos_type == 'out_of_order':
        # Create an old data point
        old_data = data.copy()
        old_data['timestamp'] = data['timestamp'] - 2.0 # 2 seconds ago
        # Return current then old (so old arrives "late" effectively in the stream sequence if we were buffering, 
        # but here we just emit them. To simulate 'arriving after', we can emit old_data AFTER data)
        return [data, old_data]
    
    return [data]

def background_thread():
    """Generates and emits data."""
    prices = {'BTC': 30000.0, 'ETH': 2000.0, 'SOL': 20.0}
    
    while True:
        time.sleep(INTERVAL)
        
        # Update prices
        for asset in ASSETS:
            prices[asset] = generate_price(prices[asset])
        
        # Create payload
        timestamp = time.time()
        payload = {
            'timestamp': timestamp,
            'BTC': prices['BTC'],
            'ETH': prices['ETH'],
            'SOL': prices['SOL']
        }
        
        # Chaos Injection
        messages_to_emit = []
        if random.random() < CHAOS_PROBABILITY:
            messages_to_emit = chaos_monkey(payload)
        else:
            messages_to_emit = [payload]
            
        # Emit data
        for msg in messages_to_emit:
            print(f"Emitting: {msg}") # Debug log
            socketio.emit('price_update', msg)
            # If we are sending multiple messages (duplicate/out-of-order), 
            # a tiny sleep might ensure they are processed as separate network packets if needed,
            # but usually socketio handles this fine.

@socketio.on('connect')
def handle_connect():
    print('Client connected')

@socketio.on('disconnect')
def handle_disconnect():
    print('Client disconnected')


if __name__ == '__main__':
    # Start background thread
    socketio.start_background_task(background_thread)
    
    # Disable reloader to prevent background thread issues
    socketio.run(app, debug=True, use_reloader=False, port=5000)

