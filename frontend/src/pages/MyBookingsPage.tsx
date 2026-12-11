import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { cancelBookingApi, fetchMyBookingsApi } from '../api/client';
import { useAuth } from '../context/useAuth';
import type { BookingWithEvent } from '../types/api';
import { formatEventDate, formatPrice } from '../utils/format';

export function MyBookingsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [loading, setLoading] = useState(Boolean(user));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  useEffect(() => {
    if (!user) {
      return;
    }

    let cancelled = false;

    fetchMyBookingsApi()
      .then((res) => {
        if (!cancelled) {
          setBookings(res.bookings);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load bookings'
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
  }, [user]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  async function handleCancel(bookingId: number) {
    setError(null);
    setNotice(null);
    setCancellingId(bookingId);

    try {
      await cancelBookingApi(bookingId);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId ? { ...item, status: 'CANCELLED' } : item
        )
      );
      setNotice('Booking cancelled and seats have been restored.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed');
    } finally {
      setCancellingId(null);
    }
  }

  if (loading) {
    return <p className="subtitle">Loading your bookings...</p>;
  }

  return (
    <section className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Bookings</h1>
          <p className="subtitle">
            Track your reserved tickets or cancel confirmed bookings.
          </p>
        </div>

        <Link to="/" className="btn btn-secondary">
          Browse Events
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {bookings.length === 0 ? (
        <div className="card stack">
          <h2>No bookings yet</h2>
          <p className="subtitle">
            Find an upcoming event and book your first ticket.
          </p>
          <div>
            <Link to="/" className="btn btn-primary">
              Explore Events
            </Link>
          </div>
        </div>
      ) : (
        <div className="stack">
          {bookings.map((booking) => {
            const isConfirmed = booking.status === 'CONFIRMED';
            const hasStarted = new Date(booking.event_date).getTime() <= Date.now();
            const canCancel = isConfirmed && !hasStarted;

            return (
              <article key={booking.id} className="card stack">
                <div className="row-between">
                  <div>
                    <h2>
                      <Link
                        to={`/events/${booking.event_id}`}
                        className="link-text"
                      >
                        {booking.event_title}
                      </Link>
                    </h2>
                    <p className="subtitle">
                      {booking.event_venue} &middot;{' '}
                      {formatEventDate(booking.event_date)}
                    </p>
                  </div>

                  <span
                    className={`badge ${
                      isConfirmed ? 'badge-confirmed' : 'badge-cancelled'
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>

                <div className="row-between">
                  <div className="row">
                    <span>
                      <strong>Seats:</strong> {booking.seat_count}
                    </span>
                    <span>
                      <strong>Total:</strong>{' '}
                      {formatPrice(booking.total_price_cents)}
                    </span>
                    <span className="subtitle">
                      Booked on {formatEventDate(booking.created_at)}
                    </span>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                    >
                      {cancellingId === booking.id
                        ? 'Cancelling...'
                        : 'Cancel Booking'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
