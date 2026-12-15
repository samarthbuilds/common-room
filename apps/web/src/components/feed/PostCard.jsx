import { useState } from 'react'
import {
  ArrowBigDown,
  ArrowBigUp,
  ExternalLink,
  MessageSquare,
} from 'lucide-react'
import KarmaBadges from '../profile/KarmaBadges'
import {
  CATEGORY_META,
  STATUS_META,
  formatRelativeTime,
  getSafeExternalUrl,
} from './feedConstants'
import PostComments from './PostComments'
import PostHandshakes from './PostHandshakes'

const URGENCY_LABELS = {
  low: 'Flexible',
  normal: 'Today',
  urgent: 'Urgent',
}

function PostDetails({ details }) {
  if (!details || typeof details !== 'object') return null

  const chips = []

  if (details.urgency) {
    chips.push({
      key: 'urgency',
      label: `Urgency: ${URGENCY_LABELS[details.urgency] || details.urgency}`,
      tone:
        details.urgency === 'urgent'
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-amber-200 bg-amber-50 text-amber-800',
    })
  }
  if (details.reward) {
    chips.push({
      key: 'reward',
      label: `Reward: ${details.reward}`,
      tone: 'border-amber-200 bg-amber-50 text-amber-800',
    })
  }
  if (details.roles_needed) {
    chips.push({
      key: 'roles',
      label: `Roles: ${details.roles_needed}`,
      tone: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    })
  }
  if (details.subject) {
    chips.push({
      key: 'subject',
      label: details.subject,
      tone: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    })
  }
  if (details.course) {
    chips.push({
      key: 'course',
      label: details.course,
      tone: 'border-slate-200 bg-slate-100 text-slate-700',
    })
  }
  if (details.topic) {
    chips.push({
      key: 'topic',
      label: `#${details.topic}`,
      tone: 'border-sky-200 bg-sky-50 text-sky-700',
    })
  }

  const skills = Array.isArray(details.skills_needed)
    ? details.skills_needed.filter(Boolean)
    : typeof details.skills_needed === 'string'
      ? details.skills_needed
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []

  const safeResourceUrl = getSafeExternalUrl(details.resource_url)

  if (chips.length === 0 && skills.length === 0 && !safeResourceUrl) {
    return null
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-medium ${chip.tone}`}
        >
          {chip.label}
        </span>
      ))}
      {skills.map((skill) => (
        <span
          key={`skill-${skill}`}
          className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
        >
          {skill}
        </span>
      ))}
      {safeResourceUrl && (
        <a
          href={safeResourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
        >
          Open Notes
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      )}
    </div>
  )
}

export default function PostCard({
  post,
  currentUserId,
  userVote = 0,
  voting = false,
  voteError = '',
  commentCount,
  realtimeComments = [],
  isRealtimeNew = false,
  handshakes = [],
  busyHandshakeKey = '',
  handshakeError = '',
  onVote,
  onCommentCountResolved,
  onCommentAdded,
  onSendHandshake,
  onUpdateHandshakeState,
  onViewProfile,
}) {
  const [commentsOpen, setCommentsOpen] = useState(false)
  const authorName = post.author?.full_name || 'Campus Member'
  const authorHandle = post.author?.handle ? `@${post.author.handle}` : ''
  const initials = authorName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')

  const category = CATEGORY_META[post.category] || {
    label: post.category || 'Post',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
  }
  const status = STATUS_META[post.status] || {
    label: post.status || 'Open',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
  }
  const timeLabel = formatRelativeTime(post.created_at)

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-xs transition hover:border-slate-300/90 hover:shadow-sm sm:p-5 ${
        isRealtimeNew
          ? 'animate-feed-enter border-indigo-200 ring-2 ring-indigo-500/10'
          : 'border-slate-200/90'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={() => onViewProfile?.(post.author_id, post.author)}
            aria-label={`View ${authorName}'s profile`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100 transition hover:bg-indigo-100"
          >
            {initials || 'CR'}
          </button>
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onViewProfile?.(post.author_id, post.author)}
              className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 transition hover:text-indigo-600"
            >
              {authorName}
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              {authorHandle && (
                <button
                  type="button"
                  onClick={() => onViewProfile?.(post.author_id, post.author)}
                  className="truncate transition hover:text-indigo-600"
                >
                  {authorHandle}
                </button>
              )}
              {authorHandle && timeLabel && <span aria-hidden="true">&middot;</span>}
              {timeLabel && <span>{timeLabel}</span>}
            </div>
            <div className="mt-1">
              <KarmaBadges
                helperKarma={post.author?.helper_karma ?? 0}
                builderKarma={post.author?.builder_karma ?? 0}
                compact
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${category.badgeClass}`}
          >
            {category.label}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${status.badgeClass}`}
          >
            {status.label}
          </span>
        </div>
      </div>

      <h2 className="mt-3 break-words text-base font-semibold leading-snug text-slate-900 sm:text-lg">
        {post.title}
      </h2>

      {post.body && (
        <p className="mt-1.5 break-words whitespace-pre-line text-sm leading-relaxed text-slate-600">
          {post.body}
        </p>
      )}

      <PostDetails details={post.details} />

      {(post.category === 'favor' || post.category === 'squad') && (
        <PostHandshakes
          post={post}
          currentUserId={currentUserId}
          handshakes={handshakes}
          busyActionKey={busyHandshakeKey}
          errorMessage={handshakeError}
          onSendHandshake={onSendHandshake}
          onUpdateHandshakeState={onUpdateHandshakeState}
          onViewProfile={onViewProfile}
        />
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div
          className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="Vote on post"
        >
          <button
            type="button"
            onClick={() => onVote?.(post.id, 1)}
            disabled={voting}
            aria-label="Upvote post"
            aria-pressed={userVote === 1}
            className={`inline-flex items-center justify-center rounded-lg p-1.5 transition disabled:opacity-50 ${
              userVote === 1
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-white hover:text-indigo-600'
            }`}
          >
            <ArrowBigUp
              className={`h-4 w-4 ${userVote === 1 ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>

          <span
            className={`min-w-[2rem] px-1.5 text-center text-xs font-semibold tabular-nums ${
              userVote === 1
                ? 'text-indigo-700'
                : userVote === -1
                  ? 'text-rose-700'
                  : 'text-slate-700'
            }`}
          >
            {post.upvotes ?? 0}
          </span>

          <button
            type="button"
            onClick={() => onVote?.(post.id, -1)}
            disabled={voting}
            aria-label="Downvote post"
            aria-pressed={userVote === -1}
            className={`inline-flex items-center justify-center rounded-lg p-1.5 transition disabled:opacity-50 ${
              userVote === -1
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-white hover:text-rose-600'
            }`}
          >
            <ArrowBigDown
              className={`h-4 w-4 ${userVote === -1 ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCommentsOpen((prev) => !prev)}
          aria-expanded={commentsOpen}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            commentsOpen
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {typeof commentCount === 'number'
              ? `${commentCount} ${commentCount === 1 ? 'Comment' : 'Comments'}`
              : 'Comments'}
          </span>
        </button>
      </div>

      {voteError && (
        <p role="alert" className="mt-2 text-xs text-rose-600">
          {voteError}
        </p>
      )}

      {commentsOpen && (
        <PostComments
          postId={post.id}
          currentUserId={currentUserId}
          realtimeComments={realtimeComments}
          onCommentCountResolved={onCommentCountResolved}
          onCommentAdded={onCommentAdded}
          onViewProfile={onViewProfile}
        />
      )}
    </article>
  )
}
