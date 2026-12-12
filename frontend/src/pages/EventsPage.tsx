import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchEventsApi } from '../api/client';
import { useAuth } from '../context/useAuth';
import type { EventItem } from '../types/api';
import { formatEventDate, formatPrice } from '../utils/format';

export function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchEventsApi()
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
  }, []);

  if (loading) {
    return <p className="subtitle">Loading events...</p>;
  }

  return (
    <section className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Upcoming Events</h1>
          <p className="subtitle">Browse live events and reserve your seats.</p>
        </div>

        {user?.role === 'ADMIN' && (
          <Link to="/admin" className="btn btn-primary">
            Manage Events
          </Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {!error && events.length === 0 ? (
        <div className="card stack">
          <h2>No events available yet</h2>
          <p className="subtitle">
            {user?.role === 'ADMIN'
              ? 'Head over to the Admin panel to create your first event.'
              : 'Check back soon for upcoming shows and concerts.'}
          </p>
        </div>
      ) : (
        <div className="grid">
          {events.map((event) => {
            const soldOut = event.available_seats === 0;

            return (
              <article key={event.id} className="card stack">
                <div className="row-between">
                  <div>
                    <p className="subtitle">
                      {event.event_code} &middot; {event.category}
                    </p>
                    <h2>{event.name}</h2>
                  </div>
                  <span
                    className={`badge ${
                      soldOut ? 'badge-soldout' : 'badge-confirmed'
                    }`}
                  >
                    {soldOut
                      ? 'SOLD OUT'
                      : `${event.available_seats} / ${event.total_seats} left`}
                  </span>
                </div>

                {event.description && (
                  <p className="subtitle">{event.description}</p>
                )}

                <div className="stack" style={{ gap: '0.25rem' }}>
                  <p>
                    <strong>Venue:</strong> {event.venue}
                  </p>
                  <p>
                    <strong>Date:</strong> {formatEventDate(event.event_date)}
                  </p>
                </div>

                <div className="row-between" style={{ marginTop: 'auto' }}>
                  <strong>{formatPrice(event.price_cents)} / seat</strong>
                  <Link
                    to={`/events/${event.id}`}
                    className={`btn ${soldOut ? 'btn-secondary' : 'btn-primary'}`}
                  >
                    {soldOut ? 'View Details' : 'Book Tickets'}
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
