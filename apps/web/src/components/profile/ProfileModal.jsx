import { useEffect, useState } from 'react'
import {
  AtSign,
  Check,
  Edit3,
  ExternalLink,
  GitBranch,
  GraduationCap,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { getSafeExternalUrl } from '../feed/feedConstants'
import KarmaBadges from './KarmaBadges'

export const PROFILE_SELECT_FIELDS =
  'id, campus_id, full_name, handle, branch, grad_year, helper_karma, builder_karma, skills, github_url, contact_handle, campus:campuses(id, name, slug)'

function getInitials(name) {
  return (name || 'CR')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
}

function normalizeHandle(raw) {
  return raw.trim().replace(/^@+/, '').toLowerCase()
}

export default function ProfileModal({
  profileId,
  currentUserId,
  initialProfile = null,
  isAcceptedPeer = false,
  onClose,
  onProfileUpdated,
}) {
  const isOwnProfile = Boolean(currentUserId && profileId === currentUserId)
  const canRevealContact = isOwnProfile || isAcceptedPeer

  const [profile, setProfile] = useState(initialProfile)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')

  const [fullName, setFullName] = useState(initialProfile?.full_name || '')
  const [handle, setHandle] = useState(initialProfile?.handle || '')
  const [branch, setBranch] = useState(initialProfile?.branch || '')
  const [gradYear, setGradYear] = useState(
    initialProfile?.grad_year ? String(initialProfile.grad_year) : ''
  )
  const [skillsText, setSkillsText] = useState(
    Array.isArray(initialProfile?.skills) ? initialProfile.skills.join(', ') : ''
  )
  const [githubUrl, setGithubUrl] = useState(initialProfile?.github_url || '')
  const [contactHandle, setContactHandle] = useState(
    initialProfile?.contact_handle || ''
  )

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !saving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, saving])

  useEffect(() => {
    if (!profileId) return
    let active = true

    const selectFields = canRevealContact
      ? PROFILE_SELECT_FIELDS
      : 'id, campus_id, full_name, handle, branch, grad_year, helper_karma, builder_karma, skills, campus:campuses(id, name, slug)'

    supabase
      .from('profiles')
      .select(selectFields)
      .eq('id', profileId)
      .single()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setErrorMessage(error.message)
          return
        }

        const safeData = canRevealContact
          ? data
          : { ...data, github_url: null, contact_handle: null }

        setProfile(safeData)
        setFullName(safeData.full_name || '')
        setHandle(safeData.handle || '')
        setBranch(safeData.branch || '')
        setGradYear(safeData.grad_year ? String(safeData.grad_year) : '')
        setSkillsText(
          Array.isArray(safeData.skills) ? safeData.skills.join(', ') : ''
        )
        setGithubUrl(safeData.github_url || '')
        setContactHandle(safeData.contact_handle || '')
      })
      .catch(() => {
        if (active) {
          setErrorMessage('Unable to load profile right now.')
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [profileId, canRevealContact])

  async function handleSave(event) {
    event.preventDefault()
    if (!isOwnProfile || saving) return

    setErrorMessage('')
    setSaveMessage('')

    const trimmedName = fullName.trim()
    const cleanHandle = normalizeHandle(handle)
    const trimmedBranch = branch.trim()
    const trimmedGradYear = gradYear.trim()
    const trimmedGithub = githubUrl.trim()
    const trimmedContact = contactHandle.trim()

    if (!trimmedName) {
      setErrorMessage('Full name is required.')
      return
    }
    if (!cleanHandle || !/^[a-z0-9_.-]{3,30}$/.test(cleanHandle)) {
      setErrorMessage(
        'Handle must be 3–30 characters using letters, numbers, underscores, dots, or hyphens.'
      )
      return
    }

    let parsedGradYear = null
    if (trimmedGradYear) {
      const yearNum = Number(trimmedGradYear)
      if (!Number.isInteger(yearNum) || yearNum < 1990 || yearNum > 2040) {
        setErrorMessage('Enter a valid graduation year (e.g. 2027).')
        return
      }
      parsedGradYear = yearNum
    }

    if (trimmedGithub && !getSafeExternalUrl(trimmedGithub)) {
      setErrorMessage('GitHub URL must start with http:// or https://.')
      return
    }

    const parsedSkills = Array.from(
      new Set(
        skillsText
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      )
    )

    setSaving(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          full_name: trimmedName,
          handle: cleanHandle,
          branch: trimmedBranch || null,
          grad_year: parsedGradYear,
          skills: parsedSkills,
          github_url: trimmedGithub || null,
          contact_handle: trimmedContact || null,
        })
        .eq('id', currentUserId)
        .select(PROFILE_SELECT_FIELDS)
        .single()

      if (error) {
        if (error.code === '23505') {
          setErrorMessage('That handle is already taken. Try another one.')
        } else {
          setErrorMessage(error.message)
        }
        return
      }

      setProfile(data)
      setHandle(data.handle || '')
      setEditing(false)
      setSaveMessage('Profile updated.')
      onProfileUpdated?.(data)
    } catch {
      setErrorMessage('Could not save profile changes. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const displayProfile = profile || initialProfile
  const safeGithubUrl = canRevealContact
    ? getSafeExternalUrl(displayProfile?.github_url)
    : null
  const revealedContactHandle = canRevealContact
    ? displayProfile?.contact_handle
    : null
  const skillsList = Array.isArray(displayProfile?.skills)
    ? displayProfile.skills.filter(Boolean)
    : []

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose()
        }
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-sm font-bold text-indigo-700 ring-1 ring-indigo-100">
              {displayProfile?.full_name ? (
                getInitials(displayProfile.full_name)
              ) : (
                <User className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="profile-modal-title"
                className="truncate text-lg font-bold text-slate-900"
              >
                {displayProfile?.full_name || 'Student Profile'}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                {displayProfile?.handle && (
                  <span className="truncate font-medium text-slate-700">
                    @{displayProfile.handle}
                  </span>
                )}
                {displayProfile?.campus?.name && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    {displayProfile.campus.name}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close profile dialog"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {loading && !displayProfile ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
            <span>Loading profile…</span>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
              >
                {errorMessage}
              </div>
            )}

            {saveMessage && !editing && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{saveMessage}</span>
              </div>
            )}

            {/* Karma Summary */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Campus Karma
                </span>
                <KarmaBadges
                  helperKarma={displayProfile?.helper_karma ?? 0}
                  builderKarma={displayProfile?.builder_karma ?? 0}
                />
              </div>
            </div>

            {editing && isOwnProfile ? (
              <form onSubmit={handleSave} className="space-y-3.5" noValidate>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="profile-full-name"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Full Name
                    </label>
                    <input
                      id="profile-full-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      disabled={saving}
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-handle"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Handle
                    </label>
                    <div className="relative mt-1">
                      <AtSign
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="profile-handle"
                        type="text"
                        value={handle}
                        onChange={(e) => setHandle(e.target.value)}
                        disabled={saving}
                        required
                        className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-8 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="profile-branch"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Branch / Department
                    </label>
                    <input
                      id="profile-branch"
                      type="text"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      disabled={saving}
                      placeholder="CSE, ECE, AI & DS"
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-grad-year"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Graduation Year
                    </label>
                    <input
                      id="profile-grad-year"
                      type="number"
                      min={1990}
                      max={2040}
                      value={gradYear}
                      onChange={(e) => setGradYear(e.target.value)}
                      disabled={saving}
                      placeholder="2027"
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-skills"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Skills <span className="font-normal text-slate-400">(comma-separated)</span>
                  </label>
                  <input
                    id="profile-skills"
                    type="text"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    disabled={saving}
                    placeholder="React, Python, Supabase, UI Design"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-github"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    GitHub URL
                  </label>
                  <input
                    id="profile-github"
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    disabled={saving}
                    placeholder="https://github.com/username"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-contact"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Contact Handle
                  </label>
                  <input
                    id="profile-contact"
                    type="text"
                    value={contactHandle}
                    onChange={(e) => setContactHandle(e.target.value)}
                    disabled={saving}
                    placeholder="Discord: @handle or Telegram: @handle"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Your contact handle and GitHub link are only revealed to peers after a handshake is accepted.
                  </p>
                </div>

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setEditing(false)
                      setErrorMessage('')
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Saving…</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Save Profile</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <>
                {/* Academics & Skills */}
                <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-4">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                      <GraduationCap className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                      {displayProfile?.branch || 'Branch not set'}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      &middot;
                    </span>
                    <span>
                      {displayProfile?.grad_year
                        ? `Class of ${displayProfile.grad_year}`
                        : 'Grad year not set'}
                    </span>
                  </div>

                  <div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                      Skills
                    </span>
                    {skillsList.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {skillsList.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">
                        No skills added yet.
                      </p>
                    )}
                  </div>
                </div>

                {/* Contact & GitHub Reveal */}
                <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Contact &amp; Links
                    </span>
                    {canRevealContact ? (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        {isOwnProfile ? 'Your Private Info' : 'Unlocked via Handshake'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Locked
                      </span>
                    )}
                  </div>

                  {canRevealContact ? (
                    <div className="mt-3 space-y-2.5 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600">
                          <MessageCircle className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                          Contact Handle
                        </span>
                        <span className="min-w-0 break-all text-xs font-semibold text-slate-900">
                          {revealedContactHandle || 'Not added yet'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600">
                          <GitBranch className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
                          GitHub
                        </span>
                        {safeGithubUrl ? (
                          <a
                            href={safeGithubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-w-0 max-w-full items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            <span className="truncate">{safeGithubUrl.replace(/^https?:\/\//, '')}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Not added yet
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <p>
                        Contact handle and GitHub profile are revealed once a handshake
                        between you and this student is accepted.
                      </p>
                    </div>
                  )}
                </div>

                {isOwnProfile && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSaveMessage('')
                        setErrorMessage('')
                        setEditing(true)
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      <span>Edit Profile</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
