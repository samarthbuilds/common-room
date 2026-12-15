import { useEffect, useState } from 'react'
import { Loader2, Plus, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { FEED_TABS } from './feedConstants'

const COMPOSER_CATEGORIES = FEED_TABS.filter((tab) => tab.id !== 'all')

const URGENCY_OPTIONS = [
  { id: 'low', label: 'Flexible' },
  { id: 'normal', label: 'Today' },
  { id: 'urgent', label: 'Urgent' },
]

function buildDetailsPayload(category, fields) {
  if (category === 'favor') {
    const details = {}
    if (fields.reward.trim()) details.reward = fields.reward.trim()
    if (fields.urgency) details.urgency = fields.urgency
    return details
  }

  if (category === 'squad') {
    const details = {}
    if (fields.rolesNeeded.trim()) details.roles_needed = fields.rolesNeeded.trim()
    const skills = fields.skillsNeeded
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (skills.length > 0) details.skills_needed = skills
    return details
  }

  if (category === 'notes') {
    const details = {}
    if (fields.subject.trim()) details.subject = fields.subject.trim()
    if (fields.courseCode.trim()) details.course = fields.courseCode.trim()
    if (fields.resourceUrl.trim()) details.resource_url = fields.resourceUrl.trim()
    return details
  }

  if (category === 'discussion') {
    const details = {}
    if (fields.topic.trim()) details.topic = fields.topic.trim()
    return details
  }

  return {}
}

export default function NewPostModal({
  campusId,
  authorId,
  initialCategory = 'favor',
  onClose,
  onCreated,
}) {
  const defaultCategory = initialCategory !== 'all' ? initialCategory : 'favor'

  const [category, setCategory] = useState(defaultCategory)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [reward, setReward] = useState('')
  const [urgency, setUrgency] = useState('normal')
  const [rolesNeeded, setRolesNeeded] = useState('')
  const [skillsNeeded, setSkillsNeeded] = useState('')
  const [subject, setSubject] = useState('')
  const [courseCode, setCourseCode] = useState('')
  const [resourceUrl, setResourceUrl] = useState('')
  const [topic, setTopic] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !submitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, submitting])

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    const trimmedTitle = title.trim()
    const trimmedBody = body.trim()

    if (!trimmedTitle) {
      setErrorMessage('Please enter a title for your post.')
      return
    }
    if (category === 'notes' && resourceUrl.trim()) {
      try {
        const parsed = new URL(resourceUrl.trim())
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          setErrorMessage('Resource link must start with http:// or https://.')
          return
        }
      } catch {
        setErrorMessage('Enter a valid URL for the notes link (including https://).')
        return
      }
    }
    if (!campusId || !authorId) {
      setErrorMessage('Campus profile not loaded yet. Please refresh and try again.')
      return
    }

    const details = buildDetailsPayload(category, {
      reward,
      urgency,
      rolesNeeded,
      skillsNeeded,
      subject,
      courseCode,
      resourceUrl,
      topic,
    })

    setSubmitting(true)
    try {
      const { data, error } = await supabase
        .from('posts')
        .insert({
          campus_id: campusId,
          author_id: authorId,
          category,
          title: trimmedTitle,
          body: trimmedBody || null,
          status: 'open',
          details,
        })
        .select(
          `
          id,
          campus_id,
          author_id,
          category,
          title,
          body,
          upvotes,
          status,
          details,
          created_at,
          author:profiles (
            id,
            full_name,
            handle,
            branch,
            grad_year,
            helper_karma,
            builder_karma,
            skills,
            github_url,
            contact_handle
          )
        `
        )
        .single()

      if (error) {
        setErrorMessage(error.message)
        return
      }

      onCreated(data)
    } catch {
      setErrorMessage('Unable to create post right now. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-post-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose()
        }
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div>
            <h2
              id="new-post-title"
              className="text-lg font-semibold text-slate-900"
            >
              New Campus Post
            </h2>
            <p className="text-xs text-slate-500">
              Share with verified students on your campus
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close new post dialog"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {errorMessage}
            </div>
          )}

          <div>
            <span className="block text-sm font-medium text-slate-800">
              Category
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {COMPOSER_CATEGORIES.map((item) => {
                const selected = category === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCategory(item.id)}
                    disabled={submitting}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="post-title"
              className="block text-sm font-medium text-slate-800"
            >
              Title
            </label>
            <input
              id="post-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={submitting}
              placeholder={
                category === 'favor'
                  ? 'Need a laptop charger near C-Block for 2 hours'
                  : category === 'squad'
                    ? 'Looking for a backend & UI teammate for SIH'
                    : category === 'notes'
                      ? 'Unit 3 OS scheduling & deadlock concise notes'
                      : 'Best spots on campus for late-evening study?'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div>
            <label
              htmlFor="post-body"
              className="block text-sm font-medium text-slate-800"
            >
              Body <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="post-body"
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={submitting}
              placeholder="Add context, location, timing, or expectations..."
              className="mt-1.5 w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {category === 'favor' && (
            <div className="space-y-3 rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Favor Details (Optional)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="favor-reward"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Reward / Thank-you
                  </label>
                  <input
                    id="favor-reward"
                    type="text"
                    value={reward}
                    onChange={(e) => setReward(e.target.value)}
                    disabled={submitting}
                    placeholder="Chai, ₹100, or return favor"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <span className="block text-xs font-medium text-slate-700">
                    Urgency
                  </span>
                  <div className="mt-1 grid grid-cols-3 gap-1.5">
                    {URGENCY_OPTIONS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setUrgency(option.id)}
                        disabled={submitting}
                        className={`rounded-lg border px-2 py-2 text-xs font-medium transition ${
                          urgency === option.id
                            ? 'border-amber-500 bg-amber-100 text-amber-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {category === 'squad' && (
            <div className="space-y-3 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
                Squad Details (Optional)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="squad-roles"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Roles Needed
                  </label>
                  <input
                    id="squad-roles"
                    type="text"
                    value={rolesNeeded}
                    onChange={(e) => setRolesNeeded(e.target.value)}
                    disabled={submitting}
                    placeholder="Frontend, ML, Pitch"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="squad-skills"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Skills (comma-separated)
                  </label>
                  <input
                    id="squad-skills"
                    type="text"
                    value={skillsNeeded}
                    onChange={(e) => setSkillsNeeded(e.target.value)}
                    disabled={submitting}
                    placeholder="React, Python, Figma"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            </div>
          )}

          {category === 'notes' && (
            <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Notes Details (Optional)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="notes-subject"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Subject
                  </label>
                  <input
                    id="notes-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    disabled={submitting}
                    placeholder="Operating Systems"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="notes-course"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Course Code
                  </label>
                  <input
                    id="notes-course"
                    type="text"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    disabled={submitting}
                    placeholder="22CS2104"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="notes-url"
                  className="block text-xs font-medium text-slate-700"
                >
                  Resource Link
                </label>
                <input
                  id="notes-url"
                  type="url"
                  value={resourceUrl}
                  onChange={(e) => setResourceUrl(e.target.value)}
                  disabled={submitting}
                  placeholder="https://drive.google.com/..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          )}

          {category === 'discussion' && (
            <div className="space-y-2 rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-800">
                Discussion Tag (Optional)
              </p>
              <div>
                <label
                  htmlFor="discussion-topic"
                  className="block text-xs font-medium text-slate-700"
                >
                  Topic
                </label>
                <input
                  id="discussion-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  disabled={submitting}
                  placeholder="Placements, Hostels, Clubs"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Posting…
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Publish Post
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
