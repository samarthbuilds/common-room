import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  GraduationCap,
  Inbox,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { FEED_TABS } from '../components/feed/feedConstants'
import NewPostModal from '../components/feed/NewPostModal'
import PostCard from '../components/feed/PostCard'
import PostSkeleton from '../components/feed/PostSkeleton'

export default function CampusFeed({ session }) {
  const [profile, setProfile] = useState(null)
  const [posts, setPosts] = useState([])
  const [userVotes, setUserVotes] = useState({})
  const [votingPostIds, setVotingPostIds] = useState({})
  const [voteErrors, setVoteErrors] = useState({})
  const [commentCounts, setCommentCounts] = useState({})
  const [activeCategory, setActiveCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)

  const userId = session?.user?.id

  const fetchFeedData = useCallback(async (targetUserId) => {
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('id, campus_id, full_name, handle, campus:campuses(id, name, slug)')
      .eq('id', targetUserId)
      .single()

    if (profileError) {
      throw new Error(profileError.message)
    }

    const { data: postsData, error: postsError } = await supabase
      .from('posts')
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
          handle
        ),
        comments (count)
      `
      )
      .eq('campus_id', profileData.campus_id)
      .order('created_at', { ascending: false })

    if (postsError) {
      throw new Error(postsError.message)
    }

    const normalizedPosts = postsData || []
    const initialCommentCounts = {}
    for (const post of normalizedPosts) {
      const embeddedCount = post.comments?.[0]?.count
      if (typeof embeddedCount === 'number') {
        initialCommentCounts[post.id] = embeddedCount
      }
    }

    const votesMap = {}
    if (normalizedPosts.length > 0) {
      const postIds = normalizedPosts.map((post) => post.id)
      const { data: votesData, error: votesError } = await supabase
        .from('votes')
        .select('target_id, value')
        .eq('user_id', targetUserId)
        .in('target_id', postIds)

      if (!votesError && Array.isArray(votesData)) {
        for (const row of votesData) {
          votesMap[row.target_id] = row.value
        }
      }
    }

    return {
      profileData,
      postsData: normalizedPosts,
      votesMap,
      initialCommentCounts,
    }
  }, [])

  useEffect(() => {
    if (!userId) return
    let active = true

    fetchFeedData(userId)
      .then(({ profileData, postsData, votesMap, initialCommentCounts }) => {
        if (!active) return
        setProfile(profileData)
        setPosts(postsData)
        setUserVotes(votesMap)
        setCommentCounts(initialCommentCounts)
        setErrorMessage('')
      })
      .catch((error) => {
        if (!active) return
        setErrorMessage(
          error?.message || 'Could not load your campus feed. Please try again.'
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
  }, [userId, fetchFeedData])

  async function handleReload({ silent = false } = {}) {
    if (!userId) return

    if (silent) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    setErrorMessage('')

    try {
      const { profileData, postsData, votesMap, initialCommentCounts } =
        await fetchFeedData(userId)
      setProfile(profileData)
      setPosts(postsData)
      setUserVotes(votesMap)
      setCommentCounts(initialCommentCounts)
    } catch (error) {
      setErrorMessage(
        error?.message || 'Could not load your campus feed. Please try again.'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const filteredPosts = useMemo(() => {
    if (activeCategory === 'all') return posts
    return posts.filter((post) => post.category === activeCategory)
  }, [posts, activeCategory])

  const activeTabLabel =
    FEED_TABS.find((tab) => tab.id === activeCategory)?.label || 'All'

  async function handleSignOut() {
    setSigningOut(true)
    setErrorMessage('')
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setErrorMessage(error.message)
      }
    } catch {
      setErrorMessage('Unable to sign out right now.')
    } finally {
      setSigningOut(false)
    }
  }

  function handlePostCreated(createdPost) {
    setPosts((prev) => [createdPost, ...prev])
    setCommentCounts((prev) => ({ ...prev, [createdPost.id]: 0 }))
    if (activeCategory !== 'all' && createdPost.category !== activeCategory) {
      setActiveCategory(createdPost.category)
    }
    setComposerOpen(false)
  }

  const handleCommentCountResolved = useCallback((postId, count) => {
    setCommentCounts((prev) =>
      prev[postId] === count ? prev : { ...prev, [postId]: count }
    )
  }, [])

  const handleCommentAdded = useCallback((postId) => {
    setCommentCounts((prev) => ({
      ...prev,
      [postId]: (prev[postId] ?? 0) + 1,
    }))
  }, [])

  async function handleVote(postId, clickedValue) {
    if (!userId || votingPostIds[postId]) return

    const previousVote = userVotes[postId] || 0
    const nextVote = previousVote === clickedValue ? 0 : clickedValue
    const delta = nextVote - previousVote

    setVotingPostIds((prev) => ({ ...prev, [postId]: true }))
    setVoteErrors((prev) => ({ ...prev, [postId]: '' }))
    setUserVotes((prev) => {
      const next = { ...prev }
      if (nextVote === 0) {
        delete next[postId]
      } else {
        next[postId] = nextVote
      }
      return next
    })
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? { ...post, upvotes: (post.upvotes ?? 0) + delta }
          : post
      )
    )

    try {
      let error = null
      if (nextVote === 0) {
        ;({ error } = await supabase
          .from('votes')
          .delete()
          .eq('user_id', userId)
          .eq('target_id', postId))
      } else {
        ;({ error } = await supabase.from('votes').upsert(
          {
            user_id: userId,
            target_id: postId,
            value: nextVote,
          },
          { onConflict: 'user_id,target_id' }
        ))
      }

      if (error) {
        throw error
      }
    } catch (error) {
      setUserVotes((prev) => {
        const next = { ...prev }
        if (previousVote === 0) {
          delete next[postId]
        } else {
          next[postId] = previousVote
        }
        return next
      })
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? { ...post, upvotes: (post.upvotes ?? 0) - delta }
            : post
        )
      )
      setVoteErrors((prev) => ({
        ...prev,
        [postId]: error?.message || 'Unable to update vote. Please try again.',
      }))
    } finally {
      setVotingPostIds((prev) => {
        const next = { ...prev }
        delete next[postId]
        return next
      })
    }
  }

  const campusName = profile?.campus?.name || 'Campus Feed'

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs shadow-indigo-600/20">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">
                  CommonRoom
                </span>
                <span className="hidden items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 sm:inline-flex">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  {campusName}
                </span>
              </div>
              <p className="truncate text-xs text-slate-500">
                {profile?.handle
                  ? `@${profile.handle}`
                  : session?.user?.email || campusName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              disabled={loading || !profile?.campus_id}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:px-3.5 sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Post</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:px-3 sm:text-sm"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {campusName}
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Favors, hackathon squads, shared notes, and campus discussions.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleReload({ silent: true })}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>

        <nav
          aria-label="Feed categories"
          className="mb-5 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
          <div
            role="tablist"
            aria-label="Post categories"
            className="inline-flex min-w-full gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-2xs sm:min-w-0"
          >
            {FEED_TABS.map((tab) => {
              const isSelected = activeCategory === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </nav>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => handleReload()}
              className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <PostSkeleton count={3} />
        ) : filteredPosts.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-2xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Inbox className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900 sm:text-lg">
              {activeCategory === 'all'
                ? 'No posts on your campus feed yet'
                : `No ${activeTabLabel} posts yet`}
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-600">
              {activeCategory === 'all'
                ? 'Be the first to ask for a favor, recruit a hackathon squad, share notes, or start a discussion.'
                : `Nothing has been posted in ${activeTabLabel} yet. Start the conversation for your campus.`}
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                disabled={!profile?.campus_id}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Post
              </button>
            </div>
          </section>
        ) : (
          <div className="space-y-3">
            {filteredPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={userId}
                userVote={userVotes[post.id] || 0}
                voting={Boolean(votingPostIds[post.id])}
                voteError={voteErrors[post.id] || ''}
                commentCount={commentCounts[post.id]}
                onVote={handleVote}
                onCommentCountResolved={handleCommentCountResolved}
                onCommentAdded={handleCommentAdded}
              />
            ))}
          </div>
        )}
      </main>

      {composerOpen && (
        <NewPostModal
          campusId={profile?.campus_id}
          authorId={userId || profile?.id}
          initialCategory={activeCategory}
          onClose={() => setComposerOpen(false)}
          onCreated={handlePostCreated}
        />
      )}
    </div>
  )
}
