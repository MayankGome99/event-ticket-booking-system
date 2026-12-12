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
  const [confirmCancelBooking, setConfirmCancelBooking] =
    useState<BookingWithEvent | null>(null);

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
      const res = await cancelBookingApi(bookingId);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId ? { ...item, status: res.booking.status } : item
        )
      );
      setNotice('Booking cancelled and seats restored to the event.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to cancel booking'
      );
    } finally {
      setCancellingId(null);
      setConfirmCancelBooking(null);
    }
  }

  return (
    <section className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Bookings</h1>
          <p className="subtitle">
            View your reserved tickets or cancel before an event starts.
          </p>
        </div>

        <Link to="/" className="btn btn-secondary">
          Browse Events
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {loading ? (
        <p className="subtitle">Loading your bookings...</p>
      ) : bookings.length === 0 ? (
        <div className="card stack">
          <h2>No bookings yet</h2>
          <p className="subtitle">
            Explore upcoming events and reserve your first seats.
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
            const canCancel =
              isConfirmed &&
              new Date(booking.event_date).getTime() > Date.now();

            return (
              <article key={booking.id} className="card stack">
                <div className="row-between">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {booking.event_name}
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
                  <div className="text-sm text-slate-700">
                    <strong>
                      {booking.seat_count}{' '}
                      {booking.seat_count === 1 ? 'seat' : 'seats'}
                    </strong>{' '}
                    &middot; Total:{' '}
                    <strong>{formatPrice(booking.total_price_cents)}</strong>
                  </div>

                  {canCancel ? (
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={cancellingId === booking.id}
                      onClick={() => setConfirmCancelBooking(booking)}
                    >
                      {cancellingId === booking.id
                        ? 'Cancelling...'
                        : 'Cancel Booking'}
                    </button>
                  ) : (
                    isConfirmed && (
                      <span className="subtitle">Event already started</span>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {confirmCancelBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-modal-title"
        >
          <div className="card stack w-full max-w-md">
            <h2
              id="cancel-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Cancel Booking
            </h2>
            <p className="text-sm text-slate-600">
              Are you sure you want to cancel your booking of{' '}
              <strong>
                {confirmCancelBooking.seat_count}{' '}
                {confirmCancelBooking.seat_count === 1 ? 'seat' : 'seats'}
              </strong>{' '}
              for <strong>{confirmCancelBooking.event_name}</strong> (
              {formatPrice(confirmCancelBooking.total_price_cents)})? Your seats
              will be released back to the event.
            </p>
            <div className="row justify-end">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={cancellingId === confirmCancelBooking.id}
                onClick={() => setConfirmCancelBooking(null)}
              >
                Keep Booking
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={cancellingId === confirmCancelBooking.id}
                onClick={() => handleCancel(confirmCancelBooking.id)}
              >
                {cancellingId === confirmCancelBooking.id
                  ? 'Cancelling...'
                  : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
