import { useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { supabase } from '../lib/supabase'

const ALLOWED_DOMAIN = 'kluniversity.in'

function validateCampusEmail(rawEmail) {
  const email = rawEmail.trim().toLowerCase()
  const parts = email.split('@')
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, email, error: 'Enter a valid university email address.' }
  }
  if (parts[1] !== ALLOWED_DOMAIN) {
    return {
      valid: false,
      email,
      error: `Access is restricted to verified @${ALLOWED_DOMAIN} student emails.`,
    }
  }
  return { valid: true, email, error: null }
}

export default function GatekeeperLogin({ session = null, authLoading = false }) {
  const [email, setEmail] = useState('')
  const [sentEmail, setSentEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [step, setStep] = useState('email')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  async function handleSendOtp(event) {
    event.preventDefault()
    setErrorMessage('')
    setStatusMessage('')

    const check = validateCampusEmail(email)
    if (!check.valid) {
      setErrorMessage(check.error)
      return
    }

    setSubmitting(true)
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: check.email,
        options: {
          emailRedirectTo: window.location.origin,
        },
      })

      if (error) {
        setErrorMessage(error.message)
        return
      }

      setSentEmail(check.email)
      setOtp('')
      setStep('sent')
      setStatusMessage(`Magic link and verification code sent to ${check.email}.`)
    } catch {
      setErrorMessage('Unable to send sign-in email. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault()
    setErrorMessage('')
    setStatusMessage('')

    const token = otp.trim()
    if (!/^\d{6}$/.test(token)) {
      setErrorMessage('Enter the 6-digit verification code from your email.')
      return
    }

    setSubmitting(true)
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: sentEmail,
        token,
        type: 'email',
      })

      if (error) {
        setErrorMessage(error.message)
      }
    } catch {
      setErrorMessage('Verification failed. Please check the code and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResend() {
    if (!sentEmail) return
    setErrorMessage('')
    setStatusMessage('')
    setSubmitting(true)

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: sentEmail,
        options: {
          emailRedirectTo: window.location.origin,
        },
      })

      if (error) {
        setErrorMessage(error.message)
        return
      }

      setStatusMessage(`A fresh magic link and code were sent to ${sentEmail}.`)
    } catch {
      setErrorMessage('Could not resend email. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSignOut() {
    setErrorMessage('')
    setSubmitting(true)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setErrorMessage(error.message)
        return
      }
      setStep('email')
      setEmail('')
      setSentEmail('')
      setOtp('')
      setStatusMessage('')
    } catch {
      setErrorMessage('Unable to sign out right now. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-dvh bg-gradient-to-b from-slate-50 via-white to-indigo-50/60 text-slate-900 flex flex-col justify-center px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <header className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            CommonRoom
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Campus network for favors, hackathon squads, notes &amp; discussions
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-lg shadow-slate-200/50 sm:p-7">
          {authLoading ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium">Checking campus session…</p>
            </div>
          ) : session?.user ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Campus access verified</p>
                  <p className="mt-0.5 truncate text-xs text-emerald-800">
                    Signed in as {session.user.email}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Campus
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    KL University
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Your <span className="font-medium text-slate-900">@{ALLOWED_DOMAIN}</span>{' '}
                  session is active. You&apos;re all set to access CommonRoom.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 active:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                )}
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5 text-xs leading-relaxed text-indigo-950">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                <p>
                  Access is verified exclusively for{' '}
                  <span className="font-semibold">@{ALLOWED_DOMAIN}</span> students.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  {errorMessage}
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
                >
                  {statusMessage}
                </div>
              )}

              {step === 'email' ? (
                <form onSubmit={handleSendOtp} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="campus-email"
                      className="block text-sm font-medium text-slate-800"
                    >
                      University Email
                    </label>
                    <div className="relative mt-1.5">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="campus-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder={`id@${ALLOWED_DOMAIN}`}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={submitting}
                        className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Sending link &amp; code…
                      </>
                    ) : (
                      <>
                        Continue with Magic Link / OTP
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
                    <div>
                      <label
                        htmlFor="email-otp"
                        className="block text-sm font-medium text-slate-800"
                      >
                        6-Digit Verification Code
                      </label>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Click the Magic Link in your inbox, or enter the code sent to{' '}
                        <span className="font-medium text-slate-700">{sentEmail}</span>.
                      </p>
                      <div className="relative mt-2">
                        <KeyRound
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="email-otp"
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          placeholder="123456"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                          disabled={submitting}
                          className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-3.5 text-sm tracking-[0.25em] text-slate-900 placeholder:tracking-normal placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          Verifying…
                        </>
                      ) : (
                        <>
                          Verify Code
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={submitting}
                      className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Resend email
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStep('email')
                        setOtp('')
                        setErrorMessage('')
                        setStatusMessage('')
                      }}
                      disabled={submitting}
                      className="font-medium text-slate-500 hover:text-slate-800 disabled:opacity-50"
                    >
                      Use a different email
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <footer className="mt-6 text-center text-xs text-slate-500">
          Verified student community &middot; @{ALLOWED_DOMAIN}
        </footer>
      </div>
    </main>
  )
}
