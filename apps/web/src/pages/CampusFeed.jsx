import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  GraduationCap,
  Inbox,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { FEED_TABS } from '../components/feed/feedConstants'
import NewPostModal from '../components/feed/NewPostModal'
import PostCard from '../components/feed/PostCard'
import PostSkeleton from '../components/feed/PostSkeleton'
import KarmaBadges from '../components/profile/KarmaBadges'
import ProfileModal, {
  PROFILE_SELECT_FIELDS,
} from '../components/profile/ProfileModal'

const EMBEDDED_PROFILE_FIELDS =
  'id, full_name, handle, branch, grad_year, helper_karma, builder_karma, skills, github_url, contact_handle'

export default function CampusFeed({ session }) {
  const [profile, setProfile] = useState(null)
  const [posts, setPosts] = useState([])
  const [userVotes, setUserVotes] = useState({})
  const [votingPostIds, setVotingPostIds] = useState({})
  const [voteErrors, setVoteErrors] = useState({})
  const [commentCounts, setCommentCounts] = useState({})
  const [handshakesByPost, setHandshakesByPost] = useState({})
  const [busyHandshakeKeyByPost, setBusyHandshakeKeyByPost] = useState({})
  const [handshakeErrors, setHandshakeErrors] = useState({})
  const [activeCategory, setActiveCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [profileModalTarget, setProfileModalTarget] = useState(null)
  const [realtimeCommentsByPost, setRealtimeCommentsByPost] = useState({})
  const [realtimeNewPostIds, setRealtimeNewPostIds] = useState({})
  const [realtimeConnected, setRealtimeConnected] = useState(false)

  const postsRef = useRef([])
  const knownCommentIdsRef = useRef(new Set())

  const userId = session?.user?.id

  useEffect(() => {
    postsRef.current = posts
  }, [posts])

  const fetchFeedData = useCallback(async (targetUserId) => {
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select(PROFILE_SELECT_FIELDS)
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
          ${EMBEDDED_PROFILE_FIELDS}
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

    const groupedHandshakes = {}
    const handshakePostIds = normalizedPosts
      .filter((post) => post.category === 'favor' || post.category === 'squad')
      .map((post) => post.id)

    if (handshakePostIds.length > 0) {
      const { data: handshakesData, error: handshakesError } = await supabase
        .from('handshakes')
        .select(
          `
          id,
          post_id,
          applicant_id,
          note,
          state,
          created_at,
          applicant:profiles (
            ${EMBEDDED_PROFILE_FIELDS}
          )
        `
        )
        .in('post_id', handshakePostIds)
        .order('created_at', { ascending: true })

      if (!handshakesError && Array.isArray(handshakesData)) {
        for (const row of handshakesData) {
          if (!groupedHandshakes[row.post_id]) {
            groupedHandshakes[row.post_id] = []
          }
          groupedHandshakes[row.post_id].push(row)
        }
      }
    }

    return {
      profileData,
      postsData: normalizedPosts,
      votesMap,
      initialCommentCounts,
      groupedHandshakes,
    }
  }, [])

  useEffect(() => {
    if (!userId) return
    let active = true

    fetchFeedData(userId)
      .then(
        ({
          profileData,
          postsData,
          votesMap,
          initialCommentCounts,
          groupedHandshakes,
        }) => {
          if (!active) return
          setProfile(profileData)
          setPosts(postsData)
          setUserVotes(votesMap)
          setCommentCounts(initialCommentCounts)
          setHandshakesByPost(groupedHandshakes)
          setErrorMessage('')
        }
      )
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
      const {
        profileData,
        postsData,
        votesMap,
        initialCommentCounts,
        groupedHandshakes,
      } = await fetchFeedData(userId)
      setProfile(profileData)
      setPosts(postsData)
      setUserVotes(votesMap)
      setCommentCounts(initialCommentCounts)
      setHandshakesByPost(groupedHandshakes)
      setRealtimeCommentsByPost({})
      knownCommentIdsRef.current = new Set()
    } catch (error) {
      setErrorMessage(
        error?.message || 'Could not load your campus feed. Please try again.'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const campusId = profile?.campus_id

  useEffect(() => {
    if (!campusId) return
    let active = true

    const channel = supabase
      .channel(`campus-feed-${campusId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'posts',
          filter: `campus_id=eq.${campusId}`,
        },
        async (payload) => {
          if (!active) return

          if (payload.eventType === 'INSERT' && payload.new?.id) {
            const newPostId = payload.new.id
            if (postsRef.current.some((item) => item.id === newPostId)) {
              return
            }

            const { data: hydratedPost } = await supabase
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
                  ${EMBEDDED_PROFILE_FIELDS}
                ),
                comments (count)
              `
              )
              .eq('id', newPostId)
              .single()

            if (!active || !hydratedPost) return

            setPosts((prev) =>
              prev.some((item) => item.id === hydratedPost.id)
                ? prev
                : [hydratedPost, ...prev]
            )
            const embeddedCount = hydratedPost.comments?.[0]?.count
            setCommentCounts((prev) =>
              typeof prev[hydratedPost.id] === 'number'
                ? prev
                : {
                    ...prev,
                    [hydratedPost.id]:
                      typeof embeddedCount === 'number' ? embeddedCount : 0,
                  }
            )
            setRealtimeNewPostIds((prev) => ({
              ...prev,
              [hydratedPost.id]: true,
            }))
            window.setTimeout(() => {
              if (!active) return
              setRealtimeNewPostIds((prev) => {
                if (!prev[hydratedPost.id]) return prev
                const next = { ...prev }
                delete next[hydratedPost.id]
                return next
              })
            }, 3000)
          } else if (payload.eventType === 'UPDATE' && payload.new?.id) {
            const updatedRow = payload.new
            setPosts((prev) =>
              prev.map((item) =>
                item.id === updatedRow.id
                  ? {
                      ...item,
                      category: updatedRow.category ?? item.category,
                      title: updatedRow.title ?? item.title,
                      body: updatedRow.body ?? item.body,
                      upvotes: updatedRow.upvotes ?? item.upvotes,
                      status: updatedRow.status ?? item.status,
                      details: updatedRow.details ?? item.details,
                    }
                  : item
              )
            )
          } else if (payload.eventType === 'DELETE' && payload.old?.id) {
            const deletedId = payload.old.id
            setPosts((prev) => prev.filter((item) => item.id !== deletedId))
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'comments',
        },
        async (payload) => {
          if (!active) return

          if (payload.eventType === 'INSERT' && payload.new?.id) {
            const incoming = payload.new
            const targetPostId = incoming.post_id
            if (
              !targetPostId ||
              !postsRef.current.some((item) => item.id === targetPostId)
            ) {
              return
            }
            if (knownCommentIdsRef.current.has(incoming.id)) {
              return
            }

            knownCommentIdsRef.current.add(incoming.id)
            setCommentCounts((prev) => ({
              ...prev,
              [targetPostId]: (prev[targetPostId] ?? 0) + 1,
            }))

            const { data: hydratedComment } = await supabase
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
              .eq('id', incoming.id)
              .single()

            if (!active) return

            const commentRecord = hydratedComment
              ? { ...hydratedComment, __isRealtime: true }
              : { ...incoming, __isRealtime: true }

            setRealtimeCommentsByPost((prev) => {
              const existing = prev[targetPostId] || []
              if (existing.some((item) => item.id === commentRecord.id)) {
                return prev
              }
              return {
                ...prev,
                [targetPostId]: [...existing, commentRecord],
              }
            })
          } else if (payload.eventType === 'DELETE' && payload.old?.id) {
            const deletedComment = payload.old
            const targetPostId = deletedComment.post_id
            const wasKnown = knownCommentIdsRef.current.delete(deletedComment.id)

            if (targetPostId) {
              if (wasKnown) {
                setCommentCounts((prev) => ({
                  ...prev,
                  [targetPostId]: Math.max(0, (prev[targetPostId] ?? 1) - 1),
                }))
              }
              setRealtimeCommentsByPost((prev) => ({
                ...prev,
                [targetPostId]: [
                  ...(prev[targetPostId] || []).filter(
                    (item) => item.id !== deletedComment.id
                  ),
                  { id: deletedComment.id, __deleted: true },
                ],
              }))
            }
          }
        }
      )
      .subscribe((status) => {
        if (active) {
          setRealtimeConnected(status === 'SUBSCRIBED')
        }
      })

    return () => {
      active = false
      setRealtimeConnected(false)
      supabase.removeChannel(channel)
    }
  }, [campusId])

  const acceptedPeerIds = useMemo(() => {
    const accepted = new Set()
    if (!userId) return accepted

    const postsById = new Map()
    for (const post of posts) {
      postsById.set(post.id, post)
    }

    for (const [postId, list] of Object.entries(handshakesByPost)) {
      const post = postsById.get(postId)
      if (!post) continue

      for (const handshake of list) {
        if (handshake.state === 'accepted' || handshake.state === 'completed') {
          if (post.author_id === userId && handshake.applicant_id) {
            accepted.add(handshake.applicant_id)
          } else if (handshake.applicant_id === userId && post.author_id) {
            accepted.add(post.author_id)
          }
        }
      }
    }

    return accepted
  }, [posts, handshakesByPost, userId])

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
    setPosts((prev) =>
      prev.some((item) => item.id === createdPost.id)
        ? prev
        : [createdPost, ...prev]
    )
    setCommentCounts((prev) =>
      typeof prev[createdPost.id] === 'number'
        ? prev
        : { ...prev, [createdPost.id]: 0 }
    )
    if (activeCategory !== 'all' && createdPost.category !== activeCategory) {
      setActiveCategory(createdPost.category)
    }
    setComposerOpen(false)
  }

  const handleCommentCountResolved = useCallback((postId, count, commentIds) => {
    if (Array.isArray(commentIds)) {
      for (const id of commentIds) {
        if (id) knownCommentIdsRef.current.add(id)
      }
    }
    setCommentCounts((prev) =>
      prev[postId] === count ? prev : { ...prev, [postId]: count }
    )
  }, [])

  const handleCommentAdded = useCallback((postId, commentId) => {
    if (commentId) {
      knownCommentIdsRef.current.add(commentId)
    }
    setCommentCounts((prev) => ({
      ...prev,
      [postId]: (prev[postId] ?? 0) + 1,
    }))
  }, [])

  const handleViewProfile = useCallback((targetUserId, initialProfile = null) => {
    if (!targetUserId) return
    setProfileModalTarget({
      userId: targetUserId,
      initialProfile,
    })
  }, [])

  const handleProfileUpdated = useCallback((updatedProfile) => {
    if (!updatedProfile?.id) return
    setProfile((prev) =>
      prev?.id === updatedProfile.id ? { ...prev, ...updatedProfile } : prev
    )
    setPosts((prev) =>
      prev.map((item) =>
        item.author_id === updatedProfile.id && item.author
          ? {
              ...item,
              author: {
                ...item.author,
                full_name: updatedProfile.full_name,
                handle: updatedProfile.handle,
                branch: updatedProfile.branch,
                grad_year: updatedProfile.grad_year,
                skills: updatedProfile.skills,
                github_url: updatedProfile.github_url,
                contact_handle: updatedProfile.contact_handle,
              },
            }
          : item
      )
    )
    setHandshakesByPost((prev) => {
      const nextMap = {}
      for (const [key, list] of Object.entries(prev)) {
        nextMap[key] = list.map((item) =>
          item.applicant_id === updatedProfile.id && item.applicant
            ? {
                ...item,
                applicant: {
                  ...item.applicant,
                  full_name: updatedProfile.full_name,
                  handle: updatedProfile.handle,
                  branch: updatedProfile.branch,
                  grad_year: updatedProfile.grad_year,
                  skills: updatedProfile.skills,
                  github_url: updatedProfile.github_url,
                  contact_handle: updatedProfile.contact_handle,
                },
              }
            : item
        )
      }
      return nextMap
    })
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

  async function handleSendHandshake(postId, rawNote = '') {
    if (!userId || busyHandshakeKeyByPost[postId]) return false

    const trimmedNote = rawNote.trim()
    setBusyHandshakeKeyByPost((prev) => ({
      ...prev,
      [postId]: `send:${postId}`,
    }))
    setHandshakeErrors((prev) => ({ ...prev, [postId]: '' }))

    try {
      const { data, error } = await supabase
        .from('handshakes')
        .insert({
          post_id: postId,
          applicant_id: userId,
          note: trimmedNote || null,
          state: 'pending',
        })
        .select(
          `
          id,
          post_id,
          applicant_id,
          note,
          state,
          created_at,
          applicant:profiles (
            ${EMBEDDED_PROFILE_FIELDS}
          )
        `
        )
        .single()

      if (error) {
        setHandshakeErrors((prev) => ({ ...prev, [postId]: error.message }))
        return false
      }

      setHandshakesByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), data],
      }))
      return true
    } catch {
      setHandshakeErrors((prev) => ({
        ...prev,
        [postId]: 'Unable to send handshake right now. Please try again.',
      }))
      return false
    } finally {
      setBusyHandshakeKeyByPost((prev) => {
        const next = { ...prev }
        delete next[postId]
        return next
      })
    }
  }

  async function handleUpdateHandshakeState(post, handshake, nextState) {
    if (!userId || busyHandshakeKeyByPost[post.id]) return

    setBusyHandshakeKeyByPost((prev) => ({
      ...prev,
      [post.id]: `update:${handshake.id}`,
    }))
    setHandshakeErrors((prev) => ({ ...prev, [post.id]: '' }))

    try {
      const { error: handshakeError } = await supabase
        .from('handshakes')
        .update({ state: nextState })
        .eq('id', handshake.id)

      if (handshakeError) {
        setHandshakeErrors((prev) => ({
          ...prev,
          [post.id]: handshakeError.message,
        }))
        return
      }

      setHandshakesByPost((prev) => ({
        ...prev,
        [post.id]: (prev[post.id] || []).map((item) =>
          item.id === handshake.id ? { ...item, state: nextState } : item
        ),
      }))

      if (nextState === 'accepted' && post.status !== 'matched') {
        const { error: postStatusError } = await supabase
          .from('posts')
          .update({ status: 'matched' })
          .eq('id', post.id)

        if (postStatusError) {
          setHandshakeErrors((prev) => ({
            ...prev,
            [post.id]: `Handshake accepted, but post status update failed: ${postStatusError.message}`,
          }))
        } else {
          setPosts((prev) =>
            prev.map((item) =>
              item.id === post.id ? { ...item, status: 'matched' } : item
            )
          )
        }
      }

      if (nextState === 'completed') {
        const { error: resolveError } = await supabase
          .from('posts')
          .update({ status: 'resolved' })
          .eq('id', post.id)

        if (resolveError) {
          setHandshakeErrors((prev) => ({
            ...prev,
            [post.id]: `Handshake marked completed, but post status update failed: ${resolveError.message}`,
          }))
        } else {
          setPosts((prev) =>
            prev.map((item) =>
              item.id === post.id ? { ...item, status: 'resolved' } : item
            )
          )
        }

        const karmaField =
          post.category === 'favor' ? 'helper_karma' : 'builder_karma'
        const { data: applicantProfile, error: applicantReadError } =
          await supabase
            .from('profiles')
            .select(`id, ${karmaField}`)
            .eq('id', handshake.applicant_id)
            .single()

        const baseKarma =
          !applicantReadError && typeof applicantProfile?.[karmaField] === 'number'
            ? applicantProfile[karmaField]
            : handshake.applicant?.[karmaField] ?? 0
        const nextKarma = baseKarma + 1

        const { error: karmaError } = await supabase
          .from('profiles')
          .update({ [karmaField]: nextKarma })
          .eq('id', handshake.applicant_id)

        if (karmaError) {
          setHandshakeErrors((prev) => ({
            ...prev,
            [post.id]: `Handshake completed, but karma update failed: ${karmaError.message}`,
          }))
        } else {
          setHandshakesByPost((prev) => {
            const nextMap = {}
            for (const [key, list] of Object.entries(prev)) {
              nextMap[key] = list.map((item) =>
                item.applicant_id === handshake.applicant_id && item.applicant
                  ? {
                      ...item,
                      applicant: {
                        ...item.applicant,
                        [karmaField]: nextKarma,
                      },
                    }
                  : item
              )
            }
            return nextMap
          })

          setPosts((prev) =>
            prev.map((item) =>
              item.author_id === handshake.applicant_id && item.author
                ? {
                    ...item,
                    author: {
                      ...item.author,
                      [karmaField]: nextKarma,
                    },
                  }
                : item
            )
          )

          if (handshake.applicant_id === userId) {
            setProfile((prev) =>
              prev ? { ...prev, [karmaField]: nextKarma } : prev
            )
          }
        }
      }
    } catch {
      setHandshakeErrors((prev) => ({
        ...prev,
        [post.id]: 'Unable to update handshake right now. Please try again.',
      }))
    } finally {
      setBusyHandshakeKeyByPost((prev) => {
        const next = { ...prev }
        delete next[post.id]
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
              <button
                type="button"
                onClick={() => handleViewProfile(userId, profile)}
                className="block truncate text-left text-xs text-slate-500 transition hover:text-indigo-600"
              >
                {profile?.handle
                  ? `@${profile.handle}`
                  : session?.user?.email || campusName}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleViewProfile(userId, profile)}
              disabled={loading || !profile}
              aria-label="Open your profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:px-3 sm:text-sm"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Profile</span>
            </button>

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
            {profile && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500">
                  Your Karma:
                </span>
                <KarmaBadges
                  helperKarma={profile.helper_karma ?? 0}
                  builderKarma={profile.builder_karma ?? 0}
                  compact
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {realtimeConnected && (
              <span
                title="Subscribed to live campus posts and comments"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            )}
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
                realtimeComments={realtimeCommentsByPost[post.id] || []}
                isRealtimeNew={Boolean(realtimeNewPostIds[post.id])}
                handshakes={handshakesByPost[post.id] || []}
                busyHandshakeKey={busyHandshakeKeyByPost[post.id] || ''}
                handshakeError={handshakeErrors[post.id] || ''}
                onVote={handleVote}
                onCommentCountResolved={handleCommentCountResolved}
                onCommentAdded={handleCommentAdded}
                onSendHandshake={handleSendHandshake}
                onUpdateHandshakeState={handleUpdateHandshakeState}
                onViewProfile={handleViewProfile}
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

      {profileModalTarget && (
        <ProfileModal
          key={profileModalTarget.userId}
          profileId={profileModalTarget.userId}
          currentUserId={userId}
          initialProfile={profileModalTarget.initialProfile}
          isAcceptedPeer={acceptedPeerIds.has(profileModalTarget.userId)}
          onClose={() => setProfileModalTarget(null)}
          onProfileUpdated={handleProfileUpdated}
        />
      )}
    </div>
  )
}
