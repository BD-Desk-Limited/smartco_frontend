'use client';

/*
  The Chatbox (mock-ups/Android Compact - 9 and 12): a business's complaints to SmartCo care.
    mode 'user'    signed in (Help, admins and managers): the business's complaints (a manager's:
                   their branches' and their own); admins confirm ones sent without signing in
    mode 'device'  the welcome page, not signed in, on a trusted device: the complaints this device
                   sent (kept in this browser, deviceComplaints.js); the sender gives a name and an
                   email or phone; it reaches SmartCo marked unverified and the admins are told
    link           ?c=&t= (the emailed link): that one complaint, on any device
  Home: Resolved / Pending / New complaint. Not live chat: SmartCo care replies when it can (it
  says when someone is online).
*/
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LuChevronLeft, LuTrash2 } from 'react-icons/lu';
import { FaFacebookSquare, FaInstagram, FaLinkedin } from 'react-icons/fa';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import { initials } from '@/utilities/stringUtils';
import {
  careStatus,
  deviceList,
  deviceStart,
  listComplaints,
  supportClient,
  verifyComplaint,
} from '@/services/supportServices';
import SupportChat from './SupportChat';
import NewComplaint from './NewComplaint';
import { CATEGORY, STAGE } from './labels';
import {
  forgetComplaint,
  keepComplaint,
  readComplaints,
  tokenOf,
} from './deviceComplaints';

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
const SOCIAL = [
  [process.env.NEXT_PUBLIC_SUPPORT_INSTAGRAM, FaInstagram, 'Instagram'],
  [process.env.NEXT_PUBLIC_SUPPORT_LINKEDIN, FaLinkedin, 'LinkedIn'],
  [process.env.NEXT_PUBLIC_SUPPORT_FACEBOOK, FaFacebookSquare, 'Facebook'],
].filter(([url]) => url);

const day = (d) =>
  new Date(d).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const Title = ({ small }) => (
  <div>
    <p className="text-sm font-semibold text-brand-blue">Hi! Welcome to our</p>
    <h1
      className={`font-serif font-black tracking-tight text-brand-blue ${small ? 'text-3xl md:text-4xl' : 'text-4xl md:text-5xl'}`}
    >
      Chatbox
    </h1>
  </div>
);

const Illustration = ({ className = '' }) => (
  <div
    className={`relative flex items-center justify-center rounded-[40%] bg-blue-shadow10 ${className}`}
  >
    <Image
      src="/assets/chatbox.png"
      alt=""
      width={220}
      height={190}
      priority
      style={{ width: '55%', height: 'auto' }}
    />
  </div>
);

const Count = ({ n, tone }) => (
  <span
    className={`flex h-8 min-w-8 items-center justify-center rounded-full bg-white px-2 text-sm font-bold ${tone}`}
  >
    {n}
  </span>
);

const ComplaintCard = ({ c, onOpen }) => (
  <button
    type="button"
    onClick={() => onOpen(c)}
    className="w-full rounded-xl border border-gray-shadow8 bg-white px-4 py-3 text-left hover:border-brand-blue"
  >
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 font-semibold leading-snug">
        {c.unread && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand-green"
            aria-label="New reply"
          />
        )}
        {c.subject}
      </span>
      <span className="shrink-0 text-xs text-gray-shadow4">
        {STAGE[c.stage]}
      </span>
    </div>
    <p className="mt-1 text-xs leading-snug text-gray-shadow4">
      #{c.number} · {CATEGORY[c.category] || c.category}
      {c.branchName ? ` · ${c.branchName}` : ''} · {day(c.openedAt)}
      {c.from ? ` · from ${c.from}` : ''}
      {!c.verified && !c.disowned ? ' · not confirmed by an admin' : ''}
      {c.disowned ? ' · not from the business' : ''}
    </p>
  </button>
);

const Chatbox = ({ mode, device, user, link, dashboardHref }) => {
  const router = useRouter();
  const [confirm, confirmModal] = useConfirm();
  const [view, setView] = useState(link ? 'chat' : 'home');
  const [data, setData] = useState(null); // { cases, counts, branches, business }
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null); // the complaint shown
  const [online, setOnline] = useState(false);
  const [busy, setBusy] = useState(false);
  const companyId = device?.companyId;

  const load = useCallback(async () => {
    if (mode === 'user') {
      const r = await listComplaints();
      if (r.error) return setError(r.error);
      setData(r.data);
      return r.data;
    }
    if (!device) return null;
    const [start, list] = await Promise.all([
      deviceStart(device),
      deviceList(device, readComplaints(companyId)),
    ]);
    if (start.error) return setError(start.error);
    const next = {
      ...start.data,
      cases: list.data?.cases || [],
      counts: list.data?.counts || { pending: 0, resolved: 0 },
    };
    setData(next);
    return next;
  }, [mode, device, companyId]);

  useEffect(() => {
    // after this render (load sets state)
    Promise.resolve()
      .then(load)
      .then((d) => {
        // ?case= from a notification (signed in)
        if (link?.caseId && !link.token && d) {
          const c = d.cases.find((x) => x._id === link.caseId);
          if (c) {
            setOpen(c);
            setView('chat');
          }
        }
      });
    careStatus().then((r) => setOnline(Boolean(r.data?.online)));
  }, [load, link]);

  // the emailed link: that one complaint (kept on this device when it is a trusted one)
  useEffect(() => {
    if (!link?.token) return;
    if (companyId) keepComplaint(companyId, link.caseId, link.token);
    supportClient({ kind: 'link', token: link.token })
      .get(link.caseId)
      .then((r) => {
        if (r.error) {
          setError(r.error);
          setView('home');
        } else setOpen(r.data.case);
      });
  }, [link, companyId]);

  const client = useMemo(() => {
    if (!open) return null;
    if (mode === 'user') return supportClient({ kind: 'user' });
    const token =
      (link?.caseId === open._id && link.token) || tokenOf(companyId, open._id);
    return token ? supportClient({ kind: 'link', token }) : null;
  }, [open, mode, link, companyId]);

  const refreshOpen = useCallback(async () => {
    const d = await load();
    if (open && client) {
      const r = await client.get(open._id);
      if (r.data) setOpen(r.data.case);
    } else if (d && open) {
      setOpen(d.cases.find((x) => x._id === open._id) || open);
    }
  }, [load, open, client]);

  const openCase = (c) => {
    setOpen(c);
    setView('chat');
  };

  const created = (c, token) => {
    if (mode === 'device' && token) keepComplaint(companyId, c._id, token);
    load();
    openCase(c);
  };

  const clearHistory = async () => {
    const yes = await confirm({
      title: 'Clear this chat from this device',
      message:
        'It is taken off this device only. SmartCo keeps the conversation, and you can open it again from the email we sent.',
      confirmText: 'Clear',
      danger: true,
    });
    if (!yes) return;
    forgetComplaint(companyId, open._id);
    setOpen(null);
    setView('home');
    load();
  };

  const answer = async (yes) => {
    if (!yes) {
      const sure = await confirm({
        title: 'Not from your business',
        message:
          'SmartCo care will be told this complaint did not come from your business, and nobody can write on it any more.',
        confirmText: 'Not from us',
        danger: true,
      });
      if (!sure) return;
    }
    setBusy(true);
    const r = await verifyComplaint(open._id, yes);
    setBusy(false);
    if (r.error) return setError(r.error);
    setOpen(r.data.case);
    load();
  };

  const back = () => {
    setError('');
    if (view === 'home') return router.back();
    if (view === 'chat' && open) {
      setView(open.closed ? 'resolved' : 'pending');
      setOpen(null);
      return;
    }
    setView('home');
  };

  const list = (data?.cases || []).filter((c) =>
    view === 'resolved' ? c.closed : !c.closed
  );
  const name = user?.fullName || '';
  const isAdmin = mode === 'user' && user?.role === 'admin';

  return (
    <div className="min-h-dvh w-full bg-white">
      <header className="flex items-center justify-between gap-3 px-4 py-4 md:px-10 md:py-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={back}
            aria-label="Back"
            className="rounded-full p-1 text-brand-blue hover:bg-blue-shadow10"
          >
            <LuChevronLeft className="h-7 w-7" />
          </button>
          <span className="flex items-center gap-2">
            <Image
              src="/assets/logo_blue.png"
              alt=""
              width={40}
              height={40}
              style={{ width: 40, height: 40 }}
            />
            <span className="text-xl font-bold text-brand-blue">
              SmartCo<span className="text-brand-green">.</span>
            </span>
          </span>
        </div>
        <div className="flex items-center gap-3 md:gap-6">
          {view === 'chat' && open && mode === 'device' && (
            <button
              type="button"
              onClick={clearHistory}
              className="hidden items-center gap-1 text-sm font-semibold text-brand-blue hover:underline sm:flex"
            >
              <LuTrash2 className="h-4 w-4" /> Clear chat history
            </button>
          )}
          {dashboardHref ? (
            <Link
              href={dashboardHref}
              className="rounded-md bg-brand-green px-4 py-3 text-sm font-bold text-white hover:bg-green-shadow1 md:px-8"
            >
              Go to Dashboard
            </Link>
          ) : (
            <Link
              href="/pages/auth/login"
              className="rounded-md bg-brand-green px-4 py-3 text-sm font-bold text-white hover:bg-green-shadow1 md:px-8"
            >
              Sign in
            </Link>
          )}
          {name && (
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-blue font-bold text-white">
              {initials(name, '?')}
            </span>
          )}
        </div>
      </header>

      <main className="px-4 pb-10 md:px-16">
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm leading-snug text-error"
          >
            {error}
          </p>
        )}

        {view === 'home' && (
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div className="flex flex-col gap-6">
              <Title />
              {mode === 'device' && data?.business && (
                <p className="text-sm leading-snug text-gray-shadow3">
                  {data.business.name}: tell SmartCo about a problem. You
                  don&apos;t need to sign in on this device; an admin of the
                  business will be asked to confirm it.
                </p>
              )}
              {!data && !error ? (
                <p className="text-sm text-gray-shadow4">Loading…</p>
              ) : (
                <div className="flex max-w-xl flex-col gap-4">
                  <button
                    type="button"
                    onClick={() => setView('resolved')}
                    className="flex items-center justify-between rounded-xl bg-brand-green px-6 py-4 text-left text-base font-bold text-white hover:bg-green-shadow1"
                  >
                    Resolved Complaints
                    <Count
                      n={data?.counts?.resolved || 0}
                      tone="text-brand-green"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('pending')}
                    className="flex items-center justify-between rounded-xl bg-brand-blue px-6 py-4 text-left text-base font-bold text-white hover:bg-blue-shadow2"
                  >
                    Pending Complaints
                    <Count
                      n={data?.counts?.pending || 0}
                      tone="text-brand-blue"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('new')}
                    disabled={!data}
                    className="rounded-xl border border-brand-blue px-6 py-4 text-left text-base font-semibold text-brand-blue hover:bg-blue-shadow10 disabled:opacity-50"
                  >
                    New Complaint
                  </button>
                </div>
              )}
            </div>
            <Illustration className="mx-auto hidden aspect-square w-full max-w-md md:flex" />
          </div>
        )}

        {(view === 'resolved' || view === 'pending') && (
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            <Title small />
            <h2 className="text-lg font-semibold">
              {view === 'resolved'
                ? 'Resolved complaints'
                : 'Pending complaints'}
            </h2>
            {list.length ? (
              list.map((c) => (
                <ComplaintCard key={c._id} c={c} onOpen={openCase} />
              ))
            ) : (
              <p className="text-sm leading-snug text-gray-shadow4">
                {view === 'resolved'
                  ? 'None yet.'
                  : 'Nothing waiting on SmartCo.'}
                {mode === 'device'
                  ? ' Only complaints sent from this device show here.'
                  : ''}
              </p>
            )}
          </div>
        )}

        {view === 'new' && data && (
          <div className="mx-auto max-w-3xl">
            <Title small />
            <NewComplaint
              mode={mode}
              device={device}
              branches={data.branches || []}
              onCreated={created}
            />
          </div>
        )}

        {view === 'chat' && (
          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <div className="flex min-w-0 flex-col gap-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-10">
                <Title small />
                <div className="max-w-md text-sm leading-relaxed text-brand-blue">
                  <p>
                    {online
                      ? 'SmartCo care is online now.'
                      : 'SmartCo care usually replies within a few hours.'}
                    {SUPPORT_EMAIL && (
                      <>
                        {' '}
                        Alternatively, you can send us a mail on{' '}
                        <a
                          href={`mailto:${SUPPORT_EMAIL}`}
                          className="font-bold"
                        >
                          {SUPPORT_EMAIL}
                        </a>
                        {SOCIAL.length
                          ? ' or engage with us on our social media handles.'
                          : '.'}
                      </>
                    )}
                  </p>
                  {SOCIAL.length > 0 && (
                    <div className="mt-2 flex gap-3">
                      {SOCIAL.map(([url, Icon, label]) => (
                        <a
                          key={label}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={label}
                        >
                          <Icon className="h-6 w-6" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {open ? (
                <>
                  <div className="rounded-xl border border-gray-shadow8 px-4 py-3">
                    <p className="font-semibold leading-snug">{open.subject}</p>
                    <p className="mt-1 text-xs leading-snug text-gray-shadow4">
                      #{open.number} · {CATEGORY[open.category]}
                      {open.branchName ? ` · ${open.branchName}` : ''} ·{' '}
                      {STAGE[open.stage]}
                      {open.agent ? ` · ${open.agent} is on it` : ''}
                    </p>
                    {open.closed && open.reply && (
                      <p className="mt-2 rounded-lg bg-green-shadow9 px-3 py-2 text-sm leading-snug text-green-shadow1">
                        <b>SmartCo&apos;s answer:</b> {open.reply}
                      </p>
                    )}
                    {isAdmin && !open.verified && !open.disowned && (
                      <div className="mt-3 rounded-lg bg-amber-50 px-3 py-3 text-sm leading-snug text-amber-900">
                        <p>
                          {open.from || 'Someone'} sent this without signing in,
                          from a device your business trusts. Was it from your
                          business?
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => answer(true)}
                            className="rounded-md bg-brand-blue px-4 py-2 font-semibold text-white disabled:opacity-50"
                          >
                            Yes, it&apos;s ours
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => answer(false)}
                            className="rounded-md border border-error px-4 py-2 font-semibold text-error disabled:opacity-50"
                          >
                            Not from us
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  {client ? (
                    <SupportChat
                      key={open._id}
                      client={client}
                      complaint={open}
                      myName={name || open.from}
                      onChanged={refreshOpen}
                    />
                  ) : (
                    <p className="text-sm text-gray-shadow4">
                      This complaint can&apos;t be opened on this device. Use
                      the link in the email SmartCo sent.
                    </p>
                  )}
                  {mode === 'device' && (
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="flex items-center gap-1 self-start text-sm font-semibold text-brand-blue hover:underline sm:hidden"
                    >
                      <LuTrash2 className="h-4 w-4" /> Clear chat history
                    </button>
                  )}
                </>
              ) : (
                !error && <p className="text-sm text-gray-shadow4">Loading…</p>
              )}
            </div>
            <Illustration className="hidden aspect-square w-full self-start lg:flex" />
          </div>
        )}
      </main>
      {confirmModal}
    </div>
  );
};

export default Chatbox;
