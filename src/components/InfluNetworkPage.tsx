import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Clapperboard,
  Clock,
  Coins,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileText,
  Film,
  Flag,
  Flame,
  Heart,
  Home,
  ImagePlus,
  LayoutGrid,
  Lock,
  Mail,
  MessageCircle,
  Music,
  Paperclip,
  RefreshCw,
  Repeat2,
  Search,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Sparkles,
  ThumbsUp,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { api, getSessionToken } from '../lib/api';
import { formatDurationHms, formatFileSize, inferMediaKind, readVideoDurationSeconds } from '../lib/mediaUtils';
import {
  CONTENT_CATEGORIES,
  ContentMonetizationTxType,
  CreditPricingConfig,
  InfluAttachment,
  InfluContentType,
  InfluDmMessage,
  InfluDmRecipient,
  InfluDmThread,
  InfluNetworkComment,
  InfluNetworkPost,
  InfluSafetyCategory,
  PostContentCategory,
  UserProfile,
} from '../types';
import { isChristmasPlanActive } from '../utils/planAccess';
import { AdBannerSlot } from './AdBannerSlot';
import { ContentMonetizeModal } from './ContentMonetizeModal';
import { InfluLogo } from './InfluLogo';
import { InfluReelPlayer } from './InfluReelPlayer';
import { MediaThumb } from './MediaThumb';

interface InfluNetworkPageProps {
  user: UserProfile;
  isVisitor?: boolean;
  creditsBalance?: number;
  creditPricing?: CreditPricingConfig | null;
  onCreditsBalanceChange?: (newBalance: number) => void;
  onOpenCreditTopup?: () => void;
  posts: InfluNetworkPost[];
  featuredAdminPost: InfluNetworkPost | null;
  subscriberCount: number;
  uniqueVisitorsCount: number;
  isSubscribed: boolean;
  focusedPostId: string | null;
  openDmSignal?: { nonce: number; postId?: string } | null;
  initialMonetizeSignal?: {
    nonce: number;
    postId: string;
    action?: ContentMonetizationTxType;
  } | null;
  onClearMonetizeSignal?: () => void;
  onClearFocusedPost: () => void;
  onUnreadDmCountChange?: (count: number) => void;
  onOpenShareApp?: () => void;
  onRequestAd?: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onRefreshFeed: () => Promise<void>;
}

type FeedSpaceFilter = 'all' | 'videos' | 'photos_text';

const SAFETY_REASON_OPTIONS: Array<{ id: InfluSafetyCategory; label: string }> = [
  { id: 'blackmail', label: 'Menas Chantaj / Ekstòsyon' },
  { id: 'violence', label: 'Mesaj Vyolan / Menas Lavi' },
  { id: 'harassment', label: 'Asèlman / Entimidasyon' },
  { id: 'bad_content', label: 'Move Konteni / Eskam' },
];

function getPostVideoAttachments(post: InfluNetworkPost): InfluAttachment[] {
  const fromAtts = (post.attachments || []).filter((att) => att.kind === 'video');
  if (fromAtts.length > 0) return fromAtts;
  return (post.mediaUrls || [])
    .filter((url) => inferMediaKind(url) === 'video')
    .map((url, idx) => ({
      url,
      name: post.title || `Videyo ${idx + 1}`,
      kind: 'video' as const,
      mimeType: 'video/mp4',
      sizeBytes: 0,
    }));
}

function getPostPhotoAttachments(post: InfluNetworkPost): InfluAttachment[] {
  const fromAtts = (post.attachments || []).filter((att) => att.kind === 'photo');
  if (fromAtts.length > 0) return fromAtts;
  return (post.mediaUrls || [])
    .filter((url) => inferMediaKind(url) === 'photo')
    .map((url, idx) => ({
      url,
      name: post.title || `Foto ${idx + 1}`,
      kind: 'photo' as const,
      mimeType: 'image/jpeg',
      sizeBytes: 0,
    }));
}

function isVideoPost(post: InfluNetworkPost): boolean {
  if (getPostVideoAttachments(post).length > 0) return true;
  return post.contentType === 'video' || post.contentType === 'live';
}

const AVATAR_PALETTE = [
  'bg-[#0084FF] text-white',
  'bg-indigo-600 text-white',
  'bg-emerald-600 text-white',
  'bg-rose-600 text-white',
  'bg-amber-600 text-white',
  'bg-cyan-600 text-white',
  'bg-violet-600 text-white',
];

function getAliasAvatarTone(alias: string): string {
  let hash = 0;
  for (let i = 0; i < alias.length; i += 1) {
    hash = (hash * 31 + alias.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function getAliasShortCode(alias: string): string {
  const clean = alias.replace(/^ID-/i, '').trim();
  return clean.slice(0, 2).toUpperCase() || 'ID';
}

export const InfluNetworkPage: React.FC<InfluNetworkPageProps> = ({
  user,
  isVisitor = false,
  creditsBalance,
  creditPricing,
  onCreditsBalanceChange,
  onOpenCreditTopup,
  posts,
  featuredAdminPost,
  subscriberCount,
  uniqueVisitorsCount,
  isSubscribed,
  focusedPostId,
  openDmSignal,
  initialMonetizeSignal,
  onClearMonetizeSignal,
  onClearFocusedPost,
  onUnreadDmCountChange,
  onOpenShareApp,
  onRequestAd,
  onUserUpdated,
  onRefreshFeed,
}) => {
  const [sectionView, setSectionView] = useState<'feed' | 'dm'>('feed');
  const [feedSpace, setFeedSpace] = useState<FeedSpaceFilter>('all');
  const [globalReelsMuted, setGlobalReelsMuted] = useState(true);
  const [composerExpanded, setComposerExpanded] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [contentType, setContentType] = useState<InfluContentType>('text');
  const [category, setCategory] = useState<PostContentCategory>('general');
  const [priceHtg, setPriceHtg] = useState<number>(0);
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<InfluAttachment[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [monetizeTarget, setMonetizeTarget] = useState<{
    post: InfluNetworkPost;
    action: ContentMonetizationTxType;
  } | null>(null);

  const [admissionNote, setAdmissionNote] = useState('');
  const [requestingAdmission, setRequestingAdmission] = useState(false);

  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareTrayPostId, setShareTrayPostId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Inline comment drawers per post
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, InfluNetworkComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loadingCommentsId, setLoadingCommentsId] = useState<string | null>(null);

  // Abuse report state (for posts, comments, or DM threads)
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'post' | 'comment' | 'dm_thread' | 'dm_message';
    targetId: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<InfluSafetyCategory>('harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Real-time Direct Messaging (DM) state
  const [dmThreads, setDmThreads] = useState<InfluDmThread[]>([]);
  const [dmRecipients, setDmRecipients] = useState<InfluDmRecipient[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [dmMessages, setDmMessages] = useState<InfluDmMessage[]>([]);
  const [dmDraft, setDmDraft] = useState('');
  const [dmSearch, setDmSearch] = useState('');
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingDm, setSendingDm] = useState(false);
  const [startingDmPostId, setStartingDmPostId] = useState<string | null>(null);
  const [startingRecipientId, setStartingRecipientId] = useState<string | null>(null);
  const [dmError, setDmError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const postRefs = useRef<Record<string, HTMLElement | null>>({});
  const activeThreadIdRef = useRef<string | null>(null);
  const dmMessagesEndRef = useRef<HTMLDivElement | null>(null);

  activeThreadIdRef.current = activeThreadId;

  const isSuperAdmin = user.role === 'super_admin';
  const isAdmin = user.role === 'super_admin' || user.role === 'admin';
  const christmasActive = isChristmasPlanActive(user);
  const hasInfluAccess = isAdmin || Boolean(user.canPublishToInflu) || christmasActive;
  const [autoPromoteInflu, setAutoPromoteInflu] = useState(false);
  const roleCosts =
    user.role === 'admin' ? creditPricing?.otherAdminCosts : creditPricing?.creatorCosts;
  const influPublishCost = (roleCosts?.publishInflu ?? 3) + (autoPromoteInflu ? roleCosts?.autoPromote ?? 4 : 0);
  const insufficientCreditsForInflu = !isSuperAdmin && (creditsBalance ?? 0) < influPublishCost;

  const videoPosts = useMemo(() => posts.filter(isVideoPost), [posts]);
  const photoTextPosts = useMemo(() => posts.filter((p) => !isVideoPost(p)), [posts]);
  const visiblePosts = useMemo(() => {
    if (feedSpace === 'videos') return videoPosts;
    if (feedSpace === 'photos_text') return photoTextPosts;
    return posts;
  }, [feedSpace, posts, videoPosts, photoTextPosts]);

  const totalUnreadDm = useMemo(
    () => dmThreads.reduce((sum, t) => sum + Number(t.unreadCount || 0), 0),
    [dmThreads]
  );

  const dmCandidatePosts = useMemo(
    () => posts.filter((p) => !p.isMine).slice(0, 8),
    [posts]
  );

  const activeThread = useMemo(
    () => dmThreads.find((t) => t.id === activeThreadId) || null,
    [dmThreads, activeThreadId]
  );

  const loadDmThreads = useCallback(async () => {
    if (isVisitor) return;
    setLoadingThreads(true);
    try {
      const [threadsRes, recipientsRes] = await Promise.all([
        api.getInfluDmThreads(),
        api.getInfluDmRecipients().catch(() => ({ recipients: [] as InfluDmRecipient[] })),
      ]);
      setDmThreads(threadsRes.threads || []);
      setDmRecipients(recipientsRes.recipients || []);
    } catch {
      // ignore silent sync error
    } finally {
      setLoadingThreads(false);
    }
  }, [isVisitor]);

  const loadDmMessages = useCallback(
    async (threadId: string) => {
      if (isVisitor) return;
      setLoadingMessages(true);
      setDmError(null);
      try {
        const res = await api.getInfluDmMessages(threadId);
        setDmMessages(res.messages || []);
        setDmThreads((prev) =>
          prev.map((t) => (t.id === threadId ? { ...res.thread, unreadCount: 0 } : t))
        );
      } catch (err: any) {
        setDmError(err?.message || 'Pa kapab chaje mesaj prive yo.');
      } finally {
        setLoadingMessages(false);
      }
    },
    [isVisitor]
  );

  useEffect(() => {
    if (isVisitor) {
      setSectionView('feed');
      return;
    }
    loadDmThreads();
  }, [isVisitor, loadDmThreads]);

  useEffect(() => {
    onUnreadDmCountChange?.(isVisitor ? 0 : totalUnreadDm);
  }, [isVisitor, totalUnreadDm, onUnreadDmCountChange]);

  useEffect(() => {
    if (!openDmSignal || isVisitor) return;
    setSectionView('dm');
    loadDmThreads();
    if (openDmSignal.postId) {
      const targetPostId = openDmSignal.postId;
      (async () => {
        try {
          const { thread } = await api.startInfluDmThread(targetPostId);
          setDmThreads((prev) => [thread, ...prev.filter((t) => t.id !== thread.id)]);
          setActiveThreadId(thread.id);
        } catch {
          // If it's the user's own post or unavailable, keep DM inbox open
        }
      })();
    }
  }, [openDmSignal, isVisitor, loadDmThreads]);

  useEffect(() => {
    if (!isVisitor && activeThreadId && sectionView === 'dm') {
      loadDmMessages(activeThreadId);
    }
  }, [isVisitor, activeThreadId, sectionView, loadDmMessages]);

  useEffect(() => {
    if (!isVisitor && sectionView === 'dm') {
      dmMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isVisitor, dmMessages, sectionView]);

  // Real-time WebSocket connection for Direct Messages with automatic reconnect + state sync
  useEffect(() => {
    if (isVisitor) return;
    let closedByCleanup = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = getSessionToken();
      const qs = token ? `?token=${encodeURIComponent(token)}` : '';
      ws = new WebSocket(`${protocol}//${window.location.host}/ws/influ-dm${qs}`);

      ws.onopen = () => {
        loadDmThreads();
        if (activeThreadIdRef.current) {
          loadDmMessages(activeThreadIdRef.current);
        }
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data || '{}');
          if (payload.type === 'dm:message' && payload.thread && payload.message) {
            const incomingThread: InfluDmThread = payload.thread;
            const incomingMsg: InfluDmMessage = payload.message;
            const viewingThis = activeThreadIdRef.current === incomingThread.id;

            setDmThreads((prev) => {
              const filtered = prev.filter((t) => t.id !== incomingThread.id);
              return [
                viewingThis ? { ...incomingThread, unreadCount: 0 } : incomingThread,
                ...filtered,
              ];
            });

            if (viewingThis) {
              setDmMessages((prev) => {
                if (prev.some((m) => m.id === incomingMsg.id)) return prev;
                return [...prev, incomingMsg];
              });
            }
          } else if (payload.type === 'dm:thread_updated') {
            loadDmThreads();
            if (activeThreadIdRef.current && payload.threadId === activeThreadIdRef.current) {
              loadDmMessages(activeThreadIdRef.current);
            }
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [isVisitor, loadDmThreads, loadDmMessages]);

  useEffect(() => {
    if (!focusedPostId) return;
    setSectionView('feed');
    const el = postRefs.current[focusedPostId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const t = setTimeout(() => onClearFocusedPost(), 3500);
    return () => clearTimeout(t);
  }, [focusedPostId, posts, onClearFocusedPost]);

  useEffect(() => {
    if (!initialMonetizeSignal || posts.length === 0) return;
    const match = posts.find((p) => p.id === initialMonetizeSignal.postId);
    if (match) {
      setSectionView('feed');
      setMonetizeTarget({
        post: match,
        action: initialMonetizeSignal.action || (match.isLocked ? 'unlock' : 'tip'),
      });
      onClearMonetizeSignal?.();
    }
  }, [initialMonetizeSignal, posts, onClearMonetizeSignal]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingMedia(true);
    setError(null);
    setComposerExpanded(true);
    try {
      const nextAttachments: InfluAttachment[] = [];
      const nextMediaUrls: string[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const durationSeconds = await readVideoDurationSeconds(file);
        const uploaded = await api.uploadMediaFile(file, durationSeconds);
        nextAttachments.push(uploaded.attachment);
        if (uploaded.attachment.kind === 'photo' || uploaded.attachment.kind === 'video') {
          nextMediaUrls.push(uploaded.url);
        }
      }
      setAttachments((prev) => [...prev, ...nextAttachments].slice(0, 12));
      if (nextMediaUrls.length > 0) {
        setMediaUrls((prev) => [...prev, ...nextMediaUrls].slice(0, 12));
      }
      const firstKind = nextAttachments[0]?.kind;
      if (firstKind && contentType === 'text') {
        if (nextAttachments.length > 1 && new Set(nextAttachments.map((a) => a.kind)).size > 1) {
          setContentType(isAdmin ? 'mixed' : 'photo');
        } else if (firstKind === 'photo' || firstKind === 'video') {
          setContentType(firstKind);
        } else if (
          isAdmin &&
          (firstKind === 'document' || firstKind === 'archive' || firstKind === 'audio')
        ) {
          setContentType(firstKind);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Erè pandan chajman fichye a.');
    } finally {
      setUploadingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasInfluAccess) return;
    if (insufficientCreditsForInflu) {
      setError(
        `Ou pa gen kredi ase (${creditsBalance ?? 0} Kredi) pou pibliye (${influPublishCost} Kredi nesesè). Ou ka gade fil aktyalite a sèlman oswa rechaje bous kredi w la.`
      );
      return;
    }
    setPublishing(true);
    setError(null);
    setNotice(null);
    try {
      const { post, creditsBalance: nextCredits } = await api.publishToInfluNetwork({
        title: title.trim(),
        content: content.trim(),
        mediaUrls,
        attachments,
        contentType,
        category,
        priceHtg: priceHtg >= 25 ? Math.round(priceHtg) : 0,
        autoPromote: autoPromoteInflu,
      });
      if (typeof nextCredits === 'number') {
        onCreditsBalanceChange?.(nextCredits);
      }
      setTitle('');
      setContent('');
      setMediaUrls([]);
      setAttachments([]);
      setContentType('text');
      setPriceHtg(0);
      setAutoPromoteInflu(false);
      setComposerExpanded(false);
      setNotice(
        `Pibliye sou Rezo INFLU (${post.authorName})! Lyen Piblik: ${post.publicUrl || `/p/${post.id}`}`
      );
      await onRefreshFeed();
    } catch (err: any) {
      if (typeof err?.balanceCredits === 'number') {
        onCreditsBalanceChange?.(err.balanceCredits);
      }
      setError(err?.message || 'Pa kapab pibliye sou Rezo INFLU.');
    } finally {
      setPublishing(false);
    }
  };

  const handleRequestAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    const reason = admissionNote.trim();
    if (!reason) {
      setError('Tanpri ekri rezon ki fè ou vle pibliye sou Rezo INFLU anvan ou voye demand lan.');
      return;
    }
    setRequestingAdmission(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.requestInfluAdmission(reason);
      onUserUpdated(res.user);
      setAdmissionNote('');
      setNotice(
        'Demand admisyon ou a voye bay Super Admin INFLU! W ap resevwa yon notifikasyon lè li apwouve.'
      );
    } catch (err: any) {
      setError(err?.message || 'Pa kapab voye demand admisyon an.');
    } finally {
      setRequestingAdmission(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    setBusyPostId(postId);
    try {
      await api.likeInfluNetworkPost(postId);
      await onRefreshFeed();
    } catch (err: any) {
      setError(err?.message || 'Erè pandan like.');
    } finally {
      setBusyPostId(null);
    }
  };

  const handleToggleReshare = async (postId: string) => {
    setBusyPostId(postId);
    try {
      await api.reshareInfluNetworkPost(postId);
      await onRefreshFeed();
    } catch (err: any) {
      setError(err?.message || 'Erè pandan repataj.');
    } finally {
      setBusyPostId(null);
    }
  };

  const handleFollow = async (postId?: string) => {
    try {
      await api.followInfluNetwork(postId);
      await onRefreshFeed();
    } catch (err: any) {
      setError(err?.message || 'Erè pandan abònman.');
    }
  };

  const handleShareLink = async (post: InfluNetworkPost) => {
    const url = `${window.location.origin}/p/${encodeURIComponent(post.id)}`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedId(post.id);
      setTimeout(() => setCopiedId(null), 1800);
      await api.shareInfluNetworkPost(post.id).catch(() => {});
      await onRefreshFeed();
    } catch {
      // ignore
    }
  };

  const toggleComments = async (postId: string) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    setLoadingCommentsId(postId);
    try {
      const detail = await api.getInfluNetworkPost(postId, true);
      setCommentsMap((prev) => ({ ...prev, [postId]: detail.comments || [] }));
      await onRefreshFeed();
    } catch {
      // ignore
    } finally {
      setLoadingCommentsId(null);
    }
  };

  const handleSubmitComment = async (postId: string) => {
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    setError(null);
    try {
      const { comment } = await api.commentInfluNetworkPost(postId, {
        commentText: text,
      });
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: [comment, ...(prev[postId] || [])],
      }));
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      await onRefreshFeed();
    } catch (err: any) {
      setError(err?.message || 'Pa kapab voye kòmantè a.');
    }
  };

  const handleStartDmFromPost = async (post: InfluNetworkPost) => {
    if (isVisitor) return;
    if (post.isMine) {
      setSectionView('dm');
      loadDmThreads();
      return;
    }
    setStartingDmPostId(post.id);
    setError(null);
    setDmError(null);
    try {
      const { thread } = await api.startInfluDmThread({ postId: post.id });
      setDmThreads((prev) => [thread, ...prev.filter((t) => t.id !== thread.id)]);
      setActiveThreadId(thread.id);
      setSectionView('dm');
      loadDmThreads();
    } catch (err: any) {
      setError(err?.message || 'Pa kapab louvri mesaj prive ak itilizatè sa a.');
    } finally {
      setStartingDmPostId(null);
    }
  };

  const handleStartDmWithRecipient = async (recipient: InfluDmRecipient) => {
    if (isVisitor) return;
    setStartingRecipientId(recipient.userId);
    setError(null);
    setDmError(null);
    try {
      const { thread } = await api.startInfluDmThread({ recipientUserId: recipient.userId });
      setDmThreads((prev) => [thread, ...prev.filter((t) => t.id !== thread.id)]);
      setActiveThreadId(thread.id);
      setSectionView('dm');
    } catch (err: any) {
      setDmError(err?.message || 'Pa kapab demare mesaj ak ID sa a.');
    } finally {
      setStartingRecipientId(null);
    }
  };

  const sendDmBody = async (text: string) => {
    if (!activeThreadId || !text.trim()) return;
    setSendingDm(true);
    setDmError(null);
    try {
      const res = await api.sendInfluDmMessage(activeThreadId, text.trim());
      if (text === dmDraft) {
        setDmDraft('');
      }
      setDmThreads((prev) => [
        { ...res.thread, unreadCount: 0 },
        ...prev.filter((t) => t.id !== res.thread.id),
      ]);
      setDmMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
    } catch (err: any) {
      setDmError(err?.message || 'Pa kapab voye mesaj prive a.');
    } finally {
      setSendingDm(false);
    }
  };

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dmDraft.trim()) return;
    await sendDmBody(dmDraft);
  };

  const handleToggleBlockThread = async (thread: InfluDmThread) => {
    setDmError(null);
    try {
      const res = thread.isBlockedByMe
        ? await api.unblockInfluDmThread(thread.id)
        : await api.blockInfluDmThread(thread.id);
      setDmThreads((prev) => prev.map((t) => (t.id === thread.id ? res.thread : t)));
      setNotice(
        thread.isBlockedByMe
          ? `${thread.peerAlias} debloke.`
          : `${thread.peerAlias} bloke. Li p ap ka voye mesaj ba ou ankò.`
      );
    } catch (err: any) {
      setDmError(err?.message || 'Pa kapab chanje estati blokaj la.');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setSubmittingReport(true);
    setError(null);
    setDmError(null);
    try {
      await api.reportInfluAbuse({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      setReportTarget(null);
      setReportDetails('');
      setNotice(
        'Mèsi. Siyalman sekirite ou a anrejistre epi ekip la resevwa alèt la imedyatman.'
      );
      await onRefreshFeed();
    } catch (err: any) {
      setError(err?.message || 'Pa kapab voye siyalman an.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const openQuickComposer = (nextType: InfluContentType, openPicker: boolean) => {
    setContentType(nextType);
    setComposerExpanded(true);
    if (openPicker) {
      setTimeout(() => fileInputRef.current?.click(), 40);
    }
  };

  const jumpToReelPost = (postId: string) => {
    setSectionView('feed');
    setFeedSpace('videos');
    setTimeout(() => {
      const el = postRefs.current[postId];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const renderInlineCommentsDrawer = (post: InfluNetworkPost) => {
    const postComments = commentsMap[post.id] || [];
    if (openCommentsPostId !== post.id) return null;
    return (
      <div className="px-4 pb-4 pt-3 border-t border-slate-200 dark:border-[#3A3B3C] space-y-3 bg-slate-50/60 dark:bg-[#18191A]/50">
        {loadingCommentsId === post.id ? (
          <div className="text-xs text-slate-400">Chajman kòmantè yo...</div>
        ) : postComments.length === 0 ? (
          <div className="text-xs text-slate-500 dark:text-[#B0B3B8]">
            Poko gen kòmantè. Kòmanse konvèsasyon an!
          </div>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {postComments.map((c) => (
              <div key={c.id} className="flex items-start justify-between gap-2">
                <div className="rounded-2xl bg-[#F0F2F5] dark:bg-[#3A3B3C] px-3.5 py-2 text-xs max-w-[92%]">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-mono font-semibold text-slate-900 dark:text-[#E4E6EB]">
                      {c.authorName}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-[#B0B3B8]">
                      {new Date(c.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-[#E4E6EB] whitespace-pre-wrap leading-relaxed">
                    {c.commentText}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      targetType: 'comment',
                      targetId: c.id,
                      label: c.authorName,
                    })
                  }
                  className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-rose-500 shrink-0"
                  title="Siyale kòmantè sa a"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={commentDrafts[post.id] || ''}
            onChange={(e) =>
              setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSubmitComment(post.id);
              }
            }}
            placeholder="Ekri yon kòmantè..."
            className="flex-1 px-3.5 py-2 text-xs rounded-full bg-[#F0F2F5] dark:bg-[#3A3B3C] border border-transparent focus:border-[#1877F2] outline-none text-slate-900 dark:text-[#E4E6EB]"
          />
          <button
            type="button"
            onClick={() => handleSubmitComment(post.id)}
            className="min-h-[36px] px-4 py-1.5 rounded-full bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Voye
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Facebook-style Top Navigation Bar for Rezo INFLU */}
      <div className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl px-4 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Official INFLU Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <InfluLogo variant="mark" size="md" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-[#E4E6EB] leading-tight whitespace-nowrap">
                Rezo INFLU
              </h2>
              <div className="text-[11px] text-slate-500 dark:text-[#B0B3B8] font-mono tabular-nums whitespace-nowrap">
                {subscriberCount} Abòne · {uniqueVisitorsCount} Vizitè
              </div>
            </div>
          </div>

          {/* Center: Facebook-style Icon Navigation Tabs */}
          <nav
            aria-label="Navigasyon Rezo INFLU"
            className="flex items-center gap-1 overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => {
                setSectionView('feed');
                setFeedSpace('all');
              }}
              className={`min-h-[44px] px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                sectionView === 'feed' && feedSpace === 'all'
                  ? 'border-[#1877F2] text-[#1877F2]'
                  : 'border-transparent text-slate-600 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C] rounded-lg'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Fil Aktyalite ({posts.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSectionView('feed');
                setFeedSpace('videos');
              }}
              className={`min-h-[44px] px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                sectionView === 'feed' && feedSpace === 'videos'
                  ? 'border-[#1877F2] text-[#1877F2]'
                  : 'border-transparent text-slate-600 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C] rounded-lg'
              }`}
            >
              <Clapperboard className="w-4 h-4" />
              <span>Videyo &amp; Reels ({videoPosts.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSectionView('feed');
                setFeedSpace('photos_text');
              }}
              className={`min-h-[44px] px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                sectionView === 'feed' && feedSpace === 'photos_text'
                  ? 'border-[#1877F2] text-[#1877F2]'
                  : 'border-transparent text-slate-600 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C] rounded-lg'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Foto &amp; Tèks ({photoTextPosts.length})</span>
            </button>

            {!isVisitor && (
              <button
                type="button"
                onClick={() => {
                  setSectionView('dm');
                  loadDmThreads();
                }}
                className={`min-h-[44px] px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  sectionView === 'dm'
                    ? 'border-[#1877F2] text-[#1877F2]'
                    : 'border-transparent text-slate-600 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C] rounded-lg'
                }`}
              >
                <MessageCircle className="w-4 h-4" />
                <span>Mesaj</span>
                {totalUnreadDm > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono tabular-nums leading-none">
                    {totalUnreadDm}
                  </span>
                )}
              </button>
            )}
          </nav>

          {/* Right (Anwo Adwat): Mesaj DM, Pataje App, Refresh & Public Feed Link */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {!isVisitor && (
              <button
                type="button"
                onClick={() => {
                  setSectionView('dm');
                  loadDmThreads();
                }}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  sectionView === 'dm'
                    ? 'bg-[#0084FF] text-white'
                    : 'bg-[#0084FF]/12 text-[#0084FF] hover:bg-[#0084FF]/20'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Mesaj DM</span>
                {totalUnreadDm > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono tabular-nums leading-none">
                    {totalUnreadDm}
                  </span>
                )}
              </button>
            )}

            {onOpenShareApp && (
              <button
                type="button"
                onClick={onOpenShareApp}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Pataje App (+1 kr)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onRefreshFeed();
                loadDmThreads();
              }}
              aria-label="Aktyalize fil la"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#F0F2F5] dark:bg-[#3A3B3C] text-xs font-semibold text-slate-700 dark:text-[#E4E6EB] hover:bg-slate-200 dark:hover:bg-[#4E4F50] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Aktyalize</span>
            </button>
            <a
              href="/feed"
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <span>Akèy Piblik</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Safety Report Inline Modal */}
      {reportTarget && (
        <form
          onSubmit={handleSubmitReport}
          className="bg-white dark:bg-[#242526] border border-rose-500/40 rounded-xl p-5 space-y-3.5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Flag className="w-4 h-4 text-rose-500" />
              <span>Siyale Abi oswa Menas Sekirite ({reportTarget.label})</span>
            </div>
            <button
              type="button"
              onClick={() => setReportTarget(null)}
              className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#B0B3B8]">
            Tout siyalman pou vyolans, asèlman, menas chantaj, oswa move konteni voye dirèkteman bay administrasyon sekirite INFLU an.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#B0B3B8] mb-1">
                Kalite Pwoblèm Sekirite
              </label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as InfluSafetyCategory)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] text-slate-900 dark:text-white"
              >
                {SAFETY_REASON_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#B0B3B8] mb-1">
                Detay Siplemantè (Opsyonèl)
              </label>
              <input
                type="text"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Eksplike sa k pase a..."
                maxLength={350}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportTarget(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#3A3B3C] text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Anile
            </button>
            <button
              type="submit"
              disabled={submittingReport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{submittingReport ? 'Ap voye...' : 'Voye Siyalman Sekirite'}</span>
            </button>
          </div>
        </form>
      )}

      {/* VIEW 1: MESSENGER-STYLE DIRECT MESSAGES (ID-ONLY ANONYMOUS CONTACTS — HIDDEN FOR VISITORS) */}
      {!isVisitor && sectionView === 'dm' ? (
        <div
          data-testid="influ-messenger-dm"
          className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="px-5 py-3 border-b border-slate-200 dark:border-[#3A3B3C] flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#18191A]/80">
            <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-[#B0B3B8]">
              <InfluLogo variant="mark" size="sm" />
              <span className="font-bold text-slate-900 dark:text-white">
                INFLU Messenger (ID Anonim)
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Filtre otomatik kont vyolans, asèlman ak chantaj</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSectionView('feed')}
              className="text-xs font-semibold text-[#0084FF] hover:underline whitespace-nowrap shrink-0"
            >
              Retounen nan Fil Aktyalite a
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
            {/* LEFT MESSENGER SIDEBAR: Search + Periphery Active Strip + ID-Only Threads */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-[#3A3B3C] flex flex-col max-h-[600px]">
              {/* Search Box */}
              <div className="p-3.5 border-b border-slate-200 dark:border-[#3A3B3C] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Diskisyon ({dmThreads.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => loadDmThreads()}
                    disabled={loadingThreads}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0084FF] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingThreads ? 'animate-spin' : ''}`} />
                    <span>Aktyalize</span>
                  </button>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={dmSearch}
                    onChange={(e) => setDmSearch(e.target.value)}
                    placeholder="Chèche ID anonim sou Messenger..."
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-full bg-[#F0F2F5] dark:bg-[#3A3B3C] text-slate-900 dark:text-[#E4E6EB] placeholder-slate-500 outline-none focus:ring-2 focus:ring-[#0084FF]"
                  />
                </div>
              </div>

              {/* Active Periphery & INFLU ID Strip */}
              {(dmRecipients.length > 0 || dmCandidatePosts.length > 0) && (
                <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-[#3A3B3C] bg-[#F0F2F5]/60 dark:bg-[#18191A]/70 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-800 dark:text-[#E4E6EB]">
                      Menm Periferi &amp; Itilizatè INFLU
                    </span>
                    <span className="text-slate-500 dark:text-[#B0B3B8]">ID sèlman</span>
                  </div>
                  <div className="flex items-center gap-3 overflow-x-auto pb-1">
                    {dmRecipients
                      .filter(
                        (r) =>
                          !dmSearch.trim() ||
                          r.alias.toLowerCase().includes(dmSearch.trim().toLowerCase())
                      )
                      .map((recipient) => (
                        <button
                          key={recipient.userId}
                          type="button"
                          disabled={startingRecipientId === recipient.userId}
                          onClick={() => handleStartDmWithRecipient(recipient)}
                          title={`Ekri ${recipient.alias}${recipient.samePeriphery ? ' (Menm periferi)' : ''}`}
                          className="flex flex-col items-center gap-1 shrink-0 group disabled:opacity-50"
                        >
                          <div className="relative">
                            <div
                              className={`w-11 h-11 rounded-full flex items-center justify-center font-mono text-xs font-bold shadow-sm transition-transform group-hover:scale-105 ${getAliasAvatarTone(
                                recipient.alias
                              )}`}
                            >
                              {getAliasShortCode(recipient.alias)}
                            </div>
                            <span
                              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-[#18191A] ${
                                recipient.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                          </div>
                          <span className="font-mono text-[10px] font-bold text-slate-800 dark:text-[#E4E6EB] max-w-[68px] truncate">
                            {recipient.alias}
                          </span>
                          {recipient.samePeriphery && (
                            <span className="text-[9px] font-semibold text-[#0084FF] leading-none">
                              Periferi
                            </span>
                          )}
                        </button>
                      ))}

                    {dmRecipients.length === 0 &&
                      dmCandidatePosts.map((cand) => (
                        <button
                          key={`dm-start-${cand.id}`}
                          type="button"
                          disabled={startingDmPostId === cand.id}
                          onClick={() => handleStartDmFromPost(cand)}
                          className="flex flex-col items-center gap-1 shrink-0 group disabled:opacity-50"
                        >
                          <div
                            className={`w-11 h-11 rounded-full flex items-center justify-center font-mono text-xs font-bold shadow-sm ${getAliasAvatarTone(
                              cand.authorName
                            )}`}
                          >
                            {getAliasShortCode(cand.authorName)}
                          </div>
                          <span className="font-mono text-[10px] font-bold text-slate-800 dark:text-[#E4E6EB] max-w-[68px] truncate">
                            {cand.authorName}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Messenger Thread List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#3A3B3C]/60">
                {(() => {
                  const q = dmSearch.trim().toLowerCase();
                  const filteredThreads = dmThreads.filter(
                    (th) =>
                      !q ||
                      th.peerAlias.toLowerCase().includes(q) ||
                      th.lastMessagePreview.toLowerCase().includes(q)
                  );
                  if (filteredThreads.length === 0) {
                    return (
                      <div className="p-6 text-center space-y-2 text-xs text-slate-500 dark:text-[#B0B3B8]">
                        <MessageCircle className="w-7 h-7 mx-auto text-[#0084FF] opacity-80" />
                        <p>Poko gen konvèsasyon Messenger ki koresponn.</p>
                        <p>Peze sou nenpòt ID anlè a pou demare yon konvèsasyon prive.</p>
                      </div>
                    );
                  }
                  return filteredThreads.map((th) => {
                    const selected = th.id === activeThreadId;
                    const matchedRecipient = dmRecipients.find((r) => r.alias === th.peerAlias);
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => setActiveThreadId(th.id)}
                        className={`w-full text-left px-3.5 py-3 flex items-center gap-3 transition-colors ${
                          selected
                            ? 'bg-[#0084FF]/12 dark:bg-[#0084FF]/20'
                            : 'hover:bg-slate-50 dark:hover:bg-[#3A3B3C]/40'
                        }`}
                      >
                        <div className="relative shrink-0">
                          <div
                            className={`w-11 h-11 rounded-full flex items-center justify-center font-mono text-xs font-bold ${getAliasAvatarTone(
                              th.peerAlias
                            )}`}
                          >
                            {getAliasShortCode(th.peerAlias)}
                          </div>
                          {matchedRecipient?.isOnline && (
                            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#242526]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-[#E4E6EB] truncate">
                              {th.peerAlias}
                            </span>
                            <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                              {new Date(th.lastMessageAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs truncate ${
                                th.unreadCount > 0
                                  ? 'font-semibold text-slate-900 dark:text-white'
                                  : 'text-slate-500 dark:text-[#B0B3B8]'
                              }`}
                            >
                              {th.isBlockedByMe
                                ? 'Bloke pa ou'
                                : th.lastMessagePreview || 'Kòmanse konvèsasyon prive a...'}
                            </span>
                            {th.unreadCount > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0084FF] text-white text-[10px] font-bold font-mono flex items-center justify-center shrink-0">
                                {th.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>

            {/* RIGHT MESSENGER CONVERSATION PANE */}
            <div className="lg:col-span-8 flex flex-col justify-between bg-[#F0F2F5]/60 dark:bg-[#18191A]/70">
              {!activeThread ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-slate-500 dark:text-[#B0B3B8] space-y-3">
                  <InfluLogo variant="mark" size="lg" />
                  <p className="font-bold text-sm text-slate-800 dark:text-[#E4E6EB]">
                    Messenger INFLU — ID Anonim Sèlman
                  </p>
                  <p className="max-w-md leading-relaxed">
                    Chwazi yon ID nan lis diskisyon an oswa nan lis itilizatè ki nan menm periferi avè w yo pou pale an sekirite.
                  </p>
                </div>
              ) : (
                <>
                  {/* Messenger Top Bar */}
                  {(() => {
                    const activeRecipient = dmRecipients.find(
                      (r) => r.alias === activeThread.peerAlias
                    );
                    return (
                      <div className="px-4 py-3 border-b border-slate-200 dark:border-[#3A3B3C] bg-white dark:bg-[#242526] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            <div
                              className={`w-10 h-10 rounded-full flex items-center justify-center font-mono text-xs font-bold ${getAliasAvatarTone(
                                activeThread.peerAlias
                              )}`}
                            >
                              {getAliasShortCode(activeThread.peerAlias)}
                            </div>
                            {activeRecipient?.isOnline && (
                              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#242526]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-bold text-slate-900 dark:text-[#E4E6EB]">
                                {activeThread.peerAlias}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500 dark:text-[#B0B3B8]">
                                · Ou: {activeThread.myAlias}
                              </span>
                              {activeRecipient?.samePeriphery && (
                                <span className="text-[10px] font-semibold text-[#0084FF]">
                                  · Menm Periferi
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-[#B0B3B8] truncate">
                              {activeRecipient?.isOnline
                                ? 'Aktif kounye a'
                                : activeThread.postTitle
                                  ? `Sou piblikasyon: ${activeThread.postTitle}`
                                  : 'Idantite pwoteje pa ID anonim'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleBlockThread(activeThread)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                              activeThread.isBlockedByMe
                                ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/10'
                                : 'border-slate-200 dark:border-[#3A3B3C] text-slate-700 dark:text-[#E4E6EB] hover:border-red-500/50 hover:text-red-500'
                            }`}
                          >
                            {activeThread.isBlockedByMe ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Debloke</span>
                              </>
                            ) : (
                              <>
                                <Ban className="w-3.5 h-3.5" />
                                <span>Bloke</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setReportTarget({
                                targetType: 'dm_thread',
                                targetId: activeThread.id,
                                label: activeThread.peerAlias,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-medium whitespace-nowrap shrink-0"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>Siyale</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Messenger Bubbles Feed */}
                  <div className="flex-1 p-5 space-y-2.5 max-h-[395px] overflow-y-auto">
                    {loadingMessages ? (
                      <div className="text-xs text-slate-400 text-center py-8">
                        Ap chaje mesaj prive yo...
                      </div>
                    ) : dmMessages.length === 0 ? (
                      <div className="text-xs text-slate-500 dark:text-[#B0B3B8] text-center py-10 space-y-2">
                        <div
                          className={`w-12 h-12 mx-auto rounded-full flex items-center justify-center font-mono text-sm font-bold ${getAliasAvatarTone(
                            activeThread.peerAlias
                          )}`}
                        >
                          {getAliasShortCode(activeThread.peerAlias)}
                        </div>
                        <div className="font-mono font-bold text-slate-800 dark:text-white">
                          {activeThread.peerAlias}
                        </div>
                        <p>Konvèsasyon prive a pare. Voye premye mesaj ou anba a.</p>
                      </div>
                    ) : (
                      dmMessages.map((m) => (
                        <div
                          key={m.id}
                          className={`flex items-end gap-2 ${m.isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          {!m.isMine && (
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-[10px] font-bold shrink-0 ${getAliasAvatarTone(
                                m.senderAlias
                              )}`}
                            >
                              {getAliasShortCode(m.senderAlias)}
                            </div>
                          )}
                          <div
                            className={`max-w-[78%] rounded-2xl px-4 py-2 text-xs space-y-1 ${
                              m.isMine
                                ? 'bg-[#0084FF] text-white rounded-br-sm'
                                : 'bg-white dark:bg-[#3A3B3C] text-slate-900 dark:text-[#E4E6EB] shadow-sm rounded-bl-sm'
                            }`}
                          >
                            <div
                              className={`flex items-center justify-between gap-3 text-[10px] ${
                                m.isMine ? 'text-blue-100' : 'text-slate-400 dark:text-[#B0B3B8]'
                              }`}
                            >
                              <span className="font-mono font-semibold">
                                {m.isMine ? activeThread.myAlias : m.senderAlias}
                              </span>
                              <span className="font-mono tabular-nums">
                                {new Date(m.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={dmMessagesEndRef} />
                  </div>

                  {/* Messenger Pill Composer */}
                  <div className="p-3.5 border-t border-slate-200 dark:border-[#3A3B3C] bg-white dark:bg-[#242526] space-y-2">
                    {dmError && (
                      <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 text-red-500" />
                        <span>{dmError}</span>
                      </div>
                    )}

                    {activeThread.isBlockedByMe || activeThread.hasBlockedMe ? (
                      <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] text-xs text-slate-500 dark:text-[#B0B3B8] text-center">
                        {activeThread.isBlockedByMe
                          ? 'Ou bloke itilizatè sa a. Klike sou Debloke si ou vle ekri l ankò.'
                          : 'Konvèsasyon sa a fèmen akoz paramèt konfidansyalite.'}
                      </div>
                    ) : (
                      <form onSubmit={handleSendDm} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={dmDraft}
                          onChange={(e) => setDmDraft(e.target.value)}
                          maxLength={1500}
                          placeholder={`Aa · Ekri ${activeThread.peerAlias}...`}
                          className="flex-1 px-4 py-2 text-xs rounded-full bg-[#F0F2F5] dark:bg-[#3A3B3C] border border-transparent focus:border-[#0084FF] outline-none text-slate-900 dark:text-[#E4E6EB]"
                        />
                        {!dmDraft.trim() ? (
                          <button
                            type="button"
                            disabled={sendingDm}
                            onClick={() => sendDmBody('👍')}
                            title="Voye yon bonjou rapid"
                            className="min-w-[38px] min-h-[38px] rounded-full bg-[#0084FF]/12 hover:bg-[#0084FF]/20 text-[#0084FF] flex items-center justify-center transition-colors shrink-0"
                          >
                            <ThumbsUp className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="submit"
                            disabled={sendingDm}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0084FF] hover:bg-[#0073E6] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{sendingDm ? 'Ap voye...' : 'Voye'}</span>
                          </button>
                        )}
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* VIEW 2: FACEBOOK-STYLE 3-COLUMN NEWS FEED */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT SIDEBAR: Facebook Shortcuts & Feed Spaces */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col gap-3 sticky top-4">
            <div className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl p-3 space-y-1 shadow-sm">
              <button
                type="button"
                onClick={() => setFeedSpace('all')}
                className={`w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                  feedSpace === 'all'
                    ? 'bg-[#1877F2]/12 text-[#1877F2]'
                    : 'text-slate-700 dark:text-[#E4E6EB] hover:bg-slate-100 dark:hover:bg-[#3A3B3C]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Home className="w-4 h-4 text-[#1877F2]" />
                  <span>Fil Aktyalite (Tout)</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] opacity-80">{posts.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setFeedSpace('videos')}
                className={`w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                  feedSpace === 'videos'
                    ? 'bg-[#1877F2]/12 text-[#1877F2]'
                    : 'text-slate-700 dark:text-[#E4E6EB] hover:bg-slate-100 dark:hover:bg-[#3A3B3C]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Clapperboard className="w-4 h-4 text-rose-500" />
                  <span>Videyo &amp; Reels</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] opacity-80">
                  {videoPosts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFeedSpace('photos_text')}
                className={`w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                  feedSpace === 'photos_text'
                    ? 'bg-[#1877F2]/12 text-[#1877F2]'
                    : 'text-slate-700 dark:text-[#E4E6EB] hover:bg-slate-100 dark:hover:bg-[#3A3B3C]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4 text-emerald-500" />
                  <span>Foto &amp; Tèks</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] opacity-80">
                  {photoTextPosts.length}
                </span>
              </button>

              {!isVisitor && (
                <button
                  type="button"
                  onClick={() => {
                    setSectionView('dm');
                    loadDmThreads();
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-[#E4E6EB] hover:bg-slate-100 dark:hover:bg-[#3A3B3C] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <MessageCircle className="w-4 h-4 text-[#0084FF]" />
                    <span>Mesaj Prive</span>
                  </span>
                  {totalUnreadDm > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-rose-500 font-bold">
                      {totalUnreadDm}
                    </span>
                  )}
                </button>
              )}
            </div>

            <div className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-[#E4E6EB]">
                  Kominote INFLU
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-[#B0B3B8]">
                  {subscriberCount} Abòne
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleFollow(featuredAdminPost?.id)}
                className={`w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  isSubscribed
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#1877F2] hover:bg-[#166FE5] text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isSubscribed ? 'Ou Abòne ak INFLU' : 'Abòne ak INFLU'}</span>
              </button>
              <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-[#B0B3B8] pt-1 border-t border-slate-200 dark:border-[#3A3B3C]">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>
                  Tout piblikasyon afiche ak yon ID sèlman epi yo pase nan filtre kont vyolans, asèlman ak chantaj.
                </span>
              </div>
            </div>
          </aside>

          {/* CENTER STREAM: News Feed / Reels Video Space / Photo & Text Space */}
          <div className="lg:col-span-6 space-y-4">
            {christmasActive && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <Snowflake className="w-4 h-4 text-rose-500 shrink-0" />
                <span>
                  <strong>Plan Nwèl Desanm Aktif ($0.00 USD):</strong> Pibliye sou Rezo INFLU ak fil aktyalite piblik yo. Tout sèvis konplè yo ap disponib biento.
                </span>
              </div>
            )}

            {/* Mobile / Tablet Quick Space Selector */}
            <div className="flex lg:hidden items-center gap-1.5 p-1 bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl">
              <button
                type="button"
                onClick={() => setFeedSpace('all')}
                className={`flex-1 min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  feedSpace === 'all'
                    ? 'bg-[#1877F2] text-white'
                    : 'text-slate-600 dark:text-[#B0B3B8]'
                }`}
              >
                Tout ({posts.length})
              </button>
              <button
                type="button"
                onClick={() => setFeedSpace('videos')}
                className={`flex-1 min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  feedSpace === 'videos'
                    ? 'bg-[#1877F2] text-white'
                    : 'text-slate-600 dark:text-[#B0B3B8]'
                }`}
              >
                Videyo ({videoPosts.length})
              </button>
              <button
                type="button"
                onClick={() => setFeedSpace('photos_text')}
                className={`flex-1 min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  feedSpace === 'photos_text'
                    ? 'bg-[#1877F2] text-white'
                    : 'text-slate-600 dark:text-[#B0B3B8]'
                }`}
              >
                Foto &amp; Tèks ({photoTextPosts.length})
              </button>
            </div>

            {/* Facebook-style "Create Post" Card or Admission Gate */}
            {hasInfluAccess ? (
              <form
                onSubmit={handlePublishPost}
                className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl p-4 space-y-3 shadow-sm"
              >
                <div className="flex items-center gap-2.5">
                  <InfluLogo variant="mark" size="md" />
                  <button
                    type="button"
                    onClick={() => setComposerExpanded(true)}
                    className="flex-1 min-h-[42px] text-left px-4 py-2.5 rounded-full bg-[#F0F2F5] dark:bg-[#3A3B3C] hover:bg-slate-200 dark:hover:bg-[#4E4F50] text-xs text-slate-600 dark:text-[#B0B3B8] transition-colors truncate"
                  >
                    {content.trim()
                      ? content
                      : 'Kisa ou vle pataje sou Rezo INFLU? (Tèks, Foto oswa Videyo Reel)'}
                  </button>
                </div>

                {!composerExpanded && (
                  <div className="pt-2.5 border-t border-slate-200 dark:border-[#3A3B3C] grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => openQuickComposer('video', true)}
                      className="min-h-[40px] flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#3A3B3C] text-xs font-semibold text-slate-700 dark:text-[#E4E6EB] whitespace-nowrap"
                    >
                      <Film className="w-4 h-4 text-rose-500" />
                      <span>Videyo / Reel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openQuickComposer('photo', true)}
                      className="min-h-[40px] flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#3A3B3C] text-xs font-semibold text-slate-700 dark:text-[#E4E6EB] whitespace-nowrap"
                    >
                      <ImagePlus className="w-4 h-4 text-emerald-500" />
                      <span>Foto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openQuickComposer('text', false)}
                      className="min-h-[40px] flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#3A3B3C] text-xs font-semibold text-slate-700 dark:text-[#E4E6EB] whitespace-nowrap"
                    >
                      <FileText className="w-4 h-4 text-[#1877F2]" />
                      <span>Tèks</span>
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept={isAdmin ? '*/*' : 'image/*,video/*'}
                  multiple
                  className="hidden"
                  onChange={(e) => handleUploadFiles(e.target.files)}
                />

                {composerExpanded && (
                  <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#3A3B3C]">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Tit (opsyonèl)..."
                        className="sm:col-span-2 px-3 py-2 text-xs rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] text-slate-900 dark:text-[#E4E6EB]"
                      />
                      <select
                        value={contentType}
                        onChange={(e) => setContentType(e.target.value as InfluContentType)}
                        className="px-2.5 py-2 text-xs rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] text-slate-900 dark:text-[#E4E6EB]"
                      >
                        <option value="text">Tèks</option>
                        <option value="photo">Foto</option>
                        <option value="video">Videyo Reel (Max 02:00:00)</option>
                        <option value="live">Live</option>
                        {isAdmin && <option value="document">Dokiman</option>}
                        {isAdmin && <option value="archive">ZIP / Achiv</option>}
                        {isAdmin && <option value="audio">Odyo</option>}
                        {isAdmin && <option value="mixed">Melanje</option>}
                      </select>
                    </div>

                    <textarea
                      rows={3}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Ekri mesaj ou vle pataje sou Rezo INFLU a..."
                      className="w-full px-3.5 py-2.5 text-xs rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] text-slate-900 dark:text-[#E4E6EB] resize-y"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as PostContentCategory)}
                        className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] text-slate-900 dark:text-[#E4E6EB]"
                      >
                        {CONTENT_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Filtre Sekirite Aktif</span>
                      </span>
                    </div>

                    {/* Paid Content / Paywall Pricing Option */}
                    <div className="p-2.5 rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-[#E4E6EB]">
                        <Coins className="w-3.5 h-3.5 text-amber-500" />
                        <span>Pri Konteni (Gratis oswa Peye HTG):</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[0, 100, 250, 500].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setPriceHtg(preset)}
                            className={`px-2 py-1 rounded text-[11px] font-mono font-semibold border ${
                              priceHtg === preset
                                ? 'bg-amber-500 text-slate-950 border-amber-500'
                                : 'bg-white dark:bg-[#242526] border-slate-200 dark:border-[#3A3B3C] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {preset === 0 ? 'Gratis' : `${preset}G`}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={priceHtg}
                          onChange={(e) => setPriceHtg(Math.max(0, Number(e.target.value)))}
                          placeholder="0 HTG"
                          className="w-20 px-2 py-1 text-[11px] font-mono rounded bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {attachments.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {attachments.map((att, idx) => (
                          <div
                            key={`${att.url}-${idx}`}
                            className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-10 h-10 rounded-md overflow-hidden border border-slate-200 dark:border-[#3A3B3C] shrink-0 bg-slate-200 dark:bg-slate-800 flex items-center justify-center">
                                {att.kind === 'photo' ? (
                                  <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                                ) : att.kind === 'video' ? (
                                  <Film className="w-4 h-4 text-rose-500" />
                                ) : att.kind === 'archive' ? (
                                  <FileArchive className="w-4 h-4 text-amber-400" />
                                ) : att.kind === 'audio' ? (
                                  <Music className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <FileText className="w-4 h-4 text-[#1877F2]" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-slate-900 dark:text-[#E4E6EB] truncate">
                                  {att.name}
                                </div>
                                <div className="text-[10px] font-mono text-slate-500 dark:text-[#B0B3B8]">
                                  {att.kind.toUpperCase()}
                                  {att.sizeBytes ? ` · ${formatFileSize(att.sizeBytes)}` : ''}
                                  {att.durationSeconds ? ` · ${formatDurationHms(att.durationSeconds)}` : ''}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachments((prev) => prev.filter((_, i) => i !== idx));
                                setMediaUrls((prev) => prev.filter((u) => u !== att.url));
                              }}
                              className="p-1 rounded text-slate-400 hover:text-red-500"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Turbo Promotion & Credit Gate Row */}
                    <div className="p-2.5 rounded-lg bg-indigo-500/5 border border-indigo-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <label className="inline-flex items-center gap-2 font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoPromoteInflu}
                          onChange={(e) => setAutoPromoteInflu(e.target.checked)}
                          className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>
                          Motè Pwomosyon Turbo (+{roleCosts?.autoPromote ?? 4} Kredi · Mete anlè 7 jou ak pi gran pòte)
                        </span>
                      </label>
                      {!isSuperAdmin && (
                        <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                          Balans: {creditsBalance ?? 0} kr · Pri: {influPublishCost} kr
                        </span>
                      )}
                    </div>

                    {insufficientCreditsForInflu && (
                      <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
                        <span>
                          Ou pa gen kredi ase ({creditsBalance ?? 0} Kredi) pou pibliye — ou ka gade fil aktyalite a sèlman oswa rechaje ({creditPricing?.packPriceHtg ?? 50} Gdes = {creditPricing?.packCredits ?? 10} Kredi).
                        </span>
                        {onOpenCreditTopup && (
                          <button
                            type="button"
                            onClick={onOpenCreditTopup}
                            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px]"
                          >
                            Rechaje Kredi
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={uploadingMedia}
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#3A3B3C] text-xs font-medium text-slate-700 dark:text-[#E4E6EB] hover:bg-slate-100 dark:hover:bg-[#3A3B3C]"
                      >
                        {isAdmin ? (
                          <Paperclip className="w-3.5 h-3.5 text-[#1877F2]" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5 text-emerald-500" />
                        )}
                        <span>
                          {uploadingMedia
                            ? 'Ap chaje fichye...'
                            : isAdmin
                              ? 'Ajoute Medya oswa Fichye'
                              : 'Ajoute Foto oswa Videyo'}
                        </span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setComposerExpanded(false)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C]"
                        >
                          Fèmen
                        </button>
                        <button
                          type="submit"
                          disabled={
                            publishing ||
                            uploadingMedia ||
                            insufficientCreditsForInflu ||
                            (!content.trim() && mediaUrls.length === 0 && attachments.length === 0)
                          }
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {publishing
                              ? 'Ap pibliye...'
                              : isSuperAdmin
                                ? 'Pibliye'
                                : `Pibliye (${influPublishCost} kr)`}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </form>
            ) : (
              <div className="bg-white dark:bg-[#242526] border border-amber-500/30 rounded-xl p-5 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-[#E4E6EB]">
                        Mande Admisyon pou Pibliye sou Rezo INFLU
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-[#B0B3B8] mt-0.5">
                        Ekri rezon ou pou Admin nan ka verifye epi louvri aksè a pou ou.
                      </p>
                    </div>
                  </div>
                  {user.influAdmissionStatus === 'pending' && (
                    <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-300 text-xs font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Demand Annatant</span>
                    </span>
                  )}
                </div>

                {user.influAdmissionStatus !== 'pending' && (
                  <form onSubmit={handleRequestAdmission} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      required
                      value={admissionNote}
                      onChange={(e) => setAdmissionNote(e.target.value)}
                      placeholder="Ekri rezon ki fè ou vle pibliye sou Rezo INFLU (obligatwa)..."
                      className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] text-slate-900 dark:text-[#E4E6EB]"
                    />
                    <button
                      type="submit"
                      disabled={requestingAdmission || !admissionNote.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {requestingAdmission ? 'Ap voye...' : 'Mande Admisyon'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Sponsored Auto-Playing Video/Image Mini-Screen Ad in Feed */}
            <AdBannerSlot placement="feed" onRequestAd={onRequestAd} />

            {/* Space Header Banner */}
            {feedSpace === 'videos' && (
              <div className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl px-4 py-3 flex items-center justify-between gap-2 shadow-sm">
                <div className="flex items-center gap-2 text-xs">
                  <Clapperboard className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="font-semibold text-slate-900 dark:text-[#E4E6EB]">
                    Espas Videyo &amp; Reels ({videoPosts.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalReelsMuted((prev) => !prev)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F0F2F5] dark:bg-[#3A3B3C] text-xs font-semibold text-slate-700 dark:text-[#E4E6EB] whitespace-nowrap"
                >
                  {globalReelsMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{globalReelsMuted ? 'Son Koupe' : 'Son Limen'}</span>
                </button>
              </div>
            )}

            {feedSpace === 'photos_text' && (
              <div className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl px-4 py-3 flex items-center justify-between gap-2 shadow-sm">
                <div className="flex items-center gap-2 text-xs">
                  <LayoutGrid className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="font-semibold text-slate-900 dark:text-[#E4E6EB]">
                    Espas Foto &amp; Tèks ({photoTextPosts.length})
                  </span>
                </div>
              </div>
            )}

            {/* FEED CONTENT */}
            {visiblePosts.length === 0 ? (
              <div className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl p-10 text-center text-xs text-slate-500 dark:text-[#B0B3B8] space-y-2 shadow-sm">
                <p>
                  {feedSpace === 'videos'
                    ? 'Poko gen videyo oswa Reel pibliye pou kounye a.'
                    : feedSpace === 'photos_text'
                      ? 'Poko gen piblikasyon foto oswa tèks pou kounye a.'
                      : 'Poko gen piblikasyon sou Rezo INFLU pou kounye a.'}
                </p>
                {feedSpace !== 'all' && posts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFeedSpace('all')}
                    className="text-[#1877F2] font-semibold hover:underline"
                  >
                    Wè tout piblikasyon yo ({posts.length})
                  </button>
                )}
              </div>
            ) : feedSpace === 'videos' ? (
              /* VIDEO-ONLY REELS STREAM */
              <div className="space-y-6 snap-y snap-mandatory">
                {visiblePosts.map((post) => {
                  const vidAtts = getPostVideoAttachments(post);
                  const primaryVid = vidAtts[0];
                  const isFocused = focusedPostId === post.id;
                  return (
                    <div
                      key={post.id}
                      ref={(el) => {
                        postRefs.current[post.id] = el;
                      }}
                      className={`snap-center space-y-2 ${
                        isFocused ? 'ring-2 ring-[#1877F2] rounded-2xl p-1' : ''
                      }`}
                    >
                      {primaryVid ? (
                        <InfluReelPlayer
                          src={primaryVid.url}
                          post={post}
                          mode="reel"
                          globalMuted={globalReelsMuted}
                          onToggleGlobalMute={() => setGlobalReelsMuted((prev) => !prev)}
                          durationSeconds={primaryVid.durationSeconds}
                          sizeBytes={primaryVid.sizeBytes}
                          attachmentName={primaryVid.name}
                          busy={busyPostId === post.id}
                          startingDm={startingDmPostId === post.id}
                          onLike={() => handleToggleLike(post.id)}
                          onComment={() => toggleComments(post.id)}
                          onReshare={() => handleToggleReshare(post.id)}
                          onShare={() => handleShareLink(post)}
                          onMessageAuthor={() => handleStartDmFromPost(post)}
                          showMessage={!isVisitor}
                          onOpenReelMode={undefined}
                          onMonetize={(action) => setMonetizeTarget({ post, action })}
                          onReport={() =>
                            setReportTarget({
                              targetType: 'post',
                              targetId: post.id,
                              label: post.authorName,
                            })
                          }
                        />
                      ) : (
                        <div className="max-w-[400px] mx-auto bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-2xl p-5 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-[#E4E6EB]">
                              {post.authorName}
                            </span>
                            {!isVisitor && (
                              <button
                                type="button"
                                onClick={() => handleStartDmFromPost(post)}
                                aria-label={post.isMine ? 'Mesaj DM yo' : 'Voye mesaj'}
                                className="min-w-[40px] min-h-[40px] rounded-full bg-[#1877F2] text-white flex items-center justify-center"
                              >
                                <Mail className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                          {post.title && (
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-[#E4E6EB]">
                              {post.title}
                            </h4>
                          )}
                          <p className="text-xs text-slate-600 dark:text-[#B0B3B8]">{post.content}</p>
                        </div>
                      )}

                      {openCommentsPostId === post.id && (
                        <div className="max-w-[400px] mx-auto rounded-xl overflow-hidden border border-slate-200 dark:border-[#3A3B3C] bg-white dark:bg-[#242526]">
                          {renderInlineCommentsDrawer(post)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* FACEBOOK-STYLE FEED POST CARDS (ALL OR PHOTO & TEXT) */
              <div className="space-y-4">
                {visiblePosts.map((post) => {
                  const isFocused = focusedPostId === post.id;
                  const publicUrl = `${window.location.origin}/p/${encodeURIComponent(post.id)}`;
                  const vidAtts = getPostVideoAttachments(post);
                  const photoAtts = getPostPhotoAttachments(post);
                  const audioAtts = (post.attachments || []).filter((att) => att.kind === 'audio');
                  const docAtts = (post.attachments || []).filter(
                    (att) =>
                      att.kind === 'document' || att.kind === 'archive' || att.kind === 'other'
                  );

                  return (
                    <article
                      key={post.id}
                      ref={(el) => {
                        postRefs.current[post.id] = el;
                      }}
                      className={`bg-white dark:bg-[#242526] rounded-xl border shadow-sm overflow-hidden transition-all ${
                        isFocused
                          ? 'border-[#1877F2] ring-2 ring-[#1877F2]/40'
                          : 'border-slate-200 dark:border-[#3A3B3C]'
                      }`}
                    >
                      {/* Post Header: ID-only + Badges + Monetize & Message icons */}
                      <div className="px-4 pt-4 pb-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#B0B3B8]">
                          <span className="font-mono text-sm font-bold text-slate-900 dark:text-[#E4E6EB]">
                            {post.authorName}
                          </span>
                          {post.isBoosted && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400 text-[10px] font-bold">
                              <Flame className="w-3 h-3" />
                              <span>Sponsorize</span>
                            </span>
                          )}
                          {Number(post.priceHtg || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-mono font-bold">
                              <Lock className="w-3 h-3" />
                              <span>{Number(post.priceHtg || 0).toLocaleString()} HTG</span>
                            </span>
                          )}
                          {Number(post.realRevenueHtg || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold">
                              <Coins className="w-3 h-3" />
                              <span>+{Number(post.realRevenueHtg || 0).toLocaleString()} HTG</span>
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {new Date(post.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {post.isMine && (
                            <button
                              type="button"
                              onClick={() => setMonetizeTarget({ post, action: 'boost' })}
                              title="Boust piblikasyon sa a an tèt fil INFLU"
                              className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-orange-500/15 hover:bg-orange-500/25 text-orange-600 dark:text-orange-400 text-[11px] font-bold transition-colors shrink-0"
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>Boust</span>
                            </button>
                          )}
                          {!isVisitor && (
                            <button
                              type="button"
                              disabled={startingDmPostId === post.id}
                              onClick={() => handleStartDmFromPost(post)}
                              aria-label={post.isMine ? 'Mesaj DM yo' : 'Voye mesaj'}
                              title={post.isMine ? 'Louvri bwat mesaj DM ou' : 'Voye mesaj DM'}
                              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-50 text-white transition-colors shrink-0"
                            >
                              <Mail className="w-4 h-4" />
                            </button>
                          )}
                          <a
                            href={`/p/${encodeURIComponent(post.id)}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Ouvri paj piblik la"
                            title={publicUrl}
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-[#F0F2F5] dark:bg-[#3A3B3C] text-slate-600 dark:text-[#E4E6EB] hover:text-[#1877F2] shrink-0"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                          {!post.isMine && (
                            <button
                              type="button"
                              onClick={() =>
                                setReportTarget({
                                  targetType: 'post',
                                  targetId: post.id,
                                  label: post.authorName,
                                })
                              }
                              aria-label="Siyale"
                              title="Siyale move konteni"
                              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-[#F0F2F5] dark:bg-[#3A3B3C] text-slate-500 dark:text-[#B0B3B8] hover:text-rose-500 shrink-0"
                            >
                              <Flag className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Post Copy */}
                      {(post.title || post.content) && (
                        <div className="px-4 pb-3 space-y-1.5">
                          {post.title && (
                            <h4 className="text-sm font-bold text-slate-900 dark:text-[#E4E6EB]">
                              {post.title}
                            </h4>
                          )}
                          {post.content && (
                            <p className="text-[13px] text-slate-800 dark:text-[#E4E6EB] leading-relaxed whitespace-pre-wrap">
                              {post.content}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Paywall Gate Card if Paid Content is Locked */}
                      {post.isLocked && (
                        <div className="mx-4 mb-3 p-4 rounded-xl bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-transparent border border-amber-500/35 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                              <Lock className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                Konteni Peye Eksklizif · {Number(post.priceHtg || 0).toLocaleString()} HTG
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                                Debloke tèks konplè a, foto, videyo ak fichye yo ak Tranzak, MonCash oswa NatCash.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMonetizeTarget({ post, action: 'unlock' })}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0"
                          >
                            Debloke ({Number(post.priceHtg || 0).toLocaleString()} HTG)
                          </button>
                        </div>
                      )}

                      {/* Video Attachments: Play as Reel */}
                      {vidAtts.length > 0 && (
                        <div className="px-4 pb-3 space-y-2.5">
                          {vidAtts.map((vid, idx) => (
                            <InfluReelPlayer
                              key={`${post.id}-vid-${idx}`}
                              src={vid.url}
                              post={post}
                              mode="feed"
                              globalMuted={globalReelsMuted}
                              onToggleGlobalMute={() => setGlobalReelsMuted((prev) => !prev)}
                              durationSeconds={vid.durationSeconds}
                              sizeBytes={vid.sizeBytes}
                              attachmentName={vid.name}
                              busy={busyPostId === post.id}
                              startingDm={startingDmPostId === post.id}
                              onLike={() => handleToggleLike(post.id)}
                              onComment={() => toggleComments(post.id)}
                              onReshare={() => handleToggleReshare(post.id)}
                              onShare={() => handleShareLink(post)}
                              onMessageAuthor={() => handleStartDmFromPost(post)}
                              showMessage={!isVisitor}
                              onReport={() =>
                                setReportTarget({
                                  targetType: 'post',
                                  targetId: post.id,
                                  label: post.authorName,
                                })
                              }
                              onOpenReelMode={() => jumpToReelPost(post.id)}
                              onMonetize={(action) => setMonetizeTarget({ post, action })}
                            />
                          ))}
                        </div>
                      )}

                      {/* Photo Mosaic (Facebook Grid) */}
                      {photoAtts.length > 0 && (
                        <div
                          className={`border-y border-slate-200 dark:border-[#3A3B3C] bg-black/5 ${
                            photoAtts.length === 1
                              ? ''
                              : 'grid grid-cols-2 gap-1 bg-slate-200 dark:bg-[#18191A]'
                          }`}
                        >
                          {photoAtts.slice(0, 4).map((att, idx) => (
                            <div
                              key={`${post.id}-photo-${idx}`}
                              className={`relative overflow-hidden ${
                                photoAtts.length === 3 && idx === 0 ? 'col-span-2' : ''
                              }`}
                            >
                              <MediaThumb
                                src={att.url}
                                alt={att.name || post.title || 'Foto INFLU'}
                                className={`w-full object-cover ${
                                  photoAtts.length === 1 ? 'max-h-[480px]' : 'h-60'
                                }`}
                              />
                              {idx === 3 && photoAtts.length > 4 && (
                                <div className="absolute inset-0 bg-black/60 text-white font-bold text-lg flex items-center justify-center">
                                  +{photoAtts.length - 4}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Audio Attachments */}
                      {audioAtts.length > 0 && (
                        <div className="px-4 pb-3 space-y-2">
                          {audioAtts.map((att, idx) => (
                            <div
                              key={`${post.id}-aud-${idx}`}
                              className="p-3 rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-xs text-slate-700 dark:text-[#E4E6EB]">
                                <span className="font-medium truncate">{att.name}</span>
                                <span className="text-[11px] font-mono text-slate-400">
                                  {formatFileSize(att.sizeBytes)}
                                </span>
                              </div>
                              <audio src={att.url} controls className="w-full" />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Document / Archive Attachments */}
                      {docAtts.length > 0 && (
                        <div className="px-4 pb-3 space-y-2">
                          {docAtts.map((att, idx) => (
                            <a
                              key={`${post.id}-doc-${idx}`}
                              href={att.url}
                              target="_blank"
                              rel="noreferrer"
                              download
                              className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] hover:border-[#1877F2]/50 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {att.kind === 'archive' ? (
                                  <FileArchive className="w-5 h-5 text-amber-500 shrink-0" />
                                ) : (
                                  <FileText className="w-5 h-5 text-[#1877F2] shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-[#E4E6EB] truncate">
                                    {att.name}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500 dark:text-[#B0B3B8]">
                                    {att.kind === 'archive' ? 'ZIP / ACHIV' : 'DOKIMAN'}
                                    {att.sizeBytes ? ` · ${formatFileSize(att.sizeBytes)}` : ''}
                                  </div>
                                </div>
                              </div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1877F2] text-white text-[11px] font-semibold shrink-0">
                                <Download className="w-3 h-3" />
                                <span>Telechaje</span>
                              </span>
                            </a>
                          ))}
                        </div>
                      )}

                      {/* Facebook Reactions & View Counts Summary Line */}
                      <div className="px-4 py-2 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#B0B3B8] font-mono tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1">
                            <ThumbsUp className="w-3.5 h-3.5 text-[#1877F2]" />
                            <span>{post.likesCount}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{post.viewsCount} Vi</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span>{post.commentsCount} Kòmantè</span>
                          <span aria-hidden="true">·</span>
                          <span>{post.resharesCount + post.sharesCount} Pataj</span>
                        </div>
                      </div>

                      {/* Facebook Action Row (Direct Message trigger hidden for visitors; Sipòte / Tip active for all) */}
                      <div
                        className={`mx-3 sm:mx-4 py-1 border-t border-slate-200 dark:border-[#3A3B3C] grid gap-0.5 sm:gap-1 ${
                          isVisitor ? 'grid-cols-5' : 'grid-cols-6'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={busyPostId === post.id}
                          onClick={() => handleToggleLike(post.id)}
                          className={`min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 rounded-lg text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                            post.likedByMe
                              ? 'text-[#1877F2] bg-[#1877F2]/10'
                              : 'text-slate-600 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C]'
                          }`}
                        >
                          <ThumbsUp className={`w-4 h-4 ${post.likedByMe ? 'fill-current' : ''}`} />
                          <span>Renmen</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleComments(post.id)}
                          className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 rounded-lg text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C] whitespace-nowrap"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Kòmante</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyPostId === post.id}
                          onClick={() => handleToggleReshare(post.id)}
                          className={`min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 rounded-lg text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                            post.resharedByMe
                              ? 'text-emerald-500 bg-emerald-500/10'
                              : 'text-slate-600 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C]'
                          }`}
                        >
                          <Repeat2 className="w-4 h-4" />
                          <span>Repataje</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setMonetizeTarget({
                              post,
                              action: post.isLocked ? 'unlock' : 'tip',
                            })
                          }
                          className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 rounded-lg text-[10px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors whitespace-nowrap"
                        >
                          <Coins className="w-4 h-4" />
                          <span>{post.isLocked ? 'Debloke' : 'Sipòte'}</span>
                        </button>

                        {!isVisitor && (
                          <button
                            type="button"
                            disabled={startingDmPostId === post.id}
                            onClick={() => handleStartDmFromPost(post)}
                            className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 rounded-lg text-[10px] sm:text-xs font-semibold text-[#0084FF] hover:bg-[#0084FF]/10 transition-colors whitespace-nowrap"
                          >
                            <Mail className="w-4 h-4" />
                            <span>Mesaj</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setShareTrayPostId((prev) => (prev === post.id ? null : post.id))
                          }
                          className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 rounded-lg text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-[#B0B3B8] hover:bg-slate-100 dark:hover:bg-[#3A3B3C] whitespace-nowrap"
                        >
                          <Share2 className="w-4 h-4" />
                          <span>Pataje</span>
                        </button>
                      </div>

                      {/* Expandable Share Destinations Tray */}
                      {shareTrayPostId === post.id && (
                        <div className="mx-4 mb-3 mt-1 p-2.5 rounded-lg bg-[#F0F2F5] dark:bg-[#18191A] border border-slate-200 dark:border-[#3A3B3C] flex flex-wrap items-center gap-2 text-xs">
                          <a
                            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(publicUrl)}&quote=${encodeURIComponent(post.title || post.content.slice(0, 140))}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => api.shareInfluNetworkPost(post.id).catch(() => {})}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold"
                          >
                            <span>Facebook</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(`${post.title || 'INFLU'} ${publicUrl}`)}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => api.shareInfluNetworkPost(post.id).catch(() => {})}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                          >
                            <span>WhatsApp</span>
                          </a>
                          <a
                            href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(publicUrl)}&text=${encodeURIComponent(post.title || post.content.slice(0, 140))}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => api.shareInfluNetworkPost(post.id).catch(() => {})}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-semibold"
                          >
                            <span>X</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleShareLink(post)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] text-slate-700 dark:text-[#E4E6EB] font-semibold"
                          >
                            {copiedId === post.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span>Kopye!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Kopye Lyen</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {renderInlineCommentsDrawer(post)}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT SIDEBAR: Featured Spotlight & Reels Shortcut */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4 sticky top-4">
            {featuredAdminPost && (
              <div className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl p-4 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-[#E4E6EB]">
                    {featuredAdminPost.authorName}
                  </span>
                  {!isVisitor && (
                    <button
                      type="button"
                      disabled={startingDmPostId === featuredAdminPost.id}
                      onClick={() => handleStartDmFromPost(featuredAdminPost)}
                      aria-label={featuredAdminPost.isMine ? 'Mesaj DM yo' : 'Voye mesaj'}
                      title={featuredAdminPost.isMine ? 'Louvri bwat mesaj DM ou' : 'Voye mesaj DM'}
                      className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-full bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-50 text-white transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {featuredAdminPost.title && (
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#E4E6EB]">
                    {featuredAdminPost.title}
                  </h3>
                )}
                <p className="text-xs text-slate-600 dark:text-[#B0B3B8] leading-relaxed line-clamp-4 whitespace-pre-wrap">
                  {featuredAdminPost.content}
                </p>

                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#B0B3B8] pt-1 border-t border-slate-200 dark:border-[#3A3B3C]">
                  <span>{featuredAdminPost.viewsCount} Vi</span>
                  <span>{featuredAdminPost.likesCount} Likes</span>
                  <a
                    href={`/p/${encodeURIComponent(featuredAdminPost.id)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-sans font-semibold text-[#1877F2] hover:underline"
                  >
                    Ouvri →
                  </a>
                </div>
              </div>
            )}

            {videoPosts.length > 0 && feedSpace !== 'videos' && (
              <div className="bg-white dark:bg-[#242526] border border-slate-200 dark:border-[#3A3B3C] rounded-xl p-4 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-[#E4E6EB] inline-flex items-center gap-1.5">
                    <Clapperboard className="w-4 h-4 text-rose-500" />
                    <span>Reels &amp; Videyo</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFeedSpace('videos')}
                    className="text-xs font-semibold text-[#1877F2] hover:underline"
                  >
                    Wè tout ({videoPosts.length})
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#B0B3B8]">
                  Gade tout videyo ki pibliye sou Rezo INFLU yo an mòd Reel otomatik.
                </p>
                <button
                  type="button"
                  onClick={() => setFeedSpace('videos')}
                  className="w-full min-h-[38px] rounded-lg bg-[#F0F2F5] dark:bg-[#3A3B3C] hover:bg-slate-200 dark:hover:bg-[#4E4F50] text-xs font-semibold text-slate-800 dark:text-[#E4E6EB]"
                >
                  Ouvri Espas Videyo a
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      <ContentMonetizeModal
        post={monetizeTarget?.post || null}
        initialAction={monetizeTarget?.action || 'tip'}
        defaultBuyerName={user?.displayName || ''}
        onClose={() => setMonetizeTarget(null)}
        onCompleted={() => {
          onRefreshFeed();
        }}
      />
    </div>
  );
};
