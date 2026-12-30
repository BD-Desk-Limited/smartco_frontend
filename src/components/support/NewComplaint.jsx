'use client';

/*
  A new complaint to SmartCo care (the Chatbox's "New Complaint"): the branch it is about, what it
  is about, a short title, what happened, photos or PDFs. Not signed in (a trusted device): the
  sender's name and an email or phone too, for SmartCo's replies.
*/
import React, { useRef, useState } from 'react';
import { LuPaperclip, LuX } from 'react-icons/lu';
import { createComplaint, deviceCreate } from '@/services/supportServices';
import { fileSize } from './SupportChat';
import { CATEGORY } from './labels';

const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const input =
  'w-full rounded-lg border border-gray-shadow8 bg-white px-3 py-3 text-sm leading-snug outline-none focus:border-brand-blue';

const Field = ({ label, hint, children }) => (
  <label className="flex flex-col gap-1.5 text-sm">
    <span className="font-semibold">{label}</span>
    {children}
    {hint && (
      <span className="text-xs leading-snug text-gray-shadow5">{hint}</span>
    )}
  </label>
);

const NewComplaint = ({ mode, device, branches, onCreated }) => {
  const [form, setForm] = useState({
    branchId: branches.length === 1 ? branches[0]._id : '',
    category: '',
    subject: '',
    text: '',
    name: '',
    email: '',
    phone: '',
  });
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const signedOut = mode === 'device';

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
      return setError(`Attach at most ${MAX_FILES} files.`);
    setFiles(next);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v) body.append(k, v);
    });
    if (signedOut) {
      body.append('companyId', device.companyId);
      body.append('deviceToken', device.deviceToken);
    }
    files.forEach((f) => body.append('files', f, f.name));
    const r = signedOut
      ? await deviceCreate(body)
      : await createComplaint(body);
    setBusy(false);
    if (r.error) return setError(r.error);
    onCreated(r.data.case, r.data.token);
  };

  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
      <h2 className="text-lg font-semibold">New complaint</h2>
      {signedOut && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Your name">
            <input
              className={input}
              value={form.name}
              onChange={set('name')}
              maxLength={80}
              required
              autoComplete="name"
            />
          </Field>
          <Field label="Email">
            <input
              className={input}
              type="email"
              value={form.email}
              onChange={set('email')}
              maxLength={120}
              autoComplete="email"
            />
          </Field>
          <Field label="Phone">
            <input
              className={input}
              type="tel"
              value={form.phone}
              onChange={set('phone')}
              maxLength={30}
              autoComplete="tel"
            />
          </Field>
          <p className="text-xs leading-snug text-gray-shadow5 sm:col-span-3">
            An email or a phone number, so SmartCo can reply. With an email,
            replies come with a link back to this conversation.
          </p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {(branches.length > 1 || !signedOut) && (
          <Field label="Branch">
            <select
              className={input}
              value={form.branchId}
              onChange={set('branchId')}
            >
              <option value="">
                {signedOut || branches.length === 0
                  ? 'Choose…'
                  : 'The whole business (no branch)'}
              </option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="What is it about?">
          <select
            className={input}
            value={form.category}
            onChange={set('category')}
            required
          >
            <option value="">Choose…</option>
            {Object.entries(CATEGORY).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Title">
        <input
          className={input}
          value={form.subject}
          onChange={set('subject')}
          maxLength={120}
          required
          placeholder="e.g. The till freezes at checkout"
        />
      </Field>
      <Field
        label="What happened?"
        hint="What you were doing, what went wrong, and when. A photo of the screen helps."
      >
        <textarea
          className={`${input} min-h-[140px]`}
          value={form.text}
          onChange={set('text')}
          maxLength={2000}
        />
      </Field>
      <div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-2 text-sm font-semibold text-brand-blue hover:underline"
        >
          <LuPaperclip className="h-5 w-5" /> Attach photos or PDFs (up to 5 of
          5MB)
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept={TYPES.join(',')}
          onChange={pickFiles}
          className="hidden"
        />
        {files.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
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
      </div>
      {error && (
        <p role="alert" className="text-sm leading-snug text-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="self-start rounded-md bg-brand-blue px-8 py-3 text-sm font-bold text-white hover:bg-blue-shadow2 disabled:opacity-50"
      >
        {busy ? 'Sending…' : 'Send to SmartCo'}
      </button>
    </form>
  );
};

export default NewComplaint;
