import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { createBookingApi, fetchEventByIdApi } from '../api/client';
import { useAuth } from '../context/useAuth';
import type { EventItem } from '../types/api';
import { formatEventDate, formatPrice } from '../utils/format';

export function EventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const eventId = Number(id);
  const validId = Number.isInteger(eventId) && eventId > 0;

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(validId);
  const [loadError, setLoadError] = useState<string | null>(
    validId ? null : 'Invalid event ID'
  );

  const [seatCount, setSeatCount] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!validId) {
      return;
    }

    let cancelled = false;

    fetchEventByIdApi(eventId)
      .then((res) => {
        if (!cancelled) {
          setEvent(res.event);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Failed to load event'
          );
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
  }, [eventId, validId]);

  async function refreshEvent(): Promise<void> {
    try {
      const res = await fetchEventByIdApi(eventId);
      setEvent(res.event);
    } catch {
      // Keep current state if background refresh fails
    }
  }

  async function handleBook(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event) {
      return;
    }

    setBookingError(null);
    setBookingSuccess(null);
    setSubmitting(true);

    try {
      const res = await createBookingApi(event.id, seatCount);
      setBookingSuccess(
        `Booked ${res.booking.seat_count} seat(s) for ${formatPrice(
          res.booking.total_price_cents
        )}!`
      );
      setSeatCount(1);
      await refreshEvent();
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Booking failed');
      await refreshEvent();
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="subtitle">Loading event details...</p>;
  }

  if (loadError || !event) {
    return (
      <section className="card stack">
        <div className="alert alert-error">{loadError ?? 'Event not found'}</div>
        <div>
          <Link to="/" className="btn btn-secondary">
            Back to Events
          </Link>
        </div>
      </section>
    );
  }

  const hasStarted = new Date(event.event_date).getTime() <= Date.now();
  const soldOut = event.available_seats === 0;
  const totalPriceCents = event.price_cents * seatCount;

  return (
    <section className="stack">
      <div>
        <Link to="/" className="link-text">
          &larr; Back to Events
        </Link>
      </div>

      <article className="card stack">
        <div className="row-between">
          <div>
            <p className="subtitle">
              {event.event_code} &middot; {event.category}
            </p>
            <h1 className="page-title">{event.name}</h1>
          </div>
          <span
            className={`badge ${
              hasStarted || soldOut ? 'badge-soldout' : 'badge-confirmed'
            }`}
          >
            {hasStarted
              ? 'EVENT STARTED'
              : soldOut
                ? 'SOLD OUT'
                : `${event.available_seats} of ${event.total_seats} seats available`}
          </span>
        </div>

        {event.description && <p className="text-slate-700">{event.description}</p>}

        <div className="stack gap-1.5 text-sm text-slate-700">
          <p>
            <strong>Venue:</strong> {event.venue}
          </p>
          <p>
            <strong>Date &amp; Time:</strong> {formatEventDate(event.event_date)}
          </p>
          <p>
            <strong>Price:</strong> {formatPrice(event.price_cents)} per seat
          </p>
        </div>
      </article>

      <section className="card stack">
        <h2 className="text-lg font-semibold text-slate-900">Reserve Tickets</h2>

        {bookingError && <div className="alert alert-error">{bookingError}</div>}
        {bookingSuccess && (
          <div className="alert alert-success">
            {bookingSuccess}{' '}
            <Link to="/bookings" className="link-text">
              View My Bookings
            </Link>
          </div>
        )}

        {hasStarted ? (
          <p className="subtitle">
            Booking is closed because this event has already started.
          </p>
        ) : soldOut ? (
          <p className="subtitle">This event is currently sold out.</p>
        ) : !user ? (
          <p className="subtitle">
            Please{' '}
            <Link to="/login" className="link-text">
              sign in
            </Link>{' '}
            or{' '}
            <Link to="/register" className="link-text">
              create an account
            </Link>{' '}
            to book seats.
          </p>
        ) : (
          <form className="stack" onSubmit={handleBook}>
            <div className="form-group max-w-48">
              <label htmlFor="seat-count">Number of seats</label>
              <input
                id="seat-count"
                type="number"
                className="input"
                min={1}
                max={event.available_seats}
                value={seatCount}
                onChange={(e) =>
                  setSeatCount(Math.max(1, Number(e.target.value) || 1))
                }
                required
              />
            </div>

            <p className="text-sm text-slate-800">
              <strong>Total:</strong> {formatPrice(totalPriceCents)}
            </p>

            <div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Booking...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        )}
      </section>
    </section>
  );
}
