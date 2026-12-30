'use client';

/*
  One complaint's conversation with SmartCo care (the mock-up's Chatbox chat): care on the left
  (green, with the agent's name), the business on the right (blue, with initials). Photos and PDFs
  (5 a message, 5MB each), read ticks, "typing…", checks for new messages every 5 seconds while
  the page is open. `client` is supportClient(...) (services/supportServices.jsx).
*/
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LuCheck,
  LuCheckCheck,
  LuFileText,
  LuHeadphones,
  LuPaperclip,
  LuSend,
  LuSmile,
  LuX,
} from 'react-icons/lu';
import { initials } from '@/utilities/stringUtils';
import RateCare from './RateCare';

const POLL_MS = 5000;
const TYPING_PING_MS = 3000;
const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const EMOJI = [
  '🙂',
  '😊',
  '🙏',
  '👍',
  '👌',
  '😔',
  '😅',
  '🎉',
  '✅',
  '⏳',
  '📎',
  '💳',
];

export const fileSize = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const when = (d) =>
  new Date(d).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

const openFile = async (client, caseId, file, setError) => {
  const r = await client.file(caseId, file._id);
  if (r.error) return setError(r.error);
  const url = URL.createObjectURL(r.blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

// a photo, fetched with the sign-in or the link (never a public address)
const Photo = ({ client, caseId, file, onError }) => {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let live = true;
    let made = '';
    client.file(caseId, file._id).then((r) => {
      if (!live || r.error) return;
      made = URL.createObjectURL(r.blob);
      setUrl(made);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [client, caseId, file._id]);
  return (
    <button
      type="button"
      onClick={() => openFile(client, caseId, file, onError)}
      className="block overflow-hidden rounded-lg border border-gray-shadow8 bg-white"
      title={`${file.name} (${fileSize(file.size)})`}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={file.name} className="h-28 w-28 object-cover" />
      ) : (
        <span className="flex h-28 w-28 items-center justify-center text-xs text-gray-shadow5">
          Loading…
        </span>
      )}
    </button>
  );
};

const Attachments = ({ client, caseId, files, onError }) =>
  files.length > 0 && (
    <div className="mt-2 flex flex-wrap gap-2">
      {files.map((f) =>
        f.contentType.startsWith('image/') ? (
          <Photo
            key={f._id}
            client={client}
            caseId={caseId}
            file={f}
            onError={onError}
          />
        ) : (
          <button
            key={f._id}
            type="button"
            onClick={() => openFile(client, caseId, f, onError)}
            className="flex items-center gap-2 rounded-lg border border-gray-shadow8 bg-white px-3 py-2 text-left text-xs hover:border-brand-blue"
          >
            <LuFileText className="h-5 w-5 shrink-0 text-brand-blue" />
            <span className="leading-snug">
              <span className="block max-w-[180px] truncate font-semibold">
                {f.name}
              </span>
              <span className="text-gray-shadow5">{fileSize(f.size)}</span>
            </span>
          </button>
        )
      )}
    </div>
  );

const Agent = () => (
  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-green text-white">
    <LuHeadphones className="h-5 w-5" />
    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-shadow5" />
  </span>
);

const Me = ({ name }) => (
  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-blue text-sm font-bold text-white">
    {initials(name, '?')}
  </span>
);

const SupportChat = ({ client, complaint, myName, onChanged }) => {
  const caseId = complaint._id;
  const [messages, setMessages] = useState(null);
  const [readAt, setReadAt] = useState(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [rating, setRating] = useState(complaint.rating || null);
  const listRef = useRef(null);
  const boxRef = useRef(null);
  const fileRef = useRef(null);
  const lastPing = useRef(0);
  const lastAt = useRef(null);

  const add = useCallback((list) => {
    setMessages((old) => {
      const seen = new Set((old || []).map((m) => m._id));
      const next = [...(old || []), ...list.filter((m) => !seen.has(m._id))];
      if (next.length) lastAt.current = next[next.length - 1].at;
      return next;
    });
  }, []);

  const poll = useCallback(async () => {
    const r = await client.messages(caseId, lastAt.current);
    if (r.error) return;
    add(r.data.messages);
    setReadAt(r.data.readAt);
    setTyping(r.data.typing);
    if (r.data.rating) setRating(r.data.rating);
  }, [client, caseId, add]);

  useEffect(() => {
    poll();
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') poll();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [poll]);

  const count = messages?.length || 0;
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, typing]);

  const onText = (e) => {
    setText(e.target.value);
    const now = Date.now();
    if (now - lastPing.current > TYPING_PING_MS) {
      lastPing.current = now;
      client.typing(caseId);
    }
  };

  const pickFiles = (e) => {
    const picked = [...(e.target.files || [])];
    e.target.value = '';
    setError('');
    const bad = picked.find((f) => !TYPES.includes(f.type));
    if (bad)
      return setError(`${bad.name}: photos (JPG, PNG, WebP) or PDFs only.`);
    const big = picked.find((f) => f.size > MAX_BYTES);
    if (big) return setError(`${big.name}: a file can be at most 5MB.`);
    const next = [...files, ...picked];
    if (next.length > MAX_FILES)
      return setError(`Attach at most ${MAX_FILES} files to a message.`);
    setFiles(next);
  };

  const insertEmoji = (e) => {
    const el = boxRef.current;
    const at = el ? el.selectionStart : text.length;
    setText((t) => `${t.slice(0, at)}${e}${t.slice(at)}`);
    setEmoji(false);
    el?.focus();
  };

  const send = async (e) => {
    e?.preventDefault();
    if (sending || (!text.trim() && !files.length)) return;
    setSending(true);
    setError('');
    const form = new FormData();
    form.append('text', text);
    files.forEach((f) => form.append('files', f, f.name));
    const r = await client.send(caseId, form);
    setSending(false);
    if (r.error) return setError(r.error);
    setText('');
    setFiles([]);
    add([r.data.message]);
    if (complaint.closed) onChanged?.();
  };

  const readUpTo = readAt ? new Date(readAt).getTime() : 0;

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={listRef}
        className="flex max-h-[55dvh] min-h-[220px] flex-col gap-5 overflow-y-auto pr-1"
      >
        {messages === null ? (
          <p className="py-6 text-center text-sm text-gray-shadow4">Loading…</p>
        ) : (
          messages.map((m) => {
            const mine = m.side !== 'care';
            const read = mine && readUpTo >= new Date(m.at).getTime();
            return (
              <div
                key={m._id}
                className={`flex items-start gap-3 ${mine ? 'flex-row-reverse' : ''}`}
              >
                {mine ? <Me name={m.author || myName} /> : <Agent />}
                <div
                  className={`max-w-[80%] ${mine ? 'items-end' : ''} flex flex-col`}
                >
                  <div
                    className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${
                      mine
                        ? 'rounded-tr-sm border-blue-shadow9 bg-blue-shadow10 text-text-black'
                        : 'rounded-tl-sm border-green-shadow7 bg-green-shadow9 text-green-shadow1'
                    }`}
                  >
                    {!mine && (
                      <p className="mb-1 text-xs font-bold leading-snug">
                        {m.author || 'SmartCo care'}
                      </p>
                    )}
                    {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                    <Attachments
                      client={client}
                      caseId={caseId}
                      files={m.files}
                      onError={setError}
                    />
                  </div>
                  <p
                    className={`mt-1 flex items-center gap-1 text-xs text-gray-shadow5 ${mine ? 'justify-end' : ''}`}
                  >
                    {when(m.at)}
                    {mine &&
                      (read ? (
                        <LuCheckCheck
                          className="h-4 w-4 text-blue-shadow6"
                          aria-label="Read"
                        />
                      ) : (
                        <LuCheck className="h-4 w-4" aria-label="Sent" />
                      ))}
                  </p>
                </div>
              </div>
            );
          })
        )}
        {typing && (
          <div className="flex items-start gap-3">
            <Agent />
            <p className="rounded-2xl rounded-tl-sm border border-green-shadow7 bg-green-shadow9 px-4 py-3 text-sm italic text-green-shadow2">
              Typing…
            </p>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm leading-snug text-error">
          {error}
        </p>
      )}

      {rating && (
        <RateCare
          key={rating.until || 'open'}
          rating={rating}
          onRate={(stars, comment) => client.rate(caseId, { stars, comment })}
        />
      )}

      {!complaint.canWrite ? (
        <p className="text-sm leading-snug text-gray-shadow4">
          {complaint.disowned
            ? 'Your admin said this complaint did not come from the business.'
            : 'This complaint was closed over a week ago. Start a new one if you still need help.'}
        </p>
      ) : (
        <form onSubmit={send}>
          {complaint.closed && (
            <p className="mb-2 text-xs leading-snug text-gray-shadow4">
              Closed. Writing again opens it again with SmartCo care (for 7 days
              after it was closed).
            </p>
          )}
          {files.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {files.map((f, n) => (
                <span
                  key={`${f.name}${n}`}
                  className="flex items-center gap-1 rounded-full bg-blue-shadow10 px-3 py-1 text-xs"
                >
                  {f.name} ({fileSize(f.size)})
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles((x) => x.filter((_, i) => i !== n))}
                  >
                    <LuX className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex items-end gap-3">
            <div className="relative flex flex-1 items-end gap-2 rounded-xl border border-blue-shadow9 bg-blue-shadow10 px-3 py-2 focus-within:border-brand-blue">
              <textarea
                ref={boxRef}
                rows={2}
                maxLength={2000}
                value={text}
                onChange={onText}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) send(e);
                }}
                placeholder="Type your message here…"
                aria-label="Message"
                className="flex-1 resize-none bg-transparent py-1 text-sm leading-snug outline-none placeholder:text-blue-shadow7"
              />
              <button
                type="button"
                aria-label="Emoji"
                onClick={() => setEmoji((v) => !v)}
                className="rounded-lg p-1.5 text-brand-blue hover:bg-white"
              >
                <LuSmile className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Attach photos or PDFs"
                onClick={() => fileRef.current?.click()}
                className="rounded-lg p-1.5 text-brand-blue hover:bg-white"
              >
                <LuPaperclip className="h-6 w-6" />
              </button>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={TYPES.join(',')}
                onChange={pickFiles}
                className="hidden"
              />
              {emoji && (
                <div className="absolute bottom-full right-10 mb-2 grid grid-cols-6 gap-1 rounded-xl border border-gray-shadow8 bg-white p-2 shadow-lg">
                  {EMOJI.map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => insertEmoji(e)}
                      className="rounded p-1 text-lg hover:bg-gray-shadow10"
                    >
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="submit"
              aria-label="Send"
              disabled={sending || (!text.trim() && !files.length)}
              className="mb-1 rounded-lg p-2 text-brand-blue hover:bg-blue-shadow10 disabled:opacity-40"
            >
              <LuSend className="h-7 w-7" />
            </button>
          </div>
          <p className="mt-1 text-xs leading-snug text-gray-shadow5">
            Enter sends, Shift+Enter for a new line. Photos or PDFs, up to 5 of
            5MB.
          </p>
        </form>
      )}
    </div>
  );
};

export default SupportChat;
