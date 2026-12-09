'use client';
import React, { useEffect, useRef } from 'react';
import MentionInput from './MentionInput';

/*
  A conversation like a chat: messages (yours on the right), steps as small centred notes, @tags
  highlighted. With people and onSend, a box to write (with @tags, MentionInput).
    trail   [{ action, by: { name }, mine, note, mentions: [{ _id, name }], at }]
    steps   { action: 'text' } how a step reads ("issued" -> "issued it")
    onOpen  called once when shown with unread messages (to mark them read)
*/
const time = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

// the note with each @Name of a tagged person in bold blue
export const withTags = (note, mentions = []) => {
  const names = mentions.map((m) => `@${m?.name}`).filter((n) => n.length > 1);
  if (!names.length) return note;
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return note.split(new RegExp(`(${escaped.join('|')})`, 'g')).map((part, i) =>
    names.includes(part) ? (
      <span key={i} className="font-semibold text-brand-blue">
        {part}
      </span>
    ) : (
      part
    )
  );
};

const MessageThread = ({
  trail = [],
  steps = {},
  people,
  onSend,
  busy,
  unread = 0,
  onOpen,
  dark = false,
}) => {
  const listRef = useRef(null);
  const asked = useRef(false);
  useEffect(() => {
    if (listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [trail.length]);
  useEffect(() => {
    if (unread > 0 && !asked.current) {
      asked.current = true;
      onOpen?.();
    }
  }, [unread, onOpen]);

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-[#f0ede8] p-2 text-text-black">
      <ol
        ref={listRef}
        className="flex flex-col gap-1.5 max-h-72 overflow-y-auto px-1"
      >
        {trail.map((t, i) => (
          <React.Fragment key={i}>
            {steps[t.action] && (
              <li className="self-center">
                <span className="inline-block rounded-full bg-white/80 px-3 py-0.5 text-[11px] text-text-gray shadow-sm">
                  {t.mine ? 'You' : t.by?.name || 'Someone'} {steps[t.action]} ·{' '}
                  {time(t.at)}
                </span>
              </li>
            )}
            {t.note && (
              <li
                className={`max-w-[85%] rounded-lg px-3 py-1.5 text-sm shadow-sm ${
                  t.mine
                    ? 'self-end bg-[#d9fdd3] rounded-tr-none'
                    : 'self-start bg-white rounded-tl-none'
                }`}
              >
                {!t.mine && (
                  <span className="block text-[11px] font-semibold text-brand-blue">
                    {t.by?.name || 'Someone'}
                  </span>
                )}
                <span className="whitespace-pre-wrap break-words">
                  {withTags(t.note, t.mentions)}
                </span>
                <span className="block text-right text-[10px] text-text-gray">
                  {time(t.at)}
                </span>
              </li>
            )}
          </React.Fragment>
        ))}
      </ol>
      {onSend && (
        <MentionInput people={people} onSend={onSend} busy={busy} dark={dark} />
      )}
    </div>
  );
};

export default MessageThread;
