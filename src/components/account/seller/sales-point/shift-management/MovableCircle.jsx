'use client';
import { useRef, useState } from 'react';

/*
  The floating "My Shift" button: drag it anywhere (it starts bottom right); a tap opens the shift
  panel (a drag does not). muted: faded (not on a shift, or sales closed). badge: a count to show.
*/
const SIZE = 80;

const MovableCircle = ({ setMinimized, muted = false, badge = 0 }) => {
  const boxRef = useRef(null);
  const [position, setPosition] = useState(null); // null: bottom right
  const [dragging, setDragging] = useState(false);
  const offset = useRef({ x: 0, y: 0 });
  const moved = useRef(false);

  const handlePointerDown = (e) => {
    setDragging(true);
    moved.current = false;
    const rect = boxRef.current.getBoundingClientRect();
    offset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    boxRef.current.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    moved.current = true;
    const maxX = window.innerWidth - SIZE;
    const maxY = window.innerHeight - SIZE;
    setPosition({
      x: Math.max(0, Math.min(e.clientX - offset.current.x, maxX)),
      y: Math.max(0, Math.min(e.clientY - offset.current.y, maxY)),
    });
  };

  return (
    <button
      type="button"
      ref={boxRef}
      aria-label="My shift"
      style={{
        width: SIZE,
        height: SIZE,
        position: 'fixed',
        ...(position
          ? { left: position.x, top: position.y }
          : { right: 24, bottom: 96 }),
        cursor: dragging ? 'grabbing' : 'grab',
        touchAction: 'none',
        zIndex: 60,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => setDragging(false)}
      onClick={() => {
        if (!moved.current) setMinimized(false);
      }}
      className={`rounded-full bg-brand-blue text-white text-sm font-semibold shadow-lg select-none flex items-center justify-center ${muted ? 'opacity-50' : ''}`}
    >
      My Shift
      {badge > 0 && (
        <span className="absolute -top-1 -right-1 min-w-6 h-6 px-1 rounded-full bg-red-600 text-white text-xs flex items-center justify-center">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  );
};

export default MovableCircle;
