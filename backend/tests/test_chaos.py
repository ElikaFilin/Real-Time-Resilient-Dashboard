import pytest
import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import generate_price, chaos_monkey, ASSETS

def test_generate_price():
    """Test that price generation creates reasonable variations"""
    base_price = 100.0
    prices = [generate_price(base_price) for _ in range(100)]
    
    # Prices should vary
    assert len(set(prices)) > 1
    
    # Prices should be within a reasonable range (100 +/- 5%)
    for price in prices:
        assert 95.0 < price < 105.0

def test_chaos_monkey_null():
    """Test that chaos_monkey can inject null values"""
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    # Run chaos_monkey many times to statistically get a null
    null_count = 0
    for _ in range(100):
        result = chaos_monkey(test_data.copy())
        # Check if any asset is None
        for asset in ASSETS:
            if result[0][asset] is None:
                null_count += 1
                break
    
    # Should have at least some null injections
    assert null_count > 0

def test_chaos_monkey_duplicate():
    """Test that chaos_monkey can create duplicates"""
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    # Run chaos_monkey many times to statistically get a duplicate
    duplicate_count = 0
    for _ in range(100):
        result = chaos_monkey(test_data.copy())
        if len(result) == 2 and result[0] == result[1]:
            duplicate_count += 1
    
    # Should have at least some duplicates
    assert duplicate_count > 0

def test_chaos_monkey_out_of_order():
    """Test that chaos_monkey can create out-of-order data"""
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    # Run chaos_monkey many times to statistically get out-of-order
    out_of_order_count = 0
    for _ in range(100):
        result = chaos_monkey(test_data.copy())
        if len(result) == 2 and result[1]['timestamp'] < result[0]['timestamp']:
            out_of_order_count += 1
    
    # Should have at least some out-of-order data
    assert out_of_order_count > 0

def test_data_structure():
    """Test that generated data has correct structure"""
    test_data = {
        'timestamp': 1234567890.0,
        'BTC': 30000.0,
        'ETH': 2000.0,
        'SOL': 20.0
    }
    
    result = chaos_monkey(test_data)
    
    # Result should always be a list
    assert isinstance(result, list)
    
    # Each item should have all required keys
    for item in result:
        assert 'timestamp' in item
        assert 'BTC' in item
        assert 'ETH' in item
        assert 'SOL' in item

if __name__ == '__main__':
    pytest.main([__file__, '-v'])
