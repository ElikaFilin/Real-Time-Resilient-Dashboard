# Real-Time "Resilient" Dashboard

A full-stack application demonstrating real-time crypto price visualization with built-in resilience against messy data streams. Built with Python/Flask (backend) and React/Vite (frontend).

## 🎯 Features

- **Real-time WebSocket streaming** of crypto prices (BTC, ETH, SOL)
- **Chaos injection** simulating real-world data issues:
  - Null values (10-20% of the time)
  - Duplicate timestamps
  - Out-of-order data
- **Resilient frontend** with:
  - Data sanitization (filters nulls, deduplicates, sorts)
  - Custom throttling (UI updates at 1/sec while collecting data at 10/sec)
  - Smooth performance with no lag or crashes
- **Live chart visualization** with Recharts
- **Debug statistics** panel showing chaos detection

## 📋 Prerequisites

- Python 3.9+
- Node.js 16+
- npm or yarn

## 🚀 Setup Instructions

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create and activate a virtual environment:
   ```bash
   python3 -m venv ../venv
   source ../venv/bin/activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Run the Flask server:
   ```bash
   python app.py
   ```

   The backend will start on `http://127.0.0.1:5000`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

   The frontend will start on `http://localhost:3000`

### Running Both

Open two terminal windows and run the backend in one and frontend in the other:

**Terminal 1 (Backend):**
```bash
source venv/bin/activate
python backend/app.py
```

**Terminal 2 (Frontend):**
```bash
cd frontend
npm run dev  ```

Then open your browser to `http://localhost:3000`

## 🧪 Running Tests

###Backend Tests
```bash
source venv/bin/activate
pytest backend/tests/test_chaos.py -v
```

### Frontend Tests
```bash
cd frontend
npm test -- --run
```

## 🏗️ Architecture

### Backend (Python + Flask)
- **`app.py`**: Main Flask-SocketIO server
  - WebSocket endpoint (`price_update` event)
  - Background thread emitting data every 100ms
  - `chaos_monkey()` function injecting errors
  - Supports CORS for development

### Frontend (React + Vite)
- **`App.jsx`**: Main dashboard component
- **`PriceChart.jsx`**: Recharts visualization
- **`useCryptoData.js`**: Custom hook with:
  - WebSocket connection (`socket.io-client`)
  - Data buffering
  - **Sanitization logic** (filters nulls, deduplicates, sorts)
  - **Custom throttling** (no external libs like lodash)
- **Custom Utilities**:
  - `useThrottle()`: Custom throttle implementation
  - `sanitizeData()`: Pure function for data cleaning

## 📊 How It Works

1. **Backend** generates prices with random walk and injects chaos:
   - 20% of the time, data is corrupted (null/duplicate/out-of-order)
   - Emits price updates every 100ms via WebSocket

2. **Frontend** receives data and processes it:
   - **Collection**: All data is buffered (even corrupted)
   - **Sanitization**: Before rendering, data is:
     - Filtered (removes entries where ALL prices are null)
     - Deduplicated (removes duplicate timestamps)
     - Sorted (by timestamp ascending)
   - **Throttling**: Chart re-renders at most once per second
   - **Result**: Smooth UI with no crashes or gaps

## 🤖 AI Critique

**Instance of Sub-Optimal AI-Generated Code:**

During development, the AI initially suggested using `threading.Thread` for the background data emission in the Flask-SocketIO app:

```python
# AI's initial suggestion (WRONG with eventlet):
thread = threading.Thread(target=background_thread)
thread.daemon = True
thread.start()
socketio.run(app, debug=True, port=5000)
```

**Problem Identified:**
When I tested the backend with a WebSocket client, I noticed **no data was being emitted**. The server accepted connections, but the background thread wasn't running. After checking the Flask-SocketIO documentation, I realized that when using `eventlet` (the async mode), Python's standard `threading.Thread` doesn't work properly because eventlet monkey-patches the standard library.

**Fix Applied:**
I replaced the standard threading approach with SocketIO's built-in background task method:

```python
# Correct approach:
socketio.start_background_task(background_thread)
socketio.run(app, debug=True, port=5000)
```

This uses eventlet's green threads, which are compatible with the async runtime, and the data emission started working immediately.

**Lesson:** AI tools can generate syntactically correct code that doesn't account for runtime-specific constraints (like async libraries). Always test end-to-end and consult library documentation when integrating complex frameworks.

## 📁 Project Structure

```
real-time-resilient-dashboard/
├── backend/
│   ├── app.py                  # Flask-SocketIO server
│   ├── requirements.txt
│   ├── test_client.py          # Test WebSocket client
│   └── tests/
│       └── test_chaos.py       # Backend unit tests
├── frontend/
│   ├── src/
│   │   ├── App.jsx             # Main app
│   │   ├── PriceChart.jsx      # Chart component
│   │   ├── useCryptoData.js    # WebSocket hook + sanitization
│   │   ├── index.css           # Styling
│   │   ├── main.jsx
│   │   └── tests/
│   │       └── sanitization.test.js  # Frontend tests
│   ├── package.json
│   ├── vite.config.js
│   └── index.html
└── README.md
```

## 🎨 Tech Stack

### Backend
- **Flask** - Web framework
- **Flask-SocketIO** - WebSocket support
- **Eventlet** - Async runtime
- **pytest** - Testing

### Frontend
- **React 18** - UI framework
- **Vite** - Build tool
- **Recharts** - Chart library
- **socket.io-client** - WebSocket client
- **Vitest** - Testing

**Note:** No external libraries like Lodash were used for utilities. All throttling and data processing functions are custom-implemented.

## 📝 License

MIT

## 👤 Author

Built as a technical assessment to demonstrate full-stack development with real-time data resilience.
