import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { fetchEventsApi, type EventQueryFilters } from '../api/client';
import { useAuth } from '../context/useAuth';
import type { EventItem } from '../types/api';
import { formatEventDate, formatPrice } from '../utils/format';

export function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(Boolean(user));
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<EventQueryFilters>({});

  useEffect(() => {
    if (!user) {
      return;
    }

    let cancelled = false;

    fetchEventsApi(appliedFilters)
      .then((res) => {
        if (!cancelled) {
          setEvents(res.events);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load events');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, appliedFilters]);

  function handleApplyFilters(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setAppliedFilters({ search, category, date });
  }

  function handleResetFilters() {
    setSearch('');
    setCategory('');
    setDate('');
    setError(null);
    setLoading(true);
    setAppliedFilters({});
  }

  if (!user) {
    return (
      <section className="card stack">
        <h1 className="page-title">Upcoming Events</h1>
        <p className="subtitle">
          Sign in or create an account to browse upcoming events and reserve tickets.
        </p>
        <div className="row">
          <Link to="/login" className="btn btn-primary">
            Sign In
          </Link>
          <Link to="/register" className="btn btn-secondary">
            Create Account
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Upcoming Events</h1>
          <p className="subtitle">Browse live events and reserve your seats.</p>
        </div>

        {user.role === 'ADMIN' && (
          <Link to="/admin" className="btn btn-primary">
            Manage Events
          </Link>
        )}
      </div>

      <form className="card stack" onSubmit={handleApplyFilters}>
        <div className="row">
          <div className="form-group" style={{ flex: 2 }}>
            <label htmlFor="filter-search">Search</label>
            <input
              id="filter-search"
              type="text"
              className="input"
              placeholder="Name, venue, or event code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ flex: 1 }}>
            <label htmlFor="filter-category">Category</label>
            <input
              id="filter-category"
              type="text"
              className="input"
              placeholder="e.g. Concert"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ flex: 1 }}>
            <label htmlFor="filter-date">Date</label>
            <input
              id="filter-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        <div className="row">
          <button type="submit" className="btn btn-primary">
            Filter Events
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleResetFilters}
          >
            Reset
          </button>
        </div>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="subtitle">Loading events...</p>
      ) : !error && events.length === 0 ? (
        <div className="card stack">
          <h2>No matching upcoming events</h2>
          <p className="subtitle">
            {user.role === 'ADMIN'
              ? 'Try clearing your filters or create a new event in the Admin panel.'
              : 'Try adjusting your search filters or check back soon.'}
          </p>
        </div>
      ) : (
        <div className="grid">
          {events.map((event) => {
            const hasStarted = new Date(event.event_date).getTime() <= Date.now();
            const soldOut = event.available_seats === 0;
            const bookingClosed = hasStarted || soldOut;

            return (
              <article key={event.id} className="card stack">
                <div className="row-between">
                  <div>
                    <p className="subtitle">
                      {event.event_code} &middot; {event.category}
                    </p>
                    <h2 className="text-lg font-semibold text-slate-900">{event.name}</h2>
                  </div>
                  <span
                    className={`badge ${
                      bookingClosed ? 'badge-soldout' : 'badge-confirmed'
                    }`}
                  >
                    {hasStarted
                      ? 'EVENT STARTED'
                      : soldOut
                        ? 'SOLD OUT'
                        : `${event.available_seats} / ${event.total_seats} left`}
                  </span>
                </div>

                {event.description && (
                  <p className="subtitle">{event.description}</p>
                )}

                <div className="stack gap-1 text-sm text-slate-700">
                  <p>
                    <strong>Venue:</strong> {event.venue}
                  </p>
                  <p>
                    <strong>Date:</strong> {formatEventDate(event.event_date)}
                  </p>
                </div>

                <div className="row-between mt-auto">
                  <strong>{formatPrice(event.price_cents)} / seat</strong>
                  <Link
                    to={`/events/${event.id}`}
                    className={`btn ${bookingClosed ? 'btn-secondary' : 'btn-primary'}`}
                  >
                    {bookingClosed ? 'View Details' : 'Book Tickets'}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
