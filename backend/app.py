import time
import random
from abc import ABC, abstractmethod
from flask import Flask
from flask_socketio import SocketIO

# --- Configuration ---
class Config:
    """Centralized configuration for the application."""
    ASSETS = ['BTC', 'ETH', 'SOL']
    INTERVAL = 0.1  # 100ms
    CHAOS_PROBABILITY = 0.2  # 20% chance of chaos
    INITIAL_PRICES = {'BTC': 30000.0, 'ETH': 2000.0, 'SOL': 20.0}

# --- Price Generation ---
class PriceGenerator:
    """Handles price generation logic using random walk."""
    
    def generate(self, base_price: float) -> float:
        """Simulates a random walk price movement.
        
        Args:
            base_price: The current price to base the new price on
            
        Returns:
            New price after applying random change
        """
        change = random.uniform(-0.005, 0.005)  # +/- 0.5%
        return base_price * (1 + change)

# --- Chaos Injection ---
class ChaosStrategy(ABC):
    """Abstract base class for chaos injection strategies."""
    
    @abstractmethod
    def apply(self, data: dict) -> list[dict]:
        """Apply chaos to the data.
        
        Args:
            data: The original data payload
            
        Returns:
            List of data payloads (may be modified or duplicated)
        """
        pass

class NullChaos(ChaosStrategy):
    """Injects null values into random asset prices."""
    
    def apply(self, data: dict) -> list[dict]:
        data_copy = data.copy()
        asset = random.choice(Config.ASSETS)
        data_copy[asset] = None
        return [data_copy]

class DuplicateChaos(ChaosStrategy):
    """Creates duplicate data entries."""
    
    def apply(self, data: dict) -> list[dict]:
        return [data.copy(), data.copy()]

class OutOfOrderChaos(ChaosStrategy):
    """Creates out-of-order data by generating old timestamps."""
    
    def apply(self, data: dict) -> list[dict]:
        current_data = data.copy()
        old_data = data.copy()
        old_data['timestamp'] = data['timestamp'] - 2.0  # 2 seconds ago
        return [current_data, old_data]

class NoChaos(ChaosStrategy):
    """Default strategy that returns data unchanged."""
    
    def apply(self, data: dict) -> list[dict]:
        return [data.copy()]

class ChaosMonkey:
    """Orchestrates chaos injection using different strategies."""
    
    def __init__(self, strategies: dict[str, ChaosStrategy], probability: float):
        """Initialize the chaos monkey.
        
        Args:
            strategies: Dictionary mapping strategy names to strategy instances
            probability: Probability (0-1) of applying chaos
        """
        self.strategies = strategies
        self.probability = probability
        self.strategy_names = list(strategies.keys())

    def inject(self, data: dict) -> list[dict]:
        """Inject chaos into data based on probability.
        
        Args:
            data: The original data payload
            
        Returns:
            List of data payloads (potentially modified or duplicated)
        """
        if random.random() < self.probability:
            chaos_type = random.choice(self.strategy_names)
            strategy = self.strategies[chaos_type]
            return strategy.apply(data)
        return NoChaos().apply(data)

# --- Data Emission ---
class DataEmitter:
    """Handles emission of data through WebSocket."""
    
    def __init__(self, socketio_instance):
        """Initialize the emitter.
        
        Args:
            socketio_instance: The Flask-SocketIO instance to use for emission
        """
        self.socketio = socketio_instance

    def emit(self, event: str, data: dict):
        """Emit data through WebSocket.
        
        Args:
            event: The event name
            data: The data payload to emit
        """
        print(f"Emitting: {data}")  # Debug log
        self.socketio.emit(event, data)

# --- Price Simulator ---
class PriceSimulator:
    """Main orchestrator for price simulation, chaos injection, and data emission."""
    
    def __init__(self, config: Config, generator: PriceGenerator, 
                 monkey: ChaosMonkey, emitter: DataEmitter):
        """Initialize the price simulator.
        
        Args:
            config: Configuration instance
            generator: Price generator instance
            monkey: Chaos monkey instance
            emitter: Data emitter instance
        """
        self.config = config
        self.generator = generator
        self.monkey = monkey
        self.emitter = emitter
        self.prices = self.config.INITIAL_PRICES.copy()

    def run(self):
        """Main loop that generates and emits price data."""
        while True:
            time.sleep(self.config.INTERVAL)

            # Update prices
            for asset in self.config.ASSETS:
                self.prices[asset] = self.generator.generate(self.prices[asset])

            # Create payload
            timestamp = time.time()
            payload = {'timestamp': timestamp, **self.prices}

            # Chaos Injection
            messages_to_emit = self.monkey.inject(payload)

            # Emit data
            for msg in messages_to_emit:
                self.emitter.emit('price_update', msg)

# --- Flask App Setup ---
app = Flask(__name__)
# Allow all origins for development simplicity
# Force threading mode to avoid eventlet/gevent issues on macOS
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

# --- WebSocket Handlers ---
@socketio.on('connect')
def handle_connect():
    """Handle client connection."""
    print('Client connected')

@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection."""
    print('Client disconnected')

# --- Main Execution ---
if __name__ == '__main__':
    # Initialize components with dependency injection
    config = Config()
    price_generator = PriceGenerator()
    chaos_strategies = {
        'null': NullChaos(),
        'duplicate': DuplicateChaos(),
        'out_of_order': OutOfOrderChaos()
    }
    chaos_monkey = ChaosMonkey(chaos_strategies, config.CHAOS_PROBABILITY)
    data_emitter = DataEmitter(socketio)
    
    simulator = PriceSimulator(config, price_generator, chaos_monkey, data_emitter)

    # Start background thread
    socketio.start_background_task(simulator.run)
    
    # Disable reloader to prevent background thread issues
    socketio.run(app, debug=True, use_reloader=False, port=5000)
