import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, MessageSquare, Send } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { formatRelativeTime } from './feedConstants'

export default function PostComments({
  postId,
  currentUserId,
  realtimeComments = [],
  onCommentCountResolved,
  onCommentAdded,
  onViewProfile,
}) {
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fetchComments = useCallback(async () => {
    const { data, error } = await supabase
      .from('comments')
      .select(
        `
        id,
        post_id,
        author_id,
        parent_id,
        body,
        upvotes,
        created_at,
        author:profiles (
          id,
          full_name,
          handle
        )
      `
      )
      .eq('post_id', postId)
      .order('created_at', { ascending: true })

    if (error) {
      throw new Error(error.message)
    }

    return data || []
  }, [postId])

  useEffect(() => {
    let active = true

    fetchComments()
      .then((rows) => {
        if (!active) return
        setComments(rows)
        setErrorMessage('')
        onCommentCountResolved?.(
          postId,
          rows.length,
          rows.map((item) => item.id)
        )
      })
      .catch((error) => {
        if (!active) return
        setErrorMessage(
          error?.message || 'Unable to load comments right now.'
        )
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [postId, fetchComments, onCommentCountResolved])

  async function handleRetry() {
    setLoading(true)
    setErrorMessage('')
    try {
      const rows = await fetchComments()
      setComments(rows)
      onCommentCountResolved?.(
        postId,
        rows.length,
        rows.map((item) => item.id)
      )
    } catch (error) {
      setErrorMessage(error?.message || 'Unable to load comments right now.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    const trimmed = body.trim()
    if (!trimmed) {
      setErrorMessage('Write a comment before posting.')
      return
    }
    if (!currentUserId) {
      setErrorMessage('You must be signed in to comment.')
      return
    }

    setSubmitting(true)
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert({
          post_id: postId,
          author_id: currentUserId,
          body: trimmed,
        })
        .select(
          `
          id,
          post_id,
          author_id,
          parent_id,
          body,
          upvotes,
          created_at,
          author:profiles (
            id,
            full_name,
            handle
          )
        `
        )
        .single()

      if (error) {
        setErrorMessage(error.message)
        return
      }

      setComments((prev) =>
        prev.some((item) => item.id === data.id) ? prev : [...prev, data]
      )
      setBody('')
      onCommentAdded?.(postId, data.id)
    } catch {
      setErrorMessage('Could not post comment. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const mergedComments = useMemo(() => {
    const byId = new Map()
    for (const item of comments) {
      byId.set(item.id, item)
    }
    for (const item of realtimeComments) {
      if (!item?.id) continue
      if (item.__deleted) {
        byId.delete(item.id)
      } else {
        byId.set(item.id, { ...byId.get(item.id), ...item })
      }
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(a.created_at) - new Date(b.created_at)
    )
  }, [comments, realtimeComments])

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      {loading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" aria-hidden="true" />
          <span>Loading comments…</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={handleRetry}
                className="font-semibold underline hover:text-rose-900"
              >
                Retry
              </button>
            </div>
          )}

          {mergedComments.length === 0 && !errorMessage ? (
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>No comments yet. Start the discussion below.</span>
            </div>
          ) : (
            <ul className="space-y-2">
              {mergedComments.map((comment) => {
                const authorName = comment.author?.full_name || 'Campus Member'
                const authorHandle = comment.author?.handle
                  ? `@${comment.author.handle}`
                  : ''
                const timeLabel = formatRelativeTime(comment.created_at)

                return (
                  <li
                    key={comment.id}
                    className={`rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 ${
                      comment.__isRealtime ? 'animate-feed-enter' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          onViewProfile?.(comment.author_id, comment.author)
                        }
                        className="font-semibold text-slate-900 transition hover:text-indigo-600"
                      >
                        {authorName}
                      </button>
                      {authorHandle && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile?.(comment.author_id, comment.author)
                          }
                          className="text-slate-500 transition hover:text-indigo-600"
                        >
                          {authorHandle}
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
                    <p className="mt-1 break-words whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {comment.body}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}

          <form onSubmit={handleSubmit} className="flex items-end gap-2 pt-1">
            <label htmlFor={`comment-input-${postId}`} className="sr-only">
              Write a comment
            </label>
            <textarea
              id={`comment-input-${postId}`}
              rows={1}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={submitting}
              placeholder="Write a comment…"
              className="min-h-[38px] flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={submitting || !body.trim()}
              className="inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Post</span>
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
