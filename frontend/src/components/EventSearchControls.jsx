import { useState } from 'react'

const EMPTY_FILTERS = {
  name: '',
  venue: '',
  category: '',
  start_date: '',
  end_date: '',
  min_price: '',
  max_price: '',
}

function EventSearchControls({ onSearch }) {
  const [values, setValues] = useState(EMPTY_FILTERS)

  function handleChange(event) {
    const { name, value } = event.target
    setValues((currentValues) => ({ ...currentValues, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    const filters = Object.fromEntries(
      Object.entries(values)
        .filter(([, value]) => value.trim())
        .map(([name, value]) => {
          if (name === 'start_date') {
            return [name, `${value}T00:00:00.000Z`]
          }
          if (name === 'end_date') {
            return [name, `${value}T23:59:59.999999Z`]
          }
          return [name, value.trim()]
        }),
    )

    onSearch(filters)
  }

  function handleClear() {
    setValues(EMPTY_FILTERS)
    onSearch({})
  }

  return (
    <form
      aria-label="Search and filter events"
      className="events-search"
      onSubmit={handleSubmit}
    >
      <div className="events-search__fields">
        <label className="form-field" htmlFor="event-search-name">
          Event name
          <input
            autoComplete="off"
            className="events-search__input"
            id="event-search-name"
            name="name"
            onChange={handleChange}
            type="search"
            value={values.name}
          />
        </label>
        <label className="form-field" htmlFor="event-search-venue">
          Venue
          <input
            className="events-search__input"
            id="event-search-venue"
            name="venue"
            onChange={handleChange}
            type="search"
            value={values.venue}
          />
        </label>
        <label className="form-field" htmlFor="event-search-category">
          Category
          <input
            className="events-search__input"
            id="event-search-category"
            name="category"
            onChange={handleChange}
            type="search"
            value={values.category}
          />
        </label>
        <label className="form-field" htmlFor="event-search-start-date">
          Start date
          <input
            className="events-search__input"
            id="event-search-start-date"
            name="start_date"
            onChange={handleChange}
            type="date"
            value={values.start_date}
          />
        </label>
        <label className="form-field" htmlFor="event-search-end-date">
          End date
          <input
            className="events-search__input"
            id="event-search-end-date"
            name="end_date"
            onChange={handleChange}
            type="date"
            value={values.end_date}
          />
        </label>
        <label className="form-field" htmlFor="event-search-min-price">
          Minimum price
          <input
            className="events-search__input"
            id="event-search-min-price"
            min="0"
            name="min_price"
            onChange={handleChange}
            step="0.01"
            type="number"
            value={values.min_price}
          />
        </label>
        <label className="form-field" htmlFor="event-search-max-price">
          Maximum price
          <input
            className="events-search__input"
            id="event-search-max-price"
            min="0"
            name="max_price"
            onChange={handleChange}
            step="0.01"
            type="number"
            value={values.max_price}
          />
        </label>
      </div>
      <div className="events-search__actions">
        <button className="events-search__submit" type="submit">
          Search events
        </button>
        <button
          className="events-search__clear"
          onClick={handleClear}
          type="button"
        >
          Clear filters
        </button>
      </div>
    </form>
  )
}

export default EventSearchControls
