
from app.services.booking import validate_booking

def test_zero_tickets():
    assert validate_booking(0, 10) is False


def test_negative_tickets():
    assert validate_booking(-1, 10) is False


def test_more_tickets_than_available_seats():
    assert validate_booking(11, 10) is False

def test_valid_booking():
    assert validate_booking(2, 10) is True

def test_decimal_tickets_are_rejected():
    assert validate_booking(1.5, 10) is False


def test_string_tickets_are_rejected():
    assert validate_booking("2", 10) is False
