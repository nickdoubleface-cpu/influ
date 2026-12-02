import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileText,
  Film,
  Globe,
  Heart,
  ImagePlus,
  Lock,
  MessageSquare,
  Music,
  Paperclip,
  RefreshCw,
  Repeat2,
  Send,
  Share2,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDurationHms, formatFileSize, readVideoDurationSeconds } from '../lib/mediaUtils';
import {
  CONTENT_CATEGORIES,
  InfluAttachment,
  InfluContentType,
  InfluNetworkComment,
  InfluNetworkPost,
  PostContentCategory,
  UserProfile,
} from '../types';
import { MediaThumb } from './MediaThumb';

interface InfluNetworkPageProps {
  user: UserProfile;
  posts: InfluNetworkPost[];
  featuredAdminPost: InfluNetworkPost | null;
  subscriberCount: number;
  uniqueVisitorsCount: number;
  isSubscribed: boolean;
  focusedPostId: string | null;
  onClearFocusedPost: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onRefreshFeed: () => Promise<void>;
  onOpenMonetization: () => void;
}

export const InfluNetworkPage: React.FC<InfluNetworkPageProps> = ({
  user,
  posts,
  featuredAdminPost,
  subscriberCount,
  uniqueVisitorsCount,
  isSubscribed,
  focusedPostId,
  onClearFocusedPost,
  onUserUpdated,
  onRefreshFeed,
  onOpenMonetization,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [contentType, setContentType] = useState<InfluContentType>('text');
  const [category, setCategory] = useState<PostContentCategory>('general');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<InfluAttachment[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [admissionNote, setAdmissionNote] = useState('');
  const [requestingAdmission, setRequestingAdmission] = useState(false);

  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Inline comment drawers per post
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, InfluNetworkComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loadingCommentsId, setLoadingCommentsId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const postRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const isAdmin = user.role === 'super_admin' || user.role === 'admin';
  const hasInfluAccess = isAdmin || Boolean(user.canPublishToInflu);

  useEffect(() => {
    if (!focusedPostId) return;
    const el = postRefs.current[focusedPostId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const t = setTimeout(() => onClearFocusedPost(), 3500);
    return () => clearTimeout(t);
  }, [focusedPostId, posts, onClearFocusedPost]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingMedia(true);
    setError(null);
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
        } else if (isAdmin && (firstKind === 'document' || firstKind === 'archive' || firstKind === 'audio')) {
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
    setPublishing(true);
    setError(null);
    setNotice(null);
    try {
      const { post } = await api.publishToInfluNetwork({
        title: title.trim(),
        content: content.trim(),
        mediaUrls,
        attachments,
        contentType,
        category,
      });
      setTitle('');
      setContent('');
      setMediaUrls([]);
      setAttachments([]);
      setContentType('text');
      setNotice(
        `Pibliye sou Rezo INFLU! Lyen Piblik: ${post.publicUrl || `/p/${post.id}`}`
      );
      await onRefreshFeed();
    } catch (err: any) {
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
      setError(err?.message || 'Erè pandan repartager.');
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
    try {
      const { comment } = await api.commentInfluNetworkPost(postId, {
        authorName: user.displayName,
        commentText: text,
      });
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), comment],
      }));
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      await onRefreshFeed();
    } catch (err: any) {
      setError(err?.message || 'Pa kapab voye kòmantè a.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Public Google SEO Feed Summary */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-indigo-500" />
              <span>Rezo INFLU & Akèy Piblik</span>
            </h2>
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-[11px] font-semibold">
              Vizib sou Rezo Piblik & Rechèch Google
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-mono text-slate-500 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-indigo-500" />
              <span>{subscriberCount} Abòne INFLU</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-emerald-500" />
              <span>{uniqueVisitorsCount} Vizitè Piblik Retni</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onRefreshFeed()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Aktyalize</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenMonetization}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20"
            >
              <span>Monetizasyon & Revni</span>
            </button>
          )}
          <a
            href="/feed"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
          >
            <span>Louvri Akèy Piblik la</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Super Admin Featured Publication Spotlight */}
      {featuredAdminPost && (
        <div className="bg-gradient-to-br from-indigo-950/80 via-[#131A26] to-slate-900 border border-indigo-500/40 rounded-xl p-5 text-white space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Crown className="w-4 h-4" />
              <span>Piblikasyon Ofisyèl Super Admin · Akèy Google Piblik</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleFollow(featuredAdminPost.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  isSubscribed
                    ? 'bg-emerald-600 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isSubscribed ? 'Abòne ak INFLU ✓' : 'Abòne ak INFLU'}</span>
              </button>
              <a
                href={`/p/${encodeURIComponent(featuredAdminPost.id)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white"
              >
                <span>Ouvri Paj Piblik la</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <h3 className="text-base font-bold text-white">
            {featuredAdminPost.title || 'Anons Ofisyèl INFLU Network'}
          </h3>
          <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
            {featuredAdminPost.content}
          </p>
          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-300 pt-1">
            <span>{featuredAdminPost.viewsCount} Vi</span>
            <span>{featuredAdminPost.likesCount} Likes</span>
            <span>{featuredAdminPost.resharesCount} Repartages</span>
            <span>{featuredAdminPost.sharesCount} Shares</span>
            {isAdmin && (
              <span className="text-emerald-300 font-semibold">
                Revni: {featuredAdminPost.revenueHtg.toLocaleString()} HTG (${featuredAdminPost.revenueUsd.toFixed(2)} USD)
              </span>
            )}
          </div>
        </div>
      )}

      {/* Access Gate: Publish Box for Super Admin / Approved Users vs Admission Request Button for Regular Users */}
      {hasInfluAccess ? (
        <form
          onSubmit={handlePublishPost}
          className="bg-white dark:bg-[#131A26] border border-indigo-500/30 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <span>Pibliye Dirèkteman sou Rezo INFLU (Akèy Piblik Google)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.role === 'super_admin'
                  ? 'Kòm Super Admin, piblikasyon ou yo parèt anlè sou akèy Google piblik la.'
                  : 'Admisyon aktif: Admin nan ba ou aksè pou w pibliye konteni ou sou Rezo INFLU.'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-[11px] font-semibold">
              Aksè Otorize
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Tit Piblikasyon
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Nouvo Live / Videyo / Dokiman sou INFLU..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Tip Konteni
                </label>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as InfluContentType)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="text">Tèks</option>
                  <option value="photo">Foto (Tout Kalite)</option>
                  <option value="video">Videyo (Limit 02:00:00)</option>
                  <option value="live">Live</option>
                  {isAdmin && <option value="document">Dokiman (PDF/Word/Excel...)</option>}
                  {isAdmin && <option value="archive">ZIP / Achiv</option>}
                  {isAdmin && <option value="audio">Odyo</option>}
                  {isAdmin && <option value="mixed">Melanje (Tout Kalite)</option>}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PostContentCategory)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                >
                  {CONTENT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Ekri mesaj oswa deskripsyon konteni ou vle pibliye sou Rezo INFLU ak sou akèy piblik la..."
            className="w-full px-3.5 py-2.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white resize-y"
          />

          {attachments.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Fichye & Medya ki Tache ({attachments.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {attachments.map((att, idx) => (
                  <div
                    key={`${att.url}-${idx}`}
                    className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-200 dark:bg-slate-800 flex items-center justify-center">
                        {att.kind === 'photo' ? (
                          <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                        ) : att.kind === 'video' ? (
                          <Film className="w-4 h-4 text-indigo-400" />
                        ) : att.kind === 'archive' ? (
                          <FileArchive className="w-4 h-4 text-amber-400" />
                        ) : att.kind === 'audio' ? (
                          <Music className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <FileText className="w-4 h-4 text-sky-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                          {att.name}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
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
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept={
                  isAdmin
                    ? '*/*'
                    : 'image/*,video/*'
                }
                multiple
                className="hidden"
                onChange={(e) => handleUploadFiles(e.target.files)}
              />
              <button
                type="button"
                disabled={uploadingMedia}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isAdmin ? (
                  <Paperclip className="w-3.5 h-3.5 text-indigo-500" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5 text-indigo-500" />
                )}
                <span>
                  {uploadingMedia
                    ? 'Ap chaje fichye...'
                    : isAdmin
                      ? 'Ajoute Tout Kalite Fichye (Foto, Videyo 02:00:00, Dokiman, ZIP...)'
                      : 'Ajoute Foto oswa Videyo (Max 02:00:00)'}
                </span>
              </button>
            </div>

            <button
              type="submit"
              disabled={
                publishing ||
                uploadingMedia ||
                (!content.trim() && mediaUrls.length === 0 && attachments.length === 0)
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{publishing ? 'Ap pibliye...' : 'Pibliye sou Rezo INFLU'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white dark:bg-[#131A26] border border-amber-500/30 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Mande Admisyon pou Pibliye sou Rezo INFLU
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Piblikasyon dirèk sou Rezo INFLU rezève pou Super Admin nan ak itilizatè li apwouve yo. Ekri rezon ou pou Admin nan ka verifye epi louvri aksè a pou ou.
                </p>
              </div>
            </div>

            {user.influAdmissionStatus === 'pending' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs font-semibold">
                <Clock className="w-3.5 h-3.5" />
                <span>Demand Annatant</span>
              </span>
            )}
            {user.influAdmissionStatus === 'rejected' && (
              <span className="px-2.5 py-1 rounded bg-red-500/15 border border-red-500/30 text-red-500 text-xs font-semibold">
                Refize (Ou ka re-mande)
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
                className="flex-1 px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={requestingAdmission || !admissionNote.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {requestingAdmission
                    ? 'Ap voye...'
                    : 'Mande Admisyon pou Pibliye sou INFLU'}
                </span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Feed Posts */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Fil Piblikasyon Rezo INFLU ({posts.length})
          </h3>
        </div>

        {posts.length === 0 ? (
          <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Poko gen piblikasyon sou Rezo INFLU pou kounye a.
          </div>
        ) : (
          posts.map((post) => {
            const isFocused = focusedPostId === post.id;
            const commentsOpen = openCommentsPostId === post.id;
            const postComments = commentsMap[post.id] || [];
            const publicUrl = `${window.location.origin}/p/${encodeURIComponent(post.id)}`;
            return (
              <div
                key={post.id}
                ref={(el) => {
                  postRefs.current[post.id] = el;
                }}
                className={`bg-white dark:bg-[#131A26] rounded-xl border p-5 space-y-3.5 transition-all ${
                  isFocused
                    ? 'border-amber-500 ring-2 ring-amber-500/40'
                    : post.isFeaturedAdmin
                      ? 'border-indigo-500/40'
                      : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-indigo-600/20 flex items-center justify-center text-xs font-bold text-indigo-400">
                      {post.authorAvatar ? (
                        <MediaThumb src={post.authorAvatar} alt={post.authorName} />
                      ) : (
                        post.authorName.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {post.authorName}
                        </span>
                        {post.isFeaturedAdmin && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-semibold">
                            <Crown className="w-3 h-3" />
                            <span>Super Admin</span>
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-mono uppercase">
                          {post.contentType}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {post.authorHandle} · {new Date(post.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isAdmin && (
                      <span className="px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-300">
                        {post.revenueHtg.toLocaleString()} HTG (${post.revenueUsd.toFixed(2)})
                      </span>
                    )}
                    <a
                      href={`/p/${encodeURIComponent(post.id)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-500"
                      title={publicUrl}
                    >
                      <span>Ouvri Paj Piblik</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {post.title && (
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {post.title}
                  </h4>
                )}
                {post.content && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {post.content}
                  </p>
                )}

                {post.attachments && post.attachments.length > 0 && (
                  <div className="space-y-2.5">
                    {post.attachments
                      .filter((att) => att.kind === 'photo' || att.kind === 'video')
                      .map((att, idx) => (
                        <div
                          key={`${post.id}-att-mv-${idx}`}
                          className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-black/20"
                        >
                          {att.kind === 'video' ? (
                            <div>
                              <video
                                src={att.url}
                                controls
                                preload="metadata"
                                playsInline
                                className="w-full max-h-96 bg-black"
                              />
                              <div className="px-3 py-1.5 bg-slate-50 dark:bg-[#0B0F17] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="truncate">{att.name}</span>
                                <span className="font-mono shrink-0">
                                  {att.durationSeconds ? `${formatDurationHms(att.durationSeconds)} · ` : ''}
                                  {formatFileSize(att.sizeBytes)}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <img
                              src={att.url}
                              alt={att.name || post.title || 'Foto INFLU'}
                              className="w-full max-h-80 object-cover"
                            />
                          )}
                        </div>
                      ))}

                    {post.attachments
                      .filter((att) => att.kind === 'audio')
                      .map((att, idx) => (
                        <div
                          key={`${post.id}-att-aud-${idx}`}
                          className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200">
                            <span className="font-medium truncate">🎵 {att.name}</span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {formatFileSize(att.sizeBytes)}
                            </span>
                          </div>
                          <audio src={att.url} controls className="w-full" />
                        </div>
                      ))}

                    {post.attachments
                      .filter((att) => att.kind === 'document' || att.kind === 'archive' || att.kind === 'other')
                      .map((att, idx) => (
                        <a
                          key={`${post.id}-att-doc-${idx}`}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          download
                          className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {att.kind === 'archive' ? (
                              <FileArchive className="w-5 h-5 text-amber-500 shrink-0" />
                            ) : (
                              <FileText className="w-5 h-5 text-indigo-500 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {att.name}
                              </div>
                              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                {att.kind === 'archive' ? 'ZIP / ACHIV' : 'DOKIMAN'}
                                {att.sizeBytes ? ` · ${formatFileSize(att.sizeBytes)}` : ''}
                              </div>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 text-white text-[11px] font-semibold shrink-0">
                            <Download className="w-3 h-3" />
                            <span>Telechaje</span>
                          </span>
                        </a>
                      ))}
                  </div>
                )}

                {(!post.attachments || post.attachments.length === 0) && post.mediaUrls.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {post.mediaUrls.map((url, idx) => (
                      <div
                        key={`${post.id}-media-${idx}`}
                        className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 max-h-64 bg-slate-100 dark:bg-slate-900"
                      >
                        <MediaThumb src={url} alt={post.title || `Post media ${idx + 1}`} />
                      </div>
                    ))}
                  </div>
                )}

                {/* Engagement Bar */}
                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyPostId === post.id}
                      onClick={() => handleToggleLike(post.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        post.likedByMe
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-current' : ''}`} />
                      <span>Liké ({post.likesCount})</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyPostId === post.id}
                      onClick={() => handleToggleReshare(post.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        post.resharedByMe
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Repeat2 className="w-3.5 h-3.5" />
                      <span>Repartager ({post.resharesCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleComments(post.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-sky-500" />
                      <span>Kòmantè ({post.commentsCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShareLink(post)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {copiedId === post.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-500">Lyen Kopye!</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Partager ({post.sharesCount})</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span>{post.viewsCount} Vi</span>
                    <span>{post.uniqueVisitorsCount} Vizitè</span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(publicUrl)}
                      className="inline-flex items-center gap-1 text-indigo-500 hover:underline"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Kopye Lyen</span>
                    </button>
                  </div>
                </div>

                {/* Inline Comments Thread */}
                {commentsOpen && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    {loadingCommentsId === post.id ? (
                      <div className="text-xs text-slate-400">Chajman kòmantè yo...</div>
                    ) : postComments.length === 0 ? (
                      <div className="text-xs text-slate-400">
                        Poko gen kòmantè. Kòmanse konvèsasyon an!
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {postComments.map((c) => (
                          <div
                            key={c.id}
                            className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 mb-0.5">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {c.authorName}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                {new Date(c.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                              {c.commentText}
                            </p>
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
                        placeholder="Ekri yon kòmantè sou piblikasyon sa a..."
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSubmitComment(post.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                      >
                        Voye
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
