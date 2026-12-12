import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import {
  addEventSeatsApi,
  createEventApi,
  deleteEventApi,
  fetchEventsApi,
  updateEventApi,
} from '../api/client';
import { useAuth } from '../context/useAuth';
import type { EventItem } from '../types/api';
import { formatEventDate, formatPrice } from '../utils/format';

function toDateTimeLocalValue(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminEventsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(isAdmin);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [venue, setVenue] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [totalSeats, setTotalSeats] = useState('50');
  const [priceInr, setPriceInr] = useState('500');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteEvent, setConfirmDeleteEvent] = useState<EventItem | null>(
    null
  );
  const [seatInputs, setSeatInputs] = useState<Record<number, string>>({});
  const [addingSeatsId, setAddingSeatsId] = useState<number | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }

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
  }, [isAdmin]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  function resetForm() {
    setEditingId(null);
    setEventCode('');
    setName('');
    setCategory('');
    setDescription('');
    setVenue('');
    setEventDate('');
    setTotalSeats('50');
    setPriceInr('500');
  }

  function startEdit(event: EventItem) {
    setError(null);
    setNotice(null);
    setEditingId(event.id);
    setEventCode(event.event_code);
    setName(event.name);
    setCategory(event.category);
    setDescription(event.description ?? '');
    setVenue(event.venue);
    setEventDate(toDateTimeLocalValue(event.event_date));
    setTotalSeats(String(event.total_seats));
    setPriceInr(String(event.price_cents / 100));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsedDate = new Date(eventDate);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getFullYear() > 9999) {
      setError('Please select a valid 4-digit year event date and time.');
      return;
    }

    const payload = {
      event_code: eventCode.trim(),
      name: name.trim(),
      category: category.trim(),
      description: description.trim(),
      venue: venue.trim(),
      event_date: parsedDate.toISOString(),
      total_seats: Number(totalSeats),
      price_cents: Math.round(Number(priceInr) * 100),
    };

    setSubmitting(true);

    try {
      if (editingId !== null) {
        const res = await updateEventApi(editingId, payload);
        setEvents((prev) =>
          prev.map((item) => (item.id === editingId ? res.event : item))
        );
        setNotice('Event updated successfully.');
      } else {
        const res = await createEventApi(payload);
        setEvents((prev) => [...prev, res.event]);
        setNotice('Event created successfully.');
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddSeats(event: EventItem) {
    const raw = (seatInputs[event.id] ?? '').trim();
    const seatsToAdd = Number(raw);
    if (!raw || !Number.isInteger(seatsToAdd) || seatsToAdd <= 0) {
      setError('Please enter a valid positive number of seats to add.');
      return;
    }

    setError(null);
    setNotice(null);
    setAddingSeatsId(event.id);

    try {
      const res = await addEventSeatsApi(event.id, seatsToAdd);
      setEvents((prev) =>
        prev.map((item) => (item.id === event.id ? res.event : item))
      );
      setSeatInputs((prev) => ({ ...prev, [event.id]: '' }));
      setNotice(`Added ${seatsToAdd} seats to ${event.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
    } finally {
      setAddingSeatsId(null);
    }
  }

  async function handleDelete(eventId: number) {
    setError(null);
    setNotice(null);
    setDeletingId(eventId);

    try {
      await deleteEventApi(eventId);
      setEvents((prev) => prev.filter((item) => item.id !== eventId));
      if (editingId === eventId) {
        resetForm();
      }
      setNotice('Event deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    } finally {
      setDeletingId(null);
      setConfirmDeleteEvent(null);
    }
  }

  return (
    <section className="stack">
      <div>
        <h1 className="page-title">Admin Event Manager</h1>
        <p className="subtitle">Create, update, or remove upcoming events.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <section className="card stack">
        <h2>{editingId !== null ? 'Edit Event' : 'Create New Event'}</h2>

        <form className="stack" onSubmit={handleSubmit}>
          <div className="row">
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="event-code">Event Code</label>
              <input
                id="event-code"
                type="text"
                className="input"
                placeholder="e.g. ROCK-001"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                required
              />
            </div>

            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="event-category">Category</label>
              <input
                id="event-category"
                type="text"
                className="input"
                placeholder="e.g. Concert"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="event-name">Name</label>
            <input
              id="event-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="event-description">Description</label>
            <textarea
              id="event-description"
              className="input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="event-venue">Venue</label>
            <input
              id="event-venue"
              type="text"
              className="input"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="event-date">Date &amp; Time</label>
            <input
              id="event-date"
              type="datetime-local"
              className="input"
              min="2026-01-01T00:00"
              max="9999-12-31T23:59"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
            />
          </div>

          <div className="row">
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="event-seats">Total Seats</label>
              <input
                id="event-seats"
                type="number"
                className="input"
                min={1}
                value={totalSeats}
                onChange={(e) => setTotalSeats(e.target.value)}
                required
              />
            </div>

            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="event-price">Price (INR)</label>
              <input
                id="event-price"
                type="number"
                className="input"
                min={0}
                step="0.01"
                value={priceInr}
                onChange={(e) => setPriceInr(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="row">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : editingId !== null
                  ? 'Update Event'
                  : 'Create Event'}
            </button>

            {editingId !== null && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="stack">
        <h2>All Events</h2>

        {loading ? (
          <p className="subtitle">Loading events...</p>
        ) : events.length === 0 ? (
          <div className="card">
            <p className="subtitle">No events created yet.</p>
          </div>
        ) : (
          <div className="stack">
            {events.map((event) => (
              <article key={event.id} className="card stack">
                <div className="row-between">
                  <div>
                    <h3>{event.name}</h3>
                    <p className="subtitle">
                      {event.event_code} &middot; {event.category} &middot;{' '}
                      {event.venue} &middot; {formatEventDate(event.event_date)}
                    </p>
                  </div>

                  <span className="badge badge-confirmed">
                    {event.available_seats} / {event.total_seats} seats available
                  </span>
                </div>

                <div className="row-between">
                  <strong>{formatPrice(event.price_cents)} / seat</strong>

                  <div className="row">
                    <input
                      type="number"
                      aria-label={`Seats to add for ${event.name}`}
                      placeholder="+ Seats"
                      className="input"
                      style={{ width: '96px' }}
                      min={1}
                      value={seatInputs[event.id] ?? ''}
                      onChange={(e) =>
                        setSeatInputs((prev) => ({
                          ...prev,
                          [event.id]: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={addingSeatsId === event.id}
                      onClick={() => handleAddSeats(event)}
                    >
                      {addingSeatsId === event.id ? 'Adding...' : 'Add Seats'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => startEdit(event)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={deletingId === event.id}
                      onClick={() => setConfirmDeleteEvent(event)}
                    >
                      {deletingId === event.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {confirmDeleteEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="card stack w-full max-w-md">
            <h2
              id="delete-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Delete Event
            </h2>
            <p className="text-sm text-slate-600">
              Are you sure you want to delete{' '}
              <strong>{confirmDeleteEvent.name}</strong> (
              {confirmDeleteEvent.event_code})? This action cannot be undone.
            </p>
            <div className="row justify-end">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={deletingId === confirmDeleteEvent.id}
                onClick={() => setConfirmDeleteEvent(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deletingId === confirmDeleteEvent.id}
                onClick={() => handleDelete(confirmDeleteEvent.id)}
              >
                {deletingId === confirmDeleteEvent.id
                  ? 'Deleting...'
                  : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
