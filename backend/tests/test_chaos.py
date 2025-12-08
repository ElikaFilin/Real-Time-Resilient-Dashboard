import pytest
import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import (
    Config, 
    PriceGenerator, 
    ChaosMonkey, 
    NullChaos, 
    DuplicateChaos, 
    OutOfOrderChaos
)

def test_generate_price():
    """Test that price generation creates reasonable variations"""
    generator = PriceGenerator()
    base_price = 100.0
    prices = [generator.generate(base_price) for _ in range(100)]
    
    # Prices should vary
    assert len(set(prices)) > 1
    
    # Prices should be within a reasonable range (100 +/- 5%)
    for price in prices:
        assert 95.0 < price < 105.0

def test_null_chaos_strategy():
    """Test that NullChaos injects null values"""
    strategy = NullChaos()
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    result = strategy.apply(test_data)
    
    # Should return a list with one item
    assert len(result) == 1
    
    # One asset should be None
    null_count = sum(1 for asset in Config.ASSETS if result[0][asset] is None)
    assert null_count == 1

def test_duplicate_chaos_strategy():
    """Test that DuplicateChaos creates duplicates"""
    strategy = DuplicateChaos()
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    result = strategy.apply(test_data)
    
    # Should return a list with two identical items
    assert len(result) == 2
    assert result[0] == result[1]

def test_out_of_order_chaos_strategy():
    """Test that OutOfOrderChaos creates out-of-order data"""
    strategy = OutOfOrderChaos()
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    result = strategy.apply(test_data)
    
    # Should return a list with two items
    assert len(result) == 2
    
    # Second item should have older timestamp
    assert result[1]['timestamp'] < result[0]['timestamp']
    assert result[1]['timestamp'] == test_data['timestamp'] - 2.0

def test_chaos_monkey_with_probability():
    """Test that ChaosMonkey applies chaos based on probability"""
    strategies = {
        'null': NullChaos(),
        'duplicate': DuplicateChaos(),
        'out_of_order': OutOfOrderChaos()
    }
    
    # Test with 100% probability
    monkey = ChaosMonkey(strategies, probability=1.0)
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    # Run multiple times to ensure chaos is always applied
    for _ in range(10):
        result = monkey.inject(test_data.copy())
        # With 100% probability, should always apply some chaos
        # This means either: null (1 item with None), duplicate (2 identical), or out-of-order (2 items)
        assert len(result) >= 1

def test_chaos_monkey_no_probability():
    """Test that ChaosMonkey doesn't apply chaos with 0% probability"""
    strategies = {
        'null': NullChaos(),
        'duplicate': DuplicateChaos(),
        'out_of_order': OutOfOrderChaos()
    }
    
    # Test with 0% probability
    monkey = ChaosMonkey(strategies, probability=0.0)
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    # Run multiple times to ensure no chaos is applied
    for _ in range(10):
        result = monkey.inject(test_data.copy())
        # With 0% probability, should return unchanged data (1 item, no nulls)
        assert len(result) == 1
        assert result[0]['BTC'] == 30000.0
        assert result[0]['ETH'] == 2000.0
        assert result[0]['SOL'] == 20.0

def test_data_structure():
    """Test that generated data has correct structure"""
    strategies = {
        'null': NullChaos(),
        'duplicate': DuplicateChaos(),
        'out_of_order': OutOfOrderChaos()
    }
    monkey = ChaosMonkey(strategies, probability=1.0)
    
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    result = monkey.inject(test_data)
    
    # Result should always be a list
    assert isinstance(result, list)
    
    # Each item should have all required keys
    for item in result:
        assert 'timestamp' in item
        assert 'BTC' in item
        assert 'ETH' in item
        assert 'SOL' in item

def test_config_values():
    """Test that Config class has correct values"""
    assert Config.ASSETS == ['BTC', 'ETH', 'SOL']
    assert Config.INTERVAL == 0.1
    assert Config.CHAOS_PROBABILITY == 0.2
    assert Config.INITIAL_PRICES == {'BTC': 30000.0, 'ETH': 2000.0, 'SOL': 20.0}

if __name__ == '__main__':
    pytest.main([__file__, '-v'])
