import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Handshake,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  X,
} from 'lucide-react'
import KarmaBadges from '../profile/KarmaBadges'
import { formatRelativeTime, getSafeExternalUrl } from './feedConstants'

const HANDSHAKE_STATE_META = {
  pending: {
    label: 'Pending',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  accepted: {
    label: 'Accepted',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  declined: {
    label: 'Declined',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600',
  },
}

function AcceptedContactReveal({ person, title }) {
  const contactHandle = person?.contact_handle?.trim()
  const safeGithubUrl = getSafeExternalUrl(person?.github_url)

  return (
    <div className="mt-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50/70 p-2.5 text-xs">
      <p className="font-semibold text-emerald-900">{title}</p>
      {contactHandle || safeGithubUrl ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-700">
          {contactHandle && (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
              <span className="truncate font-medium text-slate-900">{contactHandle}</span>
            </span>
          )}
          {safeGithubUrl && (
            <a
              href={safeGithubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-w-0 max-w-full items-center gap-1 font-medium text-indigo-700 hover:underline"
            >
              <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{safeGithubUrl.replace(/^https?:\/\//, '')}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          )}
        </div>
      ) : (
        <p className="mt-1 text-emerald-800/80">
          Handshake accepted, though this member has not added a contact handle or GitHub URL yet.
        </p>
      )}
    </div>
  )
}

export default function PostHandshakes({
  post,
  currentUserId,
  handshakes = [],
  busyActionKey = '',
  errorMessage = '',
  onSendHandshake,
  onUpdateHandshakeState,
  onViewProfile,
}) {
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState('')

  const isOwner = Boolean(currentUserId && post.author_id === currentUserId)
  const myHandshake = handshakes.find(
    (item) => item.applicant_id === currentUserId
  )
  const karmaLabel = post.category === 'favor' ? 'Helper Karma' : 'Builder Karma'
  const actionLabel =
    post.category === 'favor' ? 'Offer Help' : 'Join Squad'

  async function handleSendSubmit(event) {
    event.preventDefault()
    const ok = await onSendHandshake?.(post.id, note)
    if (ok) {
      setNote('')
      setNoteOpen(false)
    }
  }

  if (!isOwner) {
    const sending = busyActionKey === `send:${post.id}`

    return (
      <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
        {myHandshake ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Handshake className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <span>Your Handshake</span>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  HANDSHAKE_STATE_META[myHandshake.state]?.badgeClass ||
                  'border-slate-200 bg-white text-slate-700'
                }`}
              >
                {HANDSHAKE_STATE_META[myHandshake.state]?.label ||
                  myHandshake.state}
              </span>
            </div>

            {myHandshake.note && (
              <p className="break-words text-xs leading-relaxed text-slate-600">
                &ldquo;{myHandshake.note}&rdquo;
              </p>
            )}

            {myHandshake.state === 'pending' && (
              <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>
                  Author contact handle &amp; GitHub unlock once accepted.
                </span>
              </p>
            )}

            {(myHandshake.state === 'accepted' ||
              myHandshake.state === 'completed') && (
              <AcceptedContactReveal
                person={post.author}
                title="Author Contact Unlocked"
              />
            )}

            {myHandshake.state === 'completed' && (
              <p className="text-xs font-medium text-emerald-700">
                Marked completed &middot; +1 {karmaLabel}
              </p>
            )}
          </div>
        ) : post.status === 'resolved' ? (
          <p className="text-xs text-slate-500">
            This {post.category} has been resolved and is no longer accepting handshakes.
          </p>
        ) : !noteOpen ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-600">
              {post.category === 'favor'
                ? 'Can you help out with this favor?'
                : 'Interested in teaming up for this squad?'}
            </span>
            <button
              type="button"
              onClick={() => setNoteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
            >
              <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Send Handshake &middot; {actionLabel}</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendSubmit} className="space-y-2.5">
            <div>
              <label
                htmlFor={`handshake-note-${post.id}`}
                className="block text-xs font-medium text-slate-700"
              >
                Optional short note
              </label>
              <input
                id={`handshake-note-${post.id}`}
                type="text"
                maxLength={180}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={sending}
                placeholder={
                  post.category === 'favor'
                    ? 'I am near C-Block and can drop it off in 10 mins'
                    : 'React + Node dev here, happy to team up'
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setNoteOpen(false)
                  setNote('')
                }}
                disabled={sending}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Send Handshake</span>
              </button>
            </div>
          </form>
        )}

        {errorMessage && (
          <p role="alert" className="mt-2 text-xs text-rose-600">
            {errorMessage}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Handshake className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Incoming Handshakes</span>
        </div>
        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
          {handshakes.length}
        </span>
      </div>

      {handshakes.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">
          No handshakes received yet.
        </p>
      ) : (
        <ul className="mt-2.5 space-y-2">
          {handshakes.map((handshake) => {
            const applicantName =
              handshake.applicant?.full_name || 'Campus Member'
            const applicantHandle = handshake.applicant?.handle
              ? `@${handshake.applicant.handle}`
              : ''
            const timeLabel = formatRelativeTime(handshake.created_at)
            const stateMeta = HANDSHAKE_STATE_META[handshake.state] || {
              label: handshake.state,
              badgeClass: 'border-slate-200 bg-white text-slate-700',
            }
            const isUpdating = busyActionKey === `update:${handshake.id}`

            return (
              <li
                key={handshake.id}
                className="rounded-xl border border-slate-200/80 bg-white p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          onViewProfile?.(
                            handshake.applicant_id,
                            handshake.applicant
                          )
                        }
                        className="font-semibold text-slate-900 transition hover:text-indigo-600"
                      >
                        {applicantName}
                      </button>
                      {applicantHandle && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile?.(
                              handshake.applicant_id,
                              handshake.applicant
                            )
                          }
                          className="text-slate-500 transition hover:text-indigo-600"
                        >
                          {applicantHandle}
                        </button>
                      )}
                      {timeLabel && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            &middot;
                          </span>
                          <span className="text-slate-500">{timeLabel}</span>
                        </>
                      )}
                    </div>
                    <div className="mt-1.5">
                      <KarmaBadges
                        helperKarma={handshake.applicant?.helper_karma ?? 0}
                        builderKarma={handshake.applicant?.builder_karma ?? 0}
                        compact
                      />
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${stateMeta.badgeClass}`}
                  >
                    {stateMeta.label}
                  </span>
                </div>

                {handshake.note && (
                  <p className="mt-2 break-words text-xs leading-relaxed text-slate-600">
                    &ldquo;{handshake.note}&rdquo;
                  </p>
                )}

                {handshake.state === 'pending' && (
                  <div className="mt-2.5 space-y-2">
                    <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>Accept to reveal contact handle &amp; GitHub</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          onUpdateHandshakeState?.(post, handshake, 'accepted')
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {isUpdating ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          onUpdateHandshakeState?.(post, handshake, 'declined')
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                )}

                {(handshake.state === 'accepted' ||
                  handshake.state === 'completed') && (
                  <AcceptedContactReveal
                    person={handshake.applicant}
                    title="Applicant Contact Unlocked"
                  />
                )}

                {handshake.state === 'accepted' && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() =>
                        onUpdateHandshakeState?.(post, handshake, 'completed')
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {isUpdating ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>Mark Completed (+1 {karmaLabel})</span>
                    </button>
                  </div>
                )}

                {handshake.state === 'completed' && (
                  <p className="mt-2 text-xs font-medium text-emerald-700">
                    Completed &middot; +1 {karmaLabel} awarded
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {errorMessage && (
        <p role="alert" className="mt-2 text-xs text-rose-600">
          {errorMessage}
        </p>
      )}
    </div>
  )
}
