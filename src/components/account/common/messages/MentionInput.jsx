'use client';
import React, { useRef, useState } from 'react';

/*
  @tags: typing @ and part of a name lists the people who can be tagged; picking one writes
  @Their Name and remembers who it is. Tagged people are told (the server decides how).

  MentionField: the text box itself, controlled, for forms (a dispute reason, a note):
    value; onChange(text, mentions: [userId]); people [{ _id, name, role }];
    multiline (a textarea, `rows`); listBelow (suggestions under the box instead of above);
    placeholder, maxLength, dark (the sales point's dark theme), className, ariaLabel, autoFocus
  MentionInput (default): a chat box, the field and a Send button.
    people; onSend(text, mentions) -> truthy when sent (the box is cleared then); busy;
    placeholder; dark
*/
const MAX = 500;
const tokenAt = (text, caret) => {
  const before = text.slice(0, caret);
  const m = before.match(/(^|\s)@([^\s@]{0,30})$/);
  return m ? { start: before.length - m[2].length - 1, term: m[2] } : null;
};
// the people still tagged in the text (a tag deleted from the text is dropped)
export const mentionsIn = (text, tagged) =>
  tagged.filter((p) => text.includes(`@${p.name}`)).map((p) => p._id);

export const MentionField = ({
  value,
  onChange,
  people = [],
  multiline = false,
  rows = 3,
  listBelow = false,
  placeholder = 'Write here · @ to tag someone',
  maxLength = MAX,
  dark = false,
  className = '',
  ariaLabel = 'Write a message',
  autoFocus = false,
}) => {
  const [tagged, setTagged] = useState([]); // [{ _id, name }] picked so far
  const [token, setToken] = useState(null); // the @word being typed
  const [active, setActive] = useState(0);
  const ref = useRef(null);

  const matches = token
    ? people
        .filter((p) => p.name.toLowerCase().includes(token.term.toLowerCase()))
        .slice(0, 6)
    : [];

  const change = (text, list = tagged) =>
    onChange(text, mentionsIn(text, list));
  const update = (text, caret) => {
    change(text);
    setToken(tokenAt(text, caret));
    setActive(0);
  };
  const pick = (p) => {
    const before = value.slice(0, token.start);
    const after = value.slice(token.start + 1 + token.term.length);
    const next = `${before}@${p.name} ${after.replace(/^\s/, '')}`.slice(
      0,
      maxLength
    );
    const list = tagged.some((x) => x._id === p._id) ? tagged : [...tagged, p];
    setTagged(list);
    change(next, list);
    setToken(null);
    requestAnimationFrame(() => {
      const at = before.length + p.name.length + 2;
      ref.current?.focus();
      ref.current?.setSelectionRange(at, at);
    });
  };

  const Box = multiline ? 'textarea' : 'input';
  return (
    <div className={`relative ${multiline ? '' : 'flex-1 min-w-0'}`}>
      {matches.length > 0 && (
        <ul
          role="listbox"
          aria-label="People to tag"
          className={`absolute ${listBelow ? 'top-full mt-1' : 'bottom-full mb-1'} left-0 w-64 max-w-full rounded-lg border border-gray-border bg-white text-text-black shadow-lg z-20 overflow-hidden`}
        >
          {matches.map((p, i) => (
            <li key={p._id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(p);
                }}
                className={`w-full text-left px-3 py-2 text-sm flex justify-between gap-2 ${i === active ? 'bg-blue-50' : ''}`}
              >
                <span className="truncate">{p.name}</span>
                <span className="text-xs text-text-gray capitalize">
                  {p.role === 'seller' ? 'staff' : p.role}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Box
        ref={ref}
        value={value}
        maxLength={maxLength}
        rows={multiline ? rows : undefined}
        autoFocus={autoFocus}
        onChange={(e) => update(e.target.value, e.target.selectionStart)}
        onClick={(e) => setToken(tokenAt(value, e.target.selectionStart))}
        onKeyDown={(e) => {
          if (!matches.length) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((a) => (a + 1) % matches.length);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => (a - 1 + matches.length) % matches.length);
          } else if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            pick(matches[active]);
          } else if (e.key === 'Escape') {
            setToken(null);
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={
          className ||
          `w-full h-10 rounded-full border px-4 text-sm ${dark ? 'bg-gray-800 border-gray-600 text-white' : 'bg-white border-gray-border text-text-black'}`
        }
      />
    </div>
  );
};

const MentionInput = ({
  people = [],
  onSend,
  busy = false,
  placeholder = 'Write a message · @ to tag someone',
  dark = false,
}) => {
  const [text, setText] = useState('');
  const [mentions, setMentions] = useState([]);

  const send = async () => {
    const note = text.trim();
    if (!note || busy) return;
    const ok = await onSend(note, mentions);
    if (ok) {
      setText('');
      setMentions([]);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="flex gap-2"
    >
      <MentionField
        value={text}
        onChange={(next, ids) => {
          setText(next);
          setMentions(ids);
        }}
        people={people}
        placeholder={placeholder}
        dark={dark}
      />
      <button
        type="submit"
        disabled={busy || !text.trim()}
        className="h-10 px-4 rounded-full bg-brand-green text-white text-sm disabled:opacity-50"
      >
        Send
      </button>
    </form>
  );
};

export default MentionInput;
