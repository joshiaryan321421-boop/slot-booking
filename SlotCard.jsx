import React from 'react';

export default function SlotCard({ slot, booked, selected, onPick, loading }) {
  return (
    <button
      className={`slotBtn ${booked ? 'booked' : ''} ${selected ? 'selected' : ''}`}
      disabled={booked || loading}
      onClick={onPick}
      title={booked ? 'Already booked' : 'Select this slot'}
      aria-pressed={selected}
      aria-disabled={booked || loading}
    >
      <span className="slotLabel">{slot}</span>
      <span className="slotState">{booked ? 'Booked' : selected ? 'Selected' : 'Available'}</span>
    </button>
  );
}
