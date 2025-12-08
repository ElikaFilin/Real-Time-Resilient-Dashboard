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
  - **Null value interpolation** (linear interpolation, forward/backward fill)
  - Custom throttling (UI updates at 1/sec while collecting data at 10/sec)
  - Smooth performance with no lag, crashes, or gaps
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

3. Upgrade pip to the latest version:
   ```bash
   python3 -m pip install --upgrade pip
   ```

4. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

5. Run the Flask server:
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
     - **Interpolated** (null values filled using linear interpolation or forward/backward fill)
   - **Throttling**: Chart re-renders at most once per second
   - **Result**: Smooth UI with no crashes or gaps

## 🤖 AI Critique

### **Issue #1: WebSocket Connection Failures (Critical)**

While testing the complete application, I discovered that the WebSocket connection was **completely non-functional**. The frontend showed "Disconnected" and received no data, despite the backend appearing to run without errors.

**Root Cause Analysis:**

The initial implementation used `eventlet` as the async backend for Flask-SocketIO. During comprehensive testing, I discovered multiple critical issues:

1. **Connection Failures**: The frontend couldn't establish stable WebSocket connections
2. **macOS Compatibility**: `eventlet.monkey_patch()` caused `TypeError: changelist must be an iterable of select.kevent objects` on macOS due to kqueue incompatibility
3. **Debug Mode Conflicts**: Flask's reloader spawned child processes that interfered with eventlet's green threads
4. **Silent Failures**: The backend appeared to run but wasn't actually broadcasting data to connected clients

**Debugging Process:**

```python
# Initial problematic code:
import eventlet
eventlet.monkey_patch()
# ... 
socketio = SocketIO(app, cors_allowed_origins="*")
socketio.run(app, debug=True, port=5000)
```

Testing revealed:
- Backend terminal showed "Client connected" but no "Emitting" messages
- Test client (`test_client.py`) failed with "Connection error"
- Browser console showed repeated "WebSocket is closed before the connection is established"

**Solution Applied:**

Switched to `threading` async mode for cross-platform compatibility:

```python
# Fixed implementation:
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')
socketio.start_background_task(background_thread)
socketio.run(app, debug=True, use_reloader=False, port=5000)
```

**Key Changes:**
1. Removed `eventlet.monkey_patch()` to avoid macOS kqueue conflicts
2. Explicitly set `async_mode='threading'` for standard library compatibility
3. Used `use_reloader=False` to prevent Flask debug mode from interfering with background threads
4. Verified with browser testing that data flows correctly

---

### **Issue #2: Chart Displaying Gaps (UI/UX Issue)**

After fixing the WebSocket connection, I noticed the chart was displaying **visual gaps** when null values were present in the data stream, violating the requirement that "the UI must not crash or display gaps."

**Root Cause:**

The initial sanitization logic only filtered out completely null entries but kept partial nulls:

```javascript
// Initial approach - kept entries with ANY valid price
const valid = buffer.filter(item => {
  const hasValidPrice = ['BTC', 'ETH', 'SOL'].some(asset => 
    item[asset] !== null && item[asset] !== undefined
  );
  return hasValidPrice;
});
// Result: {timestamp: 2, BTC: null, ETH: 2000, SOL: 20} was kept
// This caused gaps in the BTC line on the chart
```

**Problem Identified:**

When Recharts encounters `null` values in a data series, it creates discontinuous lines (gaps), which looks unprofessional and makes it harder to track price trends.

**Solution Applied:**

Implemented **intelligent null value interpolation** in the `sanitizeData()` function:

```javascript
// Enhanced approach - interpolate null values
for (let i = 0; i < unique.length; i++) {
  for (const asset of assets) {
    if (unique[i][asset] === null || unique[i][asset] === undefined) {
      // Find surrounding valid values
      let prevValue = findPreviousValid(unique, i, asset);
      let nextValue = findNextValid(unique, i, asset);
      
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
    }
  }
}
```

Also added `connectNulls={true}` to Recharts `Line` components as a fallback.

**Testing:**

Added comprehensive test case:

```javascript
it('should interpolate null values to prevent gaps', () => {
  const data = [
    { timestamp: 1, BTC: 30000, ETH: 2000, SOL: 20 },
    { timestamp: 2, BTC: null, ETH: 2010, SOL: 21 },
    { timestamp: 3, BTC: 30200, ETH: null, SOL: 22 },
  ];
  const result = sanitizeData(data);
  expect(result[1].BTC).toBe(30100); // Interpolated
  expect(result[2].ETH).toBe(2020);  // Interpolated
});
```

---

### **Issue #3: Unnecessary Dependency (Lodash)**

The AI initially added **Lodash** as a dependency for throttling functionality, despite the project requirements emphasizing custom implementations.

**Problem:**
```json
// Initial package.json included:
"dependencies": {
  "lodash": "^4.17.21",
  // ... other deps
}
```

**Why This Was Wrong:**
1. **Bloat**: Lodash adds ~70KB to the bundle for a single throttle function
2. **Over-engineering**: A simple throttle can be implemented in ~10 lines of code
3. **Against Requirements**: The project specifically aimed to demonstrate custom resilience logic

**Solution Applied:**

Removed Lodash entirely and implemented a custom `useThrottle` hook:

```javascript
// Custom implementation in useCryptoData.js
const useThrottle = (callback, delay) => {
  const lastRun = useRef(Date.now());
  
  return useCallback((...args) => {
    const now = Date.now();
    if (now - lastRun.current >= delay) {
      callback(...args);
      lastRun.current = now;
    }
  }, [callback, delay]);
};
```

**Lesson:** AI tools often reach for popular libraries when simpler solutions exist. Always question dependencies and prefer minimal implementations when appropriate.

---

### **Issue #4: Outdated Package Versions**

The AI generated the project with **outdated package versions**, missing recent improvements and security patches.

**Problems Identified:**

1. **React**: Used React 18 instead of the latest React 19
   - Missed the new React Compiler optimizations
   - Missed improved hydration error handling
   - Missed Actions and useOptimistic features
   
2. **pip**: Used a severely outdated version of pip (21.2.4 vs 25.3 available)
   - **Version Gap**: 21.2.4 (from August 2021) vs 25.3 (latest) - nearly 4 years behind!
   - **Security Vulnerabilities**: Older pip versions may have known security issues
   - **Missing Features**: Performance improvements, better dependency resolution, bug fixes
   - **Compatibility Issues**: May fail to install newer packages or resolve dependencies correctly
   - **Warning Noise**: Every pip command shows an upgrade warning, cluttering output

**Solution Applied:**

Upgrade pip to the latest version:

```bash
python3 -m pip install --upgrade pip
# Upgraded from pip 21.2.4 to pip 25.3
```

**Lesson:** AI training data may be outdated. Always verify package versions against official documentation and use tools like `npm outdated` or `pip list --outdated` to check for updates. For pip specifically, always upgrade it first when setting up a new virtual environment.

---

### **Issue #5: Security Vulnerability (CORS Configuration)**

The AI configured CORS with a **wildcard origin (`*`)**, creating a significant security vulnerability.

**Problem:**

```python
# Insecure configuration:
socketio = SocketIO(app, cors_allowed_origins="*")
```

**Why This Is Dangerous:**
1. **Any Origin Can Connect**: Malicious websites can connect to the WebSocket server
2. **Data Exposure**: Sensitive real-time data could be intercepted by unauthorized clients
3. **CSRF Attacks**: Opens the door to cross-site request forgery
4. **Production Risk**: This configuration should NEVER be used in production

**Better Approach:**

For development, specify explicit origins:

```python
# Development configuration:
socketio = SocketIO(
    app, 
    cors_allowed_origins=["http://localhost:3000", "http://127.0.0.1:3000"]
)
```

For production, use environment variables:

```python
# Production-ready configuration:
import os

ALLOWED_ORIGINS = os.getenv('CORS_ALLOWED_ORIGINS', 'http://localhost:3000').split(',')
socketio = SocketIO(app, cors_allowed_origins=ALLOWED_ORIGINS)
```

**Current Status:** This project uses `cors_allowed_origins="*"` for **development/demo purposes only**. In a production environment, this MUST be changed to specific allowed origins.

**Lesson:** AI prioritizes "making it work" over security. Always review security-sensitive configurations (CORS, authentication, API keys) and follow the principle of least privilege.

---

### **Issue #6: Unused Imports**

The AI included **unused imports** in multiple files, which adds unnecessary clutter to the codebase and can confuse developers about what dependencies are actually needed.

**Problems Identified:**

1. **`backend/app.py`**:
   ```python
   import json      # Never used
   import os        # Never used
   import threading # Never used - Flask-SocketIO handles threading internally
   ```

2. **`backend/test_client.py`**:
   ```python
   import time  # Never used
   ```

**Why This Matters:**

1. **Code Clarity**: Unused imports make it harder to understand what the code actually depends on
2. **Maintenance Burden**: Developers waste time investigating whether these imports are needed
3. **False Dependencies**: Tools that analyze dependencies may flag these as required when they're not
4. **Best Practices**: Clean code principles dictate removing dead code, including unused imports

**Solution Applied:**

Removed all unused imports from the codebase:

```python
# backend/app.py - Cleaned up
import time
import random
from flask import Flask
from flask_socketio import SocketIO
# Removed: json, os, threading

# backend/test_client.py - Cleaned up
import socketio
# Removed: time
```

**Lesson:** AI tools often include imports "just in case" or based on common patterns, even when they're not needed for the specific implementation. Always review and clean up imports after AI-generated code. Use linters like `pylint`, `flake8`, or IDE features to detect unused imports automatically.

---

### **Issue #7: urllib3 v2 Incompatibility with macOS LibreSSL**

The AI-generated dependencies resulted in installing **urllib3 v2.5.0**, which is incompatible with macOS's default LibreSSL, causing warnings during test execution.

**Problem:**

When running pytest, the following warning appears:

```
NotOpenSSLWarning: urllib3 v2 only supports OpenSSL 1.1.1+, currently 
the 'ssl' module is compiled with 'LibreSSL 2.8.3'. 
See: https://github.com/urllib3/urllib3/issues/3020
```

**Root Cause:**

1. **macOS Default SSL**: macOS ships with LibreSSL 2.8.3 (not OpenSSL)
2. **urllib3 v2 Requirement**: urllib3 v2.x requires OpenSSL 1.1.1+ and dropped LibreSSL support
3. **Transitive Dependency**: urllib3 is installed as a dependency of other packages (requests, which is used by Flask/pytest)
4. **AI Oversight**: The AI didn't pin urllib3 to a compatible version in requirements.txt

**Why This Matters:**

1. **Warning Noise**: Clutters test output and CI/CD logs
2. **Potential Instability**: While it works with warnings, it's using an unsupported SSL backend
3. **Future Breaking Changes**: urllib3 may introduce changes that completely break on LibreSSL
4. **Platform Compatibility**: Makes the project less portable across different systems

**Solution Applied:**

Pin urllib3 to v1.x which supports LibreSSL:

```python
# requirements.txt - Updated
flask
flask-socketio
eventlet
pytest
urllib3<2.0.0  # Pin to v1.x for LibreSSL compatibility on macOS
```

**Alternative Solutions:**

1. **Install OpenSSL via Homebrew** (more complex, system-level change):
   ```bash
   brew install openssl
   # Then reinstall Python linked against OpenSSL
   ```

2. **Use Python from python.org** (comes with OpenSSL instead of LibreSSL)

3. **Suppress the warning** (not recommended - hides the issue):
   ```python
   import warnings
   warnings.filterwarnings('ignore', category=NotOpenSSLWarning)
   ```

**Lesson:** AI doesn't consider platform-specific SSL implementations. Always test on the target platform and address compatibility warnings, especially for security-critical libraries like SSL/TLS handlers. Pinning dependency versions prevents unexpected breaking changes.

---

### **Issue #8: SOLID Principles Violations**

The AI-generated `backend/app.py` **severely violated SOLID principles**, resulting in code that is difficult to test, maintain, and extend.

**Problems Identified:**

1. **❌ Single Responsibility Principle (SRP) - Violated**
   
   The `background_thread()` function has multiple responsibilities:
   ```python
   def background_thread():
       # 1. Price generation logic
       # 2. Data payload construction
       # 3. Chaos injection orchestration
       # 4. Message emission/broadcasting
       # 5. Thread management
   ```
   
   **Impact:** Any change to price generation, chaos logic, or emission requires modifying the same function, making it fragile and hard to test in isolation.

2. **⚠️ Open/Closed Principle (OCP) - Partially Violated**
   
   Adding new chaos types requires modifying the `chaos_monkey()` function directly:
   ```python
   def chaos_monkey(data):
       chaos_type = random.choice(['null', 'duplicate', 'out_of_order'])
       # Adding a new type requires editing this function
       if chaos_type == 'null':
           # ...
   ```
   
   **Impact:** No abstraction layer for extending behavior without modification.

3. **❌ Liskov Substitution Principle (LSP) - Not Applicable**
   
   No inheritance or polymorphism is used. Chaos types are handled with conditional logic rather than polymorphic classes.

4. **❌ Interface Segregation Principle (ISP) - Not Applicable**
   
   No interfaces or abstract base classes are defined. Functions are tightly coupled to specific implementations.

5. **❌ Dependency Inversion Principle (DIP) - Violated**
   
   `background_thread()` directly depends on concrete implementations:
   ```python
   def background_thread():
       # ...
       socketio.emit('price_update', msg)  # Hardcoded dependency
   ```
   
   **Impact:** Cannot swap out the message broker, makes unit testing difficult (requires mocking global `socketio`), and creates tight coupling.

**SOLID Compliance Score: 2/10**

**Solution Applied:**

Refactored `app.py` to follow SOLID principles:

1. **Created separate classes** for each responsibility:
   - `Config` - Configuration management
   - `PriceGenerator` - Price generation logic
   - `ChaosStrategy` (ABC) - Abstract base for chaos types
   - `NullChaos`, `DuplicateChaos`, `OutOfOrderChaos`, `NoChaos` - Concrete strategies
   - `ChaosMonkey` - Chaos orchestration with strategy pattern
   - `DataEmitter` - Message emission abstraction
   - `PriceSimulator` - Main orchestrator with dependency injection

2. **Applied Strategy Pattern** for chaos injection:
   ```python
   class ChaosStrategy(ABC):
       @abstractmethod
       def apply(self, data: dict) -> list[dict]:
           pass
   
   class NullChaos(ChaosStrategy):
       def apply(self, data: dict) -> list[dict]:
           # Implementation
   ```

3. **Used Dependency Injection**:
   ```python
   class PriceSimulator:
       def __init__(self, config: Config, generator: PriceGenerator, 
                    monkey: ChaosMonkey, emitter: DataEmitter):
           self.config = config
           self.generator = generator
           self.monkey = monkey
           self.emitter = emitter
   ```

**Benefits of Refactoring:**

1. ✅ **Testability**: Each class can be tested in isolation with mocked dependencies
2. ✅ **Extensibility**: New chaos strategies can be added without modifying existing code
3. ✅ **Maintainability**: Single Responsibility makes code easier to understand and modify
4. ✅ **Flexibility**: Dependencies can be swapped (e.g., different emitters for testing vs production)
5. ✅ **Reusability**: Components like `PriceGenerator` can be reused in other contexts

**Lesson:** AI often generates procedural code that "works" but lacks proper object-oriented design. Always review AI-generated code for architectural quality, not just functionality. SOLID principles are essential for maintainable, professional-grade software.

---

### **Lessons Learned:**

1. **End-to-End Testing is Critical**: Code that "runs" isn't the same as code that "works" - both issues were only caught through comprehensive browser testing
2. **Platform-Specific Constraints**: AI-generated code may not account for OS-specific issues (eventlet on macOS)
3. **Requirements Matter**: "No gaps" means implementing interpolation, not just filtering nulls
4. **Test Coverage**: Writing tests for edge cases (null handling, interpolation) catches issues early
5. **Dependency Hygiene**: Question every dependency - prefer custom implementations for simple utilities
6. **Version Management**: Always verify AI-suggested package versions against latest stable releases
7. **Security First**: AI may prioritize convenience over security - always audit security-sensitive configurations
8. **Architectural Quality**: AI generates procedural code that works but often lacks proper OOP design and SOLID principles
9. **AI Limitations**: AI tools generate syntactically correct code but may miss:
   - Runtime platform constraints
   - UX requirements (visual gaps)
   - Production-quality data handling
   - Security best practices
   - Modern package versions
   - Unused imports and dead code
   - Platform-specific compatibility (SSL libraries, OS differences)
   - Proper architectural design (SOLID principles, design patterns)

This experience reinforced that AI is a powerful accelerator, but critical thinking, thorough testing, security awareness, architectural expertise, and domain knowledge are essential for production-ready code.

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
