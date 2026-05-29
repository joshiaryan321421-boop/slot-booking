import React, { useEffect, useMemo, useRef, useState } from 'react';
import SlotCard from './SlotCard';

const API_BASE = 'http://localhost:5000';

function normalizeStatus(type, message) {
  return { type, message };
}

export default function App() {
  const [slots, setSlots] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);

  const [selectedSlot, setSelectedSlot] = useState(null);
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');

  const [status, setStatus] = useState(normalizeStatus('idle', ''));
  const [loading, setLoading] = useState(false);

  const abortRef = useRef(null);

  const bookedSet = useMemo(() => new Set(bookedSlots), [bookedSlots]);

  const availableSlots = useMemo(() => {
    return slots.filter((s) => !bookedSet.has(s));
  }, [slots, bookedSet]);

  async function refresh() {
    const res = await fetch(`${API_BASE}/slots`);
    if (!res.ok) throw new Error('Failed to load slots');
    const data = await res.json();
    setSlots(data.slots || []);
    setBookedSlots(data.bookedSlots || []);
  }

  useEffect(() => {
    refresh().catch((e) => setStatus(normalizeStatus('error', e.message)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function validate() {
    const trimmedName = name.trim();
    const trimmedReason = reason.trim();

    if (!selectedSlot) return { ok: false, message: 'Please select a time slot.' };
    if (!trimmedName) return { ok: false, message: 'Your name is required.' };
    if (trimmedReason.length < 3) return { ok: false, message: 'Appointment reason must be at least 3 characters.' };

    return { ok: true, trimmedName, trimmedReason };
  }

  async function handleBookNow() {
    const validation = validate();
    if (!validation.ok) {
      setStatus(normalizeStatus('error', validation.message));
      return;
    }

    const slot = selectedSlot;

    // Race-condition / double-submit guard
    if (loading) return;
    if (!slots.includes(slot)) {
      setStatus(normalizeStatus('error', 'Selected slot is no longer available.'));
      return;
    }
    if (bookedSet.has(slot)) {
      setStatus(normalizeStatus('error', 'Slot no longer available. Please choose another time.'));
      return;
    }

    // Optimistic UI update
    setLoading(true);
    setStatus(normalizeStatus('idle', ''));

    const prevBooked = bookedSlots;
    setBookedSlots((cur) => (cur.includes(slot) ? cur : [...cur, slot]));

    // Cancel previous in-flight booking
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(`${API_BASE}/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot, name: validation.trimmedName, reason: validation.trimmedReason }),
        signal: controller.signal
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Rollback optimistic update
        setBookedSlots(prevBooked);
        throw new Error(data?.message || 'Booking failed');
      }

      setStatus(normalizeStatus('success', data?.message || 'Booking successful'));
      await refresh();
      // Keep selection; user sees it's booked.
    } catch (e) {
      if (e?.name === 'AbortError') return;
      setStatus(normalizeStatus('error', e.message));
    } finally {
      setLoading(false);
    }
  }

  function handlePickSlot(slot) {
    if (bookedSet.has(slot)) return;
    setSelectedSlot(slot);
    setName('');
    setReason('');
    setStatus(normalizeStatus('idle', ''));
  }

  return (
    <div className="container">
      <div className="card">
        <div className="row">
          <h1 style={{ flex: '0 0 auto' }}>Appointment Booking</h1>
          <span className="badge">{availableSlots.length} available</span>
        </div>

        <div className="slotGrid">
          {slots.map((slot) => (
            <SlotCard
              key={slot}
              slot={slot}
              booked={bookedSet.has(slot)}
              selected={selectedSlot === slot}
              onPick={() => handlePickSlot(slot)}
              loading={loading}
            />
          ))}
        </div>

        {selectedSlot ? (
          <div className="form">
            <div className="formTitle">Book: {selectedSlot}</div>

            <div className="field">
              <label htmlFor="patientName">Your name</label>
              <input
                id="patientName"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                aria-label="Your name"
                disabled={loading}
              />
            </div>

            <div className="field">
              <label htmlFor="reason">Appointment reason</label>
              <textarea
                id="reason"
                className="textarea"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Consultation for…"
                aria-label="Appointment reason"
                disabled={loading}
              />
            </div>

            <button className="primaryBtn" disabled={loading || bookedSet.has(selectedSlot)} onClick={handleBookNow}>
              {loading ? 'Booking...' : bookedSet.has(selectedSlot) ? 'Booked' : 'Confirm booking'}
            </button>

            <div className="hint">Slots are for a single day. If another patient books your slot first, we’ll prompt you to choose another.</div>
          </div>
        ) : (
          <div className="emptyState">Select an available slot to see the booking form.</div>
        )}

        {status.message ? (
          <div
            className={`status ${
              status.type === 'error' ? 'error' : status.type === 'success' ? 'success' : ''
            }`}
            role={status.type === 'error' ? 'alert' : 'status'}
          >
            {status.message}
          </div>
        ) : null}
      </div>
    </div>
  );
}


