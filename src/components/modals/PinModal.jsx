import React, { useState, useEffect } from 'react';
import {
  PRESET_RECOVERY_QUESTIONS,
  verifyPin,
  verifyRecoveryAnswer,
} from '../../utils/ownerSafety';

export default function PinModal({
  mode, // 'setup' | 'unlock' | 'disable' | null
  pinConfig,
  darkMode,
  onClose,
  onSavePin,
  onUnlockSuccess,
  onDisableSuccess,
}) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [question, setQuestion] = useState(
    pinConfig?.recoveryQuestion || PRESET_RECOVERY_QUESTIONS[0]
  );
  const [answer, setAnswer] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setPin('');
    setConfirmPin('');
    setAnswer('');
    setRecoveryInput('');
    setShowForgot(false);
    setError('');
    setQuestion(pinConfig?.recoveryQuestion || PRESET_RECOVERY_QUESTIONS[0]);
  }, [mode, pinConfig]);

  if (!mode) return null;

  const isSetup = mode === 'setup';
  const isDisable = mode === 'disable';

  const cardBg = darkMode
    ? 'bg-slate-900 border-slate-700 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';

  const inputBg = darkMode
    ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-400'
    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400';

  const handlePinChange = (setter) => (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 4);
    setter(digitsOnly);
    setError('');
  };

  const handleSetupSubmit = (e) => {
    e.preventDefault();
    if (pin.length !== 4) return setError('PIN must be exactly 4 digits.');
    if (pin !== confirmPin) return setError('PINs do not match.');
    if (!question.trim()) return setError('Please pick a recovery question.');
    if (answer.trim().length < 2) {
      return setError('Please enter a recovery answer (at least 2 characters).');
    }

    onSavePin({
      enabled: true,
      pin,
      recoveryQuestion: question.trim(),
      recoveryAnswer: answer.trim(),
    });
  };

  const handleVerifySubmit = (e) => {
    e.preventDefault();
    if (pin.length !== 4) return setError('Enter your 4-digit PIN.');
    if (!verifyPin(pin, pinConfig)) {
      return setError('Incorrect PIN. Try again or tap "Forgot PIN?".');
    }

    if (isDisable) onDisableSuccess();
    else onUnlockSuccess();
  };

  const handleRecoverySubmit = (e) => {
    e.preventDefault();
    if (!recoveryInput.trim()) return setError('Enter your recovery answer.');
    if (!verifyRecoveryAnswer(recoveryInput, pinConfig)) {
      return setError('Recovery answer does not match.');
    }

    // Recovery passed: unlock or turn off lock cleanly
    if (isDisable) onDisableSuccess();
    else onUnlockSuccess(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className={`w-full max-w-sm rounded-3xl border p-5 shadow-2xl ${cardBg}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-black">
            {isSetup
              ? 'Set Owner PIN'
              : showForgot
              ? 'Recover Owner PIN'
              : isDisable
              ? 'Turn Off PIN Lock'
              : 'Unlock Owner Mode'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold opacity-60 hover:opacity-100 px-2 py-1"
          >
            ✕
          </button>
        </div>

        {/* MODE 1: SETUP NEW PIN + RECOVERY QUESTION */}
        {isSetup && (
          <form onSubmit={handleSetupSubmit} className="space-y-3">
            <p className="text-xs opacity-70">
              Create a 4-digit PIN to hide cost prices, profit reports, and settings when a bantay uses the phone.
            </p>

            <div>
              <label className="block text-[11px] font-bold uppercase opacity-70 mb-1">
                4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={handlePinChange(setPin)}
                placeholder="••••"
                className={`w-full rounded-xl border px-3 py-2.5 text-center text-lg font-black tracking-[0.5em] ${inputBg}`}
                autoFocus
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase opacity-70 mb-1">
                Confirm 4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={handlePinChange(setConfirmPin)}
                placeholder="••••"
                className={`w-full rounded-xl border px-3 py-2.5 text-center text-lg font-black tracking-[0.5em] ${inputBg}`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase opacity-70 mb-1">
                Recovery Question (if you forget PIN)
              </label>
              <select
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-semibold ${inputBg}`}
              >
                {PRESET_RECOVERY_QUESTIONS.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase opacity-70 mb-1">
                Your Answer
              </label>
              <input
                type="text"
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  setError('');
                }}
                placeholder="e.g., Bantay, Adobo, Peñaplata"
                className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold ${inputBg}`}
              />
            </div>

            {error && <p className="text-xs font-bold text-rose-500">{error}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-slate-500/30 py-2.5 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-black text-white active:scale-95"
              >
                Save & Enable PIN
              </button>
            </div>
          </form>
        )}

        {/* MODE 2: ENTER PIN (UNLOCK OR DISABLE) */}
        {!isSetup && !showForgot && (
          <form onSubmit={handleVerifySubmit} className="space-y-3">
            <p className="text-xs opacity-70">
              {isDisable
                ? 'Enter your current 4-digit PIN to remove password protection.'
                : 'Enter your 4-digit Owner PIN to unlock restricted tabs and actions.'}
            </p>

            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={handlePinChange(setPin)}
              placeholder="••••"
              className={`w-full rounded-xl border px-3 py-3 text-center text-xl font-black tracking-[0.6em] ${inputBg}`}
              autoFocus
            />

            {error && <p className="text-xs font-bold text-rose-500">{error}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-slate-500/30 py-2.5 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-black text-white active:scale-95"
              >
                {isDisable ? 'Turn Off PIN' : 'Unlock'}
              </button>
            </div>

            {pinConfig?.recoveryQuestion && (
              <button
                type="button"
                onClick={() => {
                  setShowForgot(true);
                  setError('');
                }}
                className="w-full pt-1 text-center text-xs font-bold text-amber-500 underline"
              >
                Forgot PIN?
              </button>
            )}
          </form>
        )}

        {/* MODE 3: FORGOT PIN RECOVERY */}
        {!isSetup && showForgot && (
          <form onSubmit={handleRecoverySubmit} className="space-y-3">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <div className="text-[10px] font-black uppercase text-amber-500">
                Security Question
              </div>
              <div className="text-xs font-bold mt-0.5">
                {pinConfig?.recoveryQuestion}
              </div>
            </div>

            <input
              type="text"
              value={recoveryInput}
              onChange={(e) => {
                setRecoveryInput(e.target.value);
                setError('');
              }}
              placeholder="Type your recovery answer"
              className={`w-full rounded-xl border px-3 py-2.5 text-sm font-semibold ${inputBg}`}
              autoFocus
            />

            {error && <p className="text-xs font-bold text-rose-500">{error}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowForgot(false);
                  setError('');
                }}
                className="flex-1 rounded-xl border border-slate-500/30 py-2.5 text-xs font-bold"
              >
                Back to PIN
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-amber-500 py-2.5 text-xs font-black text-slate-950 active:scale-95"
              >
                Verify & Unlock
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}