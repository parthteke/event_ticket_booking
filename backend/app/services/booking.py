def validate_booking(tickets, available_seats):
    if isinstance(tickets, bool) or not isinstance(tickets, int):
        return False
    return 1 <= tickets <= available_seats