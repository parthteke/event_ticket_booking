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
      className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      onSubmit={handleSubmit}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label
          className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-800"
          htmlFor="event-search-name"
        >
          Event name
          <input
            autoComplete="off"
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 sm:text-sm"
            id="event-search-name"
            name="name"
            onChange={handleChange}
            type="search"
            value={values.name}
          />
        </label>
        <label
          className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-800"
          htmlFor="event-search-venue"
        >
          Venue
          <input
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 sm:text-sm"
            id="event-search-venue"
            name="venue"
            onChange={handleChange}
            type="search"
            value={values.venue}
          />
        </label>
        <label
          className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-800"
          htmlFor="event-search-category"
        >
          Category
          <input
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 sm:text-sm"
            id="event-search-category"
            name="category"
            onChange={handleChange}
            type="search"
            value={values.category}
          />
        </label>
        <label
          className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-800"
          htmlFor="event-search-start-date"
        >
          Start date
          <input
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 sm:text-sm"
            id="event-search-start-date"
            name="start_date"
            onChange={handleChange}
            type="date"
            value={values.start_date}
          />
        </label>
        <label
          className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-800"
          htmlFor="event-search-end-date"
        >
          End date
          <input
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 sm:text-sm"
            id="event-search-end-date"
            name="end_date"
            onChange={handleChange}
            type="date"
            value={values.end_date}
          />
        </label>
        <label
          className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-800"
          htmlFor="event-search-min-price"
        >
          Minimum price
          <input
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 sm:text-sm"
            id="event-search-min-price"
            min="0"
            name="min_price"
            onChange={handleChange}
            step="0.01"
            type="number"
            value={values.min_price}
          />
        </label>
        <label
          className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-800"
          htmlFor="event-search-max-price"
        >
          Maximum price
          <input
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 sm:text-sm"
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
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <button
          className="min-h-11 rounded-lg bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          type="submit"
        >
          Search events
        </button>
        <button
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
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
