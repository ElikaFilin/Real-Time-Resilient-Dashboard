import socketio
import time

sio = socketio.Client()

@sio.event
def connect():
    print("Connected to server")

@sio.event
def disconnect():
    print("Disconnected from server")

@sio.event
def price_update(data):
    print(f"Received data: {data}")

if __name__ == '__main__':
    try:
        # Try connecting with websocket transport explicitly
        sio.connect('http://127.0.0.1:5000', transports=['websocket', 'polling'])
        sio.wait()
    except Exception as e:
        print(f"Error: {e}")
