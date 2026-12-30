'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { FaExpand, FaUtensils } from 'react-icons/fa';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  screenMeService,
  screenSignInService,
  screenSignOutService,
  screenToken,
  setScreenToken,
} from '@/services/screenServices';
import KitchenOrders from './KitchenOrders';

/*
  The kitchen screen (Premium: 'self_service'), /screen in the console: a device signed in as a
  branch's kitchen screen with the business name and a code a manager made (Screens page), not with
  anyone's account. It stays signed in (the token in localStorage) until a manager signs it out, or
  it is signed out here.
  It checks in every minute (that is what makes it "active": till sales with made-to-order products
  go to the kitchen only while it is). Signed out from the Screens page: back to the sign-in.
  Signed in, it shows the branch's orders to make, with Ready (KitchenOrders.jsx).
*/
const CHECK_IN_MS = 60 * 1000;

const SignIn = ({ notice, onSignedIn }) => {
  const [business, setBusiness] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await screenSignInService(business, code);
    setBusy(false);
    if (r.error) return setError(r.error);
    setScreenToken(r.data.token);
    return onSignedIn(r.data.screen);
  };
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background-1 p-4 text-text-black">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-md"
        aria-label="Sign in the kitchen screen"
      >
        <div className="flex items-center gap-3">
          <Image
            src="/assets/logo_blue.png"
            alt="SmartCo"
            width={40}
            height={40}
          />
          <div>
            <h1 className="text-xl font-semibold">Kitchen screen</h1>
            <p className="text-sm text-text-gray">
              Sign this device in with the code a manager made on the Screens
              page.
            </p>
          </div>
        </div>
        {notice && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {notice}
          </p>
        )}
        <label className="mt-5 block text-sm">
          <span className="font-medium">Business name</span>
          <input
            className="mt-1 w-full rounded-lg border border-gray-border px-3 py-3 text-base"
            autoComplete="organization"
            value={business}
            onChange={(e) => setBusiness(e.target.value)}
            required
          />
        </label>
        <label className="mt-4 block text-sm">
          <span className="font-medium">Code</span>
          <input
            className="mt-1 w-full rounded-lg border border-gray-border px-3 py-3 text-center font-mono text-2xl uppercase tracking-widest"
            placeholder="ABCD-EFGH"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </label>
        {error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-5 w-full rounded-lg bg-brand-green py-3 text-base font-semibold text-white hover:bg-green-shadow1 disabled:opacity-60"
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
};

const Clock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15 * 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="tabular-nums">
      {now.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      })}
    </span>
  );
};

const SignedIn = ({ screen, problem, onProblem, onSignOut }) => {
  const [confirm, confirmModal] = useConfirm();
  const leave = async () => {
    const yes = await confirm({
      title: 'Sign this kitchen screen out?',
      message: 'A manager will need to make a new code to sign it in again.',
      confirmText: 'Sign out',
      danger: true,
    });
    if (yes) onSignOut();
  };
  return (
    <main className="flex h-dvh flex-col bg-gray-900 text-white">
      {confirmModal}
      <header className="flex items-center justify-between gap-3 bg-black/40 px-5 py-3">
        <div className="flex items-center gap-3">
          <FaUtensils className="text-xl text-green-400" aria-hidden="true" />
          <div>
            <div className="font-semibold">
              {screen.name} · {screen.branch.name}
            </div>
            <div className="text-xs text-white/70">{screen.business}</div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-lg">
          <Clock />
          <button
            type="button"
            onClick={() =>
              document.documentElement.requestFullscreen?.().catch(() => {})
            }
            className="rounded-md p-2 text-white/80 hover:bg-white/10"
            aria-label="Full screen"
            title="Full screen"
          >
            <FaExpand />
          </button>
          <button
            type="button"
            onClick={leave}
            className="rounded-md px-3 py-1.5 text-sm text-white/80 hover:bg-white/10"
          >
            Sign out
          </button>
        </div>
      </header>
      {problem && (
        <p className="bg-amber-500 px-5 py-2 text-sm font-medium text-black">
          {problem}
        </p>
      )}
      <KitchenOrders onProblem={onProblem} />
    </main>
  );
};

const KitchenScreen = () => {
  const [screen, setScreen] = useState(undefined); // undefined: checking; null: signed out
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const wake = useRef(null);

  // what the check-in said (null: no token on this device)
  const applyCheckIn = useCallback((r) => {
    if (!r) return setScreen(null);
    if (r.data) {
      setProblem('');
      return setScreen(r.data.screen);
    }
    if (r.signedOut) {
      setScreenToken('');
      setNotice(r.error);
      return setScreen(null);
    }
    if (r.code === 'FEATURE_REQUIRED')
      return setProblem(
        'This screen needs the Premium plan. Ask an admin about the subscription.'
      );
    // offline or the server is busy: keep showing the screen, and try again
    setProblem('Can’t reach SmartCo right now. Trying again…');
    return setScreen((s) => (s === undefined ? null : s));
  }, []);

  useEffect(() => {
    let alive = true;
    const checkIn = () =>
      (screenToken() ? screenMeService() : Promise.resolve(null)).then(
        (r) => alive && applyCheckIn(r)
      );
    checkIn();
    const t = setInterval(checkIn, CHECK_IN_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [applyCheckIn]);

  // keep the display on while signed in (where the browser allows it)
  useEffect(() => {
    if (!screen) return undefined;
    const ask = () =>
      navigator.wakeLock
        ?.request('screen')
        .then((w) => {
          wake.current = w;
        })
        .catch(() => {});
    ask();
    const again = () => document.visibilityState === 'visible' && ask();
    document.addEventListener('visibilitychange', again);
    return () => {
      document.removeEventListener('visibilitychange', again);
      wake.current?.release?.().catch(() => {});
    };
  }, [screen]);

  const signOut = async () => {
    await screenSignOutService();
    setScreenToken('');
    setNotice('');
    setScreen(null);
  };

  if (screen === undefined)
    return <main className="min-h-dvh bg-background-1" aria-busy="true" />;
  if (!screen)
    return (
      <SignIn
        notice={notice}
        onSignedIn={(s) => {
          setNotice('');
          setProblem('');
          setScreen(s);
        }}
      />
    );
  return (
    <SignedIn
      screen={screen}
      problem={problem}
      onProblem={applyCheckIn}
      onSignOut={signOut}
    />
  );
};

export default KitchenScreen;
