import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  ExternalLink,
  FileText,
  Film,
  Globe,
  Hash,
  ImagePlus,
  Loader2,
  Lock,
  Newspaper,
  Radio,
  Rocket,
  Save,
  Send,
  Smile,
  Sparkles,
  Tag,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { TranslationDict } from '../i18n';
import { api, PublishResultItem } from '../lib/api';
import {
  ConnectedAccount,
  CONTENT_CATEGORIES,
  CreditPricingConfig,
  CustomNetworkDefinition,
  PostContentCategory,
  PostFormat,
  PostRecord,
  PromotionCampaignRecord,
  SocialPlatform,
  SubscriptionPlanId,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import { resolveChannelUrl } from '../utils/channelUrl';
import {
  canPromoteOnInfluOrFeed,
  canUseLiveAndPromote,
  ComposerContentMode,
  CONTENT_MODE_META,
  getAllAvailablePlatforms,
  getCompatiblePlatformsForMode,
  getPlatformSpecSafe,
  getUserAllowedPlatforms,
  isChristmasPlanActive,
} from '../utils/planAccess';
import { LiveStudio } from './LiveStudio';
import { MediaThumb } from './MediaThumb';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';
import { PostPreviews } from './PostPreviews';
import type { WorkspaceStatusMode } from './UserDashboard';

interface PostComposerProps {
  accounts: ConnectedAccount[];
  user: UserProfile;
  t: TranslationDict;
  customNetworks?: CustomNetworkDefinition[];
  disabledPlatforms?: SocialPlatform[];
  workspaceStatus?: WorkspaceStatusMode;
  creditsBalance?: number;
  creditPricing?: CreditPricingConfig | null;
  onCreditsBalanceChange?: (newBalance: number) => void;
  onOpenCreditTopup?: () => void;
  onNavigateFeed?: () => void;
  draftToLoad: PostRecord | null;
  onClearDraftLoad: () => void;
  onPostCreated: (post: PostRecord) => void;
  onPromotionCreated?: (campaign: PromotionCampaignRecord) => void;
  onNavigateAccounts: () => void;
  onOpenPlanModal?: (highlight?: Exclude<SubscriptionPlanId, 'none'>) => void;
  onUserUpdated?: (user: UserProfile) => void;
  onInfluPublished?: () => void;
}

const QUICK_EMOJIS = ['🎬', '📸', '🔥', '🚀', '✨', '💡', '🎙️', '⚡', '👏', '🙌', '💯', '👀'];

export const PostComposer: React.FC<PostComposerProps> = ({
  accounts,
  user,
  t,
  customNetworks = [],
  disabledPlatforms = [],
  workspaceStatus = 'creator',
  creditsBalance = 0,
  creditPricing,
  onCreditsBalanceChange,
  onOpenCreditTopup,
  onNavigateFeed,
  draftToLoad,
  onClearDraftLoad,
  onPostCreated,
  onPromotionCreated,
  onNavigateAccounts,
  onOpenPlanModal,
  onUserUpdated,
  onInfluPublished,
}) => {
  const initialMode: ComposerContentMode =
    draftToLoad?.format === 'live'
      ? 'live'
      : draftToLoad?.format === 'video'
        ? 'video'
        : draftToLoad && draftToLoad.mediaUrls.length === 0
          ? 'text_only'
          : 'photo';

  const [contentMode, setContentMode] = useState<ComposerContentMode>(initialMode);
  const [contentCategory, setContentCategory] = useState<PostContentCategory>(
    draftToLoad?.contentCategory || 'general'
  );
  const format: PostFormat =
    contentMode === 'live' ? 'live' : contentMode === 'video' ? 'video' : 'text_image';

  const isVisitor = workspaceStatus === 'visitor';
  const isSuperAdmin = user.role === 'super_admin';
  const isAdminUser = user.role === 'super_admin' || user.role === 'admin';
  const networksLockedForChristmas = !isAdminUser;
  const christmasActive = isChristmasPlanActive(user);
  const canAutoPromote = canUseLiveAndPromote(user) || canPromoteOnInfluOrFeed(user);
  const roleCosts =
    user.role === 'admin' ? creditPricing?.otherAdminCosts : creditPricing?.creatorCosts;
  const basePublishCost = roleCosts?.publishPost ?? 3;
  const influCost = roleCosts?.publishInflu ?? 3;
  const promoCost = roleCosts?.autoPromote ?? 4;
  const [autoPromote, setAutoPromote] = useState<boolean>(canAutoPromote);
  const hasInfluAccess =
    isAdminUser || Boolean(user.canPublishToInflu) || christmasActive;
  const [publishToInflu, setPublishToInflu] = useState<boolean>(
    isAdminUser || christmasActive
  );
  const [requestingAdmission, setRequestingAdmission] = useState(false);
  const [admissionReason, setAdmissionReason] = useState('');
  const [admissionNotice, setAdmissionNotice] = useState<string | null>(null);
  const [publicFeedShareUrls, setPublicFeedShareUrls] = useState<{
    facebookFeed: string;
    xFeed: string;
    linkedinFeed: string;
    whatsapp: string;
  } | null>(null);
  const [publishedInfluUrl, setPublishedInfluUrl] = useState<string | null>(null);

  React.useEffect(() => {
    setAutoPromote(canAutoPromote);
  }, [canAutoPromote]);

  React.useEffect(() => {
    if (christmasActive || isAdminUser) {
      setPublishToInflu(true);
    }
  }, [christmasActive, isAdminUser]);

  const allAvailablePlatforms = useMemo(
    () => getAllAvailablePlatforms(customNetworks),
    [customNetworks]
  );

  const allowedPlatforms = useMemo(
    () => getUserAllowedPlatforms(user, disabledPlatforms, customNetworks),
    [user, disabledPlatforms, customNetworks]
  );

  const compatiblePlatforms = useMemo(
    () => getCompatiblePlatformsForMode(contentMode, customNetworks),
    [contentMode, customNetworks]
  );

  const eligiblePlatforms = useMemo(
    () =>
      accounts
        .filter(
          (a) =>
            a.connected &&
            a.bridgeEnabled &&
            compatiblePlatforms.includes(a.platform) &&
            allowedPlatforms.includes(a.platform)
        )
        .map((a) => a.platform),
    [accounts, compatiblePlatforms, allowedPlatforms]
  );

  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>(() =>
    eligiblePlatforms
  );

  React.useEffect(() => {
    setSelectedPlatforms((prev) => {
      const kept = prev.filter((p) => eligiblePlatforms.includes(p));
      return kept.length > 0 ? kept : eligiblePlatforms;
    });
  }, [eligiblePlatforms]);

  const [title, setTitle] = useState(draftToLoad?.title || '');
  const [content, setContent] = useState(draftToLoad?.content || '');
  const [mediaUrls, setMediaUrls] = useState<string[]>(draftToLoad?.mediaUrls || []);
  const [aspectRatio, setAspectRatio] = useState<string>(draftToLoad?.aspectRatio || 'original');
  const [thumbnailUrl, setThumbnailUrl] = useState<string>(draftToLoad?.thumbnailUrl || '');
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState<string>('');

  // UI popovers & state
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showSchedulePopover, setShowSchedulePopover] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [scheduledTime, setScheduledTime] = useState('10:00');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [loadingHashtags, setLoadingHashtags] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Publishing Progress Modal State
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishPhase, setPublishPhase] = useState<'uploading' | 'done'>('uploading');
  const [publishedPromotion, setPublishedPromotion] = useState<PromotionCampaignRecord | null>(null);
  const [platformProgress, setPlatformProgress] = useState<
    Record<
      string,
      {
        status: 'uploading' | 'published' | 'failed';
        mode?: 'live_api' | 'sandbox';
        detail?: string;
        url?: string;
        channelUrl?: string;
      }
    >
  >({});

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const thumbInputRef = useRef<HTMLInputElement | null>(null);

  // Sync if draftToLoad changes
  React.useEffect(() => {
    if (!draftToLoad) return;
    const nextMode: ComposerContentMode =
      draftToLoad.format === 'live'
        ? 'live'
        : draftToLoad.format === 'video'
          ? 'video'
          : draftToLoad.mediaUrls.length === 0
            ? 'text_only'
            : 'photo';
    setContentMode(nextMode);
    setContentCategory(draftToLoad.contentCategory || 'general');
    setTitle(draftToLoad.title);
    setContent(draftToLoad.content);
    setMediaUrls(draftToLoad.mediaUrls);
    setAspectRatio(draftToLoad.aspectRatio || 'original');
    setThumbnailUrl(draftToLoad.thumbnailUrl || '');
    const nextCompat = getCompatiblePlatformsForMode(nextMode, customNetworks);
    const draftPlatforms = draftToLoad.platforms
      .map((p) => p.platform)
      .filter((p) => nextCompat.includes(p) && allowedPlatforms.includes(p));
    if (draftPlatforms.length > 0) setSelectedPlatforms(draftPlatforms);
    onClearDraftLoad();
  }, [draftToLoad, allowedPlatforms, customNetworks, onClearDraftLoad]);

  const togglePlatform = (platform: SocialPlatform) => {
    if (networksLockedForChristmas) return;
    if (!allowedPlatforms.includes(platform)) {
      onOpenPlanModal?.(user.subscriptionPlan === 'starter_500' ? 'pro_1000' : 'starter_500');
      return;
    }
    if (!eligiblePlatforms.includes(platform)) return;
    setSelectedPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleSelectAll = () => {
    if (networksLockedForChristmas) return;
    if (selectedPlatforms.length === eligiblePlatforms.length) {
      setSelectedPlatforms([]);
    } else {
      setSelectedPlatforms([...eligiblePlatforms]);
    }
  };

  const handleImageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setUploadingImage(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, 4)) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          throw new Error('Only JPEG, PNG, and WebP images are supported.');
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(file);
        });
        const res = await api.uploadImage(dataUrl);
        uploaded.push(res.url);
      }
      setMediaUrls((prev) => [...prev, ...uploaded].slice(0, 4));
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleThumbnailUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    try {
      const file = files[0];
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read thumbnail.'));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadImage(dataUrl);
      setThumbnailUrl(res.url);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleVideoFile = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setVideoFileName(file.name);
    const objUrl = URL.createObjectURL(file);
    setVideoPreviewUrl(objUrl);
    if (!title) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
    }
  };

  const handleGenerateHashtags = async () => {
    setLoadingHashtags(true);
    setErrorMsg(null);
    try {
      const { hashtags } = await api.generateHashtags(content || title || 'creator studio setup');
      const existing = new Set(content.split(/\s+/));
      const fresh = hashtags.filter((t) => !existing.has(t));
      if (fresh.length > 0) {
        setContent((prev) => `${prev.trim()}${prev.trim() ? '\n\n' : ''}${fresh.join(' ')}`);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoadingHashtags(false);
    }
  };

  const handleSubmit = async (action: 'publish' | 'schedule' | 'draft') => {
    setErrorMsg(null);
    if (isVisitor) {
      setErrorMsg('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou pibliye oswa sove.');
      return;
    }
    const activeTargets = networksLockedForChristmas
      ? []
      : selectedPlatforms.filter((p) => eligiblePlatforms.includes(p));
    const willPublishToInflu = hasInfluAccess && publishToInflu && action === 'publish';

    if (networksLockedForChristmas && action !== 'draft' && !willPublishToInflu) {
      setErrorMsg(
        'Bouton rezo dirèk yo fèmen nan Mòd Nwèl la. Aktive "Pibliye sou Rezo INFLU" anba a oswa sove bouyon — tout sèvis yo ap disponib biento.'
      );
      return;
    }

    if (allowedPlatforms.length === 0 && action !== 'draft' && !willPublishToInflu) {
      onOpenPlanModal?.('christmas_apk');
      setErrorMsg(
        `Debloke Plan Nwèl Gratis ($0.00 USD) lè w pataje APK a oswa chwazi ${formatMultiCurrency(1000).gdesText} / ${formatMultiCurrency(2000).gdesText} anvan ou pibliye.`
      );
      return;
    }

    if (action !== 'draft' && activeTargets.length === 0 && !willPublishToInflu) {
      setErrorMsg('Chwazi omwen yon rezo sosyal konekte oswa aktive Rezo INFLU.');
      return;
    }
    if (!content.trim() && mediaUrls.length === 0 && !videoPreviewUrl && action !== 'draft') {
      setErrorMsg('Write a caption or attach media before publishing.');
      return;
    }

    let scheduledIso: string | null = null;
    if (action === 'schedule') {
      scheduledIso = new Date(`${scheduledDate}T${scheduledTime}`).toISOString();
      setShowSchedulePopover(false);
    }

    if (action === 'publish') {
      const initialProgress: Record<
        string,
        {
          status: 'uploading' | 'published' | 'failed';
          detail?: string;
          url?: string;
          channelUrl?: string;
        }
      > = {};
      for (const p of activeTargets) {
        const acc = accounts.find((a) => a.platform === p);
        initialProgress[p] = {
          status: 'uploading',
          detail: 'Distributing payload...',
          channelUrl: resolveChannelUrl(p, acc),
        };
      }
      setPublishedPromotion(null);
      setPublicFeedShareUrls(null);
      setPublishedInfluUrl(null);
      setPlatformProgress(initialProgress);
      setPublishPhase('uploading');
      setPublishModalOpen(true);
    }

    try {
      const effectiveMedia =
        contentMode === 'text_only'
          ? []
          : contentMode === 'video' && mediaUrls.length === 0 && thumbnailUrl
            ? [thumbnailUrl]
            : mediaUrls;

      const {
        post,
        results,
        promotionCampaign,
        influNetworkPost,
        influMagneticUrl,
        publicFeedShareUrls: feedShareUrls,
        creditsBalance: nextCredits,
      } = await api.createPost({
        format,
        contentMode,
        contentCategory,
        autoPromote: action === 'publish' && canAutoPromote && autoPromote,
        publishToInflu: willPublishToInflu,
        title,
        content,
        mediaUrls: effectiveMedia,
        aspectRatio,
        thumbnailUrl: contentMode === 'text_only' ? '' : thumbnailUrl,
        action,
        scheduledFor: scheduledIso,
        platforms: activeTargets,
      });

      if (promotionCampaign) {
        setPublishedPromotion(promotionCampaign);
        onPromotionCreated?.(promotionCampaign);
      }

      if (feedShareUrls) {
        setPublicFeedShareUrls(feedShareUrls);
      }
      if (influMagneticUrl) {
        setPublishedInfluUrl(influMagneticUrl);
      }

      if (influNetworkPost) {
        onInfluPublished?.();
      }

      if (action === 'publish') {
        const nextProgress: Record<
          string,
          {
            status: 'uploading' | 'published' | 'failed';
            mode?: 'live_api' | 'sandbox';
            detail?: string;
            url?: string;
            channelUrl?: string;
          }
        > = {};
        results.forEach((r: PublishResultItem) => {
          const acc = accounts.find((a) => a.platform === r.platform);
          const fallbackChannel = resolveChannelUrl(r.platform, acc);
          nextProgress[r.platform] = {
            status: r.status,
            mode: r.mode,
            detail: r.detail,
            url: r.mode === 'live_api' ? r.externalUrl || r.channelUrl || fallbackChannel : fallbackChannel,
            channelUrl: r.channelUrl || fallbackChannel,
          };
        });
        setPlatformProgress(nextProgress);
        setPublishPhase('done');
      }

      if (typeof nextCredits === 'number') {
        onCreditsBalanceChange?.(nextCredits);
      }

      onPostCreated(post);

      if (action !== 'publish') {
        setContent('');
        setTitle('');
        setMediaUrls([]);
        setThumbnailUrl('');
        setVideoPreviewUrl(null);
        setVideoFileName('');
      }
    } catch (err: any) {
      if (action === 'publish') {
        setPublishModalOpen(false);
      }
      if (typeof err?.balanceCredits === 'number') {
        onCreditsBalanceChange?.(err.balanceCredits);
      }
      setErrorMsg(err.message);
    }
  };

  const handleRequestInfluAdmission = async () => {
    const reason = admissionReason.trim();
    if (!reason) {
      setErrorMsg('Tanpri ekri rezon ki fè ou vle pibliye sou Rezo INFLU anvan ou voye demand lan.');
      return;
    }
    setRequestingAdmission(true);
    setErrorMsg(null);
    try {
      const res = await api.requestInfluAdmission(reason);
      onUserUpdated?.(res.user);
      setAdmissionReason('');
      setAdmissionNotice('Demand admisyon pou pibliye sou INFLU voye bay Super Admin!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Pa kapab voye demand admisyon an.');
    } finally {
      setRequestingAdmission(false);
    }
  };

  const activeSelected = networksLockedForChristmas
    ? []
    : selectedPlatforms.filter((p) => eligiblePlatforms.includes(p));
  const xSelected = activeSelected.includes('x');
  const xOverLimit = xSelected && content.length > 280;
  const visibleAccounts = accounts.filter((a) => compatiblePlatforms.includes(a.platform));
  const hiddenCount = Math.max(0, allAvailablePlatforms.length - visibleAccounts.length);
  const publishActionCost =
    (activeSelected.length > 0 ? basePublishCost : influCost) +
    (canAutoPromote && autoPromote ? promoCost : 0);
  const scheduleActionCost = basePublishCost;
  const insufficientForPublish = !isSuperAdmin && creditsBalance < publishActionCost;
  const insufficientForSchedule = !isSuperAdmin && creditsBalance < scheduleActionCost;

  return (
    <div className="space-y-6">
      {/* Credit Wallet Gate Banner for Creators & Other Admins */}
      {!isSuperAdmin && (
        <div
          className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            insufficientForPublish
              ? 'bg-rose-500/10 border-rose-500/35 text-rose-700 dark:text-rose-200'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start gap-2.5 text-xs">
            <Coins className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">
                Bous Kredi: <span className="font-mono">{creditsBalance} Kredi</span> · Piblikasyon sa a koute{' '}
                <span className="font-mono">{publishActionCost} Kredi</span>
              </div>
              <p className="text-[11px] opacity-90">
                {insufficientForPublish
                  ? `Ou pa gen kredi ase pou pibliye kounye a — ou ka sove bouyon oswa gade fil aktyalite a sèlman. (${creditPricing?.packPriceHtg ?? 50} Gdes = ${creditPricing?.packCredits ?? 10} Kredi)`
                  : `${creditPricing?.packPriceHtg ?? 50} Gdes = ${creditPricing?.packCredits ?? 10} Kredi (${basePublishCost > 0 ? Math.floor((creditPricing?.packCredits ?? 10) / basePublishCost) : 3} piblikasyon).`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onNavigateFeed && (
              <button
                type="button"
                onClick={onNavigateFeed}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-[#0B0F17] text-slate-800 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Newspaper className="w-3.5 h-3.5 text-indigo-500" />
                <span>Gade Fil Aktyalite</span>
              </button>
            )}
            {onOpenCreditTopup && (
              <button
                type="button"
                onClick={onOpenCreditTopup}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Rechaje Kredi</span>
              </button>
            )}
          </div>
        </div>
      )}
      {/* Plan Warning Banner if user has no active plan */}
      {allowedPlatforms.length === 0 && !christmasActive && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs text-amber-700 dark:text-amber-300">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 shrink-0" />
              <span>
                Pataje APK a pou <strong>Plan Nwèl Gratis ($0.00 USD)</strong> (Rezo INFLU + Google + Fil Aktyalite), oswa chwazi <strong>1,000 Gdes ($1.43 USD)</strong> / <strong>2,000 Gdes ($2.86 USD)</strong>.
              </span>
            </div>
            <div className="text-[11px] font-mono opacity-80 pl-6">{CURRENCY_CONVERSION_NOTE}</div>
          </div>
          {onOpenPlanModal && (
            <button
              type="button"
              onClick={() => onOpenPlanModal('christmas_apk')}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              Plan Nwèl Gratis / Plan yo
            </button>
          )}
        </div>
      )}

      {christmasActive && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>
              <strong>Plan Nwèl Desanm Aktif ($0.00 USD):</strong> Piblikasyon ou yo ap parèt sou Rezo INFLU, Google ak fil aktyalite Facebook/rezo piblik yo. Bouton rezo dirèk yo fèmen nan Mòd Nwèl — tout sèvis yo ap disponib biento.
            </span>
          </div>
        </div>
      )}

      {/* Content Format Tabs & Category Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setContentMode('text_only')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              contentMode === 'text_only'
                ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{CONTENT_MODE_META.text_only.label}</span>
          </button>
          <button
            type="button"
            onClick={() => setContentMode('photo')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              contentMode === 'photo'
                ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{CONTENT_MODE_META.photo.label}</span>
          </button>
          <button
            type="button"
            onClick={() => setContentMode('video')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              contentMode === 'video'
                ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>{CONTENT_MODE_META.video.label}</span>
          </button>
          <button
            type="button"
            onClick={() => setContentMode('live')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              contentMode === 'live'
                ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {networksLockedForChristmas ? (
              <Lock className="w-3.5 h-3.5 text-rose-500" />
            ) : (
              <Radio className="w-3.5 h-3.5" />
            )}
            <span>
              {CONTENT_MODE_META.live.label}
              {networksLockedForChristmas ? ' (Biento)' : ''}
            </span>
          </button>
        </div>

        {/* Content Category Dropdown */}
        {contentMode !== 'live' && (
          <div className="flex items-center gap-2">
            <Tag className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <label htmlFor="post-category" className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Kategori:
            </label>
            <select
              id="post-category"
              value={contentCategory}
              onChange={(e) => setContentCategory(e.target.value as PostContentCategory)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A26] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {CONTENT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Content-Filtered Target Networks Bar */}
      {contentMode !== 'live' && (
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t.targetNetworks} · {CONTENT_MODE_META[contentMode].label}
                </h2>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  {visibleAccounts.length} rezo konpatib{hiddenCount > 0 ? ` (${hiddenCount} kache)` : ''}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {networksLockedForChristmas
                  ? 'Bouton rezo dirèk yo fèmen nan Mòd Nwèl · Tout sèvis yo ap disponib biento. Itilize Rezo INFLU anba a pou pibliye kounye a.'
                  : `${CONTENT_MODE_META[contentMode].description} — ${t.targetNetworksDesc}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={networksLockedForChristmas}
                onClick={handleSelectAll}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {activeSelected.length === eligiblePlatforms.length && eligiblePlatforms.length > 0
                  ? t.clearSelection
                  : t.selectAllConnected}
              </button>
              <button
                type="button"
                disabled={networksLockedForChristmas}
                onClick={onNavigateAccounts}
                className="px-3 py-1.5 text-xs font-medium rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {networksLockedForChristmas ? 'Fèmen · Mòd Nwèl' : t.connectMore}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {visibleAccounts.map((acc) => {
              const spec = getPlatformSpecSafe(acc.platform, customNetworks);
              const isPlanAllowed = allowedPlatforms.includes(acc.platform);
              const isLinked = !networksLockedForChristmas && acc.connected && acc.bridgeEnabled;
              const isSelected = !networksLockedForChristmas && activeSelected.includes(acc.platform);
              const isLockedByPlan = !networksLockedForChristmas && !isPlanAllowed;

              return (
                <button
                  key={acc.platform}
                  type="button"
                  disabled={networksLockedForChristmas || (!isLinked && !isLockedByPlan)}
                  onClick={() => togglePlatform(acc.platform)}
                  title={
                    networksLockedForChristmas
                      ? 'Fèmen nan Mòd Nwèl · Tout sèvis yo ap disponib biento'
                      : isLockedByPlan
                        ? `Plan Pro (2,000 Gdes · $2.86 USD) obligatwa pou ${spec.name}`
                        : undefined
                  }
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    networksLockedForChristmas
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                      : isLockedByPlan
                        ? 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer'
                        : !isLinked
                          ? 'border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                          : isSelected
                            ? 'border-indigo-500 bg-indigo-600/10 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1420] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <PlatformIcon
                    platform={acc.platform}
                    className={`w-3.5 h-3.5 ${
                      isLinked || isLockedByPlan ? getPlatformColorClass(acc.platform) : 'opacity-40'
                    }`}
                  />
                  <span>{spec.name}</span>
                  {networksLockedForChristmas ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-500">
                      <Lock className="w-3 h-3" />
                      <span>Fèmen · Biento</span>
                    </span>
                  ) : isLockedByPlan ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      <Lock className="w-3 h-3" />
                      <span>2,000 Gdes</span>
                    </span>
                  ) : isLinked ? (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {acc.accountHandle}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">Pa konekte</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Format Content */}
      {contentMode === 'live' ? (
        <LiveStudio
          accounts={accounts}
          user={user}
          t={t}
          customNetworks={customNetworks}
          disabledPlatforms={disabledPlatforms}
          workspaceStatus={workspaceStatus}
          onPromotionCreated={onPromotionCreated}
          onOpenPlanModal={onOpenPlanModal}
          onNavigateAccounts={onNavigateAccounts}
          onUserUpdated={onUserUpdated}
          onInfluPublished={onInfluPublished}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 7 Columns: Editor & Media Uploader */}
          <div className="xl:col-span-7 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
            {format === 'video' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t.videoTitleLabel}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 4K Studio Lighting Breakdown in 60 Seconds"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            {/* Caption Editor */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {format === 'video' ? t.videoCaption : t.postCaption}
                </label>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  {xSelected && (
                    <span
                      className={
                        xOverLimit
                          ? 'text-red-500 font-semibold flex items-center gap-1'
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {xOverLimit && <AlertTriangle className="w-3.5 h-3.5" />}
                      X: {content.length}/280
                    </span>
                  )}
                  <span className="text-slate-400 dark:text-slate-500">
                    {content.length} chars
                  </span>
                </div>
              </div>

              <textarea
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write once for all platforms... Use #hashtags or generate relevant tags below."
                className="w-full px-3.5 py-3 text-sm leading-relaxed rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
              />

              {/* Editor Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
                <div className="flex items-center gap-2 relative">
                  <button
                    type="button"
                    onClick={handleGenerateHashtags}
                    disabled={loadingHashtags}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    {loadingHashtags ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Hash className="w-3.5 h-3.5 text-indigo-500" />
                    )}
                    <span>{t.generateHashtags}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Smile className="w-3.5 h-3.5 text-amber-500" />
                    <span>{t.emoji}</span>
                  </button>

                  {showEmojiPicker && (
                    <div className="absolute left-0 top-10 z-20 p-2 bg-white dark:bg-[#192231] border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg grid grid-cols-6 gap-1">
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            setContent((prev) => `${prev}${emoji}`);
                            setShowEmojiPicker(false);
                          }}
                          className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-base"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Per-platform quick character health */}
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {activeSelected.slice(0, 4).map((p) => {
                    const spec = getPlatformSpecSafe(p, customNetworks);
                    const max = spec.maxChars;
                    const over = content.length > max;
                    return (
                      <span
                        key={p}
                        className={over ? 'text-red-500 font-semibold' : ''}
                      >
                        {spec.name.split(' ')[0]} {content.length}/{max}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Media Uploader */}
            {contentMode === 'text_only' ? (
              <div className="px-3.5 py-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
                <span>Mòd Tèks Sèlman aktif — piblikasyon sa a ap ale sou Facebook, X, ak LinkedIn.</span>
                <button
                  type="button"
                  onClick={() => setContentMode('photo')}
                  className="text-indigo-500 font-semibold hover:underline whitespace-nowrap"
                >
                  Ajoute Foto
                </button>
              </div>
            ) : format === 'text_image' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Images (up to 4)
                  </span>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-lg">
                    {(['original', '1:1', '4:5', '16:9'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => setAspectRatio(ratio)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                          aspectRatio === ratio
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {ratio === 'original' ? 'Original' : ratio}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleImageFiles(e.dataTransfer.files);
                  }}
                  onClick={() => imageInputRef.current?.click()}
                  className={`border border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-[#0B0F17]'
                  }`}
                >
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => handleImageFiles(e.target.files)}
                  />
                  <div className="flex flex-col items-center gap-1.5">
                    {uploadingImage ? (
                      <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                    ) : (
                      <Upload className="w-5 h-5 text-slate-400" />
                    )}
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      {uploadingImage
                        ? 'Uploading images...'
                        : 'Drag and drop JPEG, PNG, or WebP files, or click to browse'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Aspect ratio crop: {aspectRatio === 'original' ? 'Original 4:3' : aspectRatio}
                    </div>
                  </div>
                </div>

                {mediaUrls.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {mediaUrls.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 aspect-square bg-slate-100 dark:bg-slate-900"
                      >
                        <MediaThumb src={url} alt={`Upload ${idx + 1}`} />
                        <button
                          type="button"
                          onClick={() =>
                            setMediaUrls((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1.5 right-1.5 p-1 rounded-md bg-slate-900/80 text-white hover:bg-red-600 transition-colors"
                          title="Remove image"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Video File (MP4 / MOV / WebM)
                  </span>
                  <div
                    onClick={() => videoInputRef.current?.click()}
                    className="border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-xl p-5 text-center cursor-pointer bg-slate-50 dark:bg-[#0B0F17] transition-colors"
                  >
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => handleVideoFile(e.target.files)}
                    />
                    <Film className="w-5 h-5 text-indigo-500 mx-auto mb-1.5" />
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                      {videoFileName || 'Select video file'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Shorts, Reels, or 16:9 long-form
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Custom Thumbnail
                  </span>
                  <div
                    onClick={() => thumbInputRef.current?.click()}
                    className="border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-xl p-5 text-center cursor-pointer bg-slate-50 dark:bg-[#0B0F17] transition-colors"
                  >
                    <input
                      ref={thumbInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleThumbnailUpload(e.target.files)}
                    />
                    <ImagePlus className="w-5 h-5 text-slate-400 mx-auto mb-1.5" />
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                      {thumbnailUrl ? 'Thumbnail ready (click to replace)' : 'Upload cover thumbnail'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      1280×720 or 1080×1920 JPEG/PNG
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Auto-Promotion Control (Plan Nwèl Desanm / 2,000 Gdes / VIP Full Access) */}
            <div
              className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                canAutoPromote
                  ? 'border-indigo-500/30 bg-indigo-500/5'
                  : 'border-amber-500/30 bg-amber-500/5'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Rocket
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    canAutoPromote ? 'text-indigo-500' : 'text-amber-500'
                  }`}
                />
                <div className="text-xs">
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>Motè Pwomosyon Turbo · Pi Vit &amp; Pi Gran Pòte (+{promoCost} Kredi)</span>
                    {!canAutoPromote && <Lock className="w-3 h-3 text-amber-500" />}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {canAutoPromote
                      ? 'Pwopagasyon turbo sou Rezo INFLU (mete anlè 7 jou), Google SEO, Facebook, TikTok, Instagram, YouTube, X, LinkedIn ak alèt abòne an tan reyèl.'
                      : 'Debloke Plan Nwèl Gratis ($0.00) lè w pataje APK a oswa pase nan 2,000 Gdes ($2.86 USD) pou pwomosyon turbo.'}
                  </p>
                </div>
              </div>

              {canAutoPromote ? (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={autoPromote}
                    onChange={(e) => setAutoPromote(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>{autoPromote ? 'Aktive' : 'Dezaktive'}</span>
                </label>
              ) : (
                onOpenPlanModal && (
                  <button
                    type="button"
                    onClick={() => onOpenPlanModal('christmas_apk')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                  >
                    Debloke (Gratis APK / 2,000 Gdes)
                  </button>
                )
              )}
            </div>

            {/* Publish onto INFLU Social Network (Only unlocked once approved by Super Admin) */}
            <div
              className={`p-3.5 rounded-xl border space-y-3 ${
                hasInfluAccess
                  ? 'border-emerald-500/30 bg-emerald-500/5'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Globe
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      hasInfluAccess ? 'text-emerald-500' : 'text-slate-400'
                    }`}
                  />
                  <div className="text-xs">
                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Pibliye sou Rezo INFLU (Akèy Piblik Google)</span>
                      {!hasInfluAccess && <Lock className="w-3 h-3 text-amber-500" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {hasInfluAccess
                        ? user.role === 'super_admin'
                          ? 'Super Admin: Piblikasyon an ap ale dirèkteman sou akèy Google piblik la.'
                          : 'Admisyon aktif: Admin nan ba ou aksè pou pibliye sou Rezo INFLU.'
                        : user.influAdmissionStatus === 'pending'
                          ? 'Demand admisyon ou a annatant apwobasyon Super Admin INFLU.'
                          : 'Se sèlman Super Admin ki ka louvri aksè sa a. Eksplike rezon ou epi voye yon demand admisyon.'}
                    </p>
                  </div>
                </div>

                {hasInfluAccess ? (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={publishToInflu}
                      onChange={(e) => setPublishToInflu(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{publishToInflu ? 'Aktive' : 'Dezaktive'}</span>
                  </label>
                ) : user.influAdmissionStatus === 'pending' ? (
                  <span className="px-2.5 py-1 rounded bg-amber-500/15 text-amber-500 text-[11px] font-semibold shrink-0">
                    Annatant
                  </span>
                ) : null}
              </div>

              {!hasInfluAccess && user.influAdmissionStatus !== 'pending' && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={admissionReason}
                    onChange={(e) => setAdmissionReason(e.target.value)}
                    placeholder="Ekri rezon ki fè ou vle pibliye sou Rezo INFLU..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={requestingAdmission || !admissionReason.trim()}
                    onClick={handleRequestInfluAdmission}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                  >
                    {requestingAdmission ? 'Ap voye...' : 'Mande Admisyon INFLU'}
                  </button>
                </div>
              )}
            </div>

            {admissionNotice && (
              <div className="px-3.5 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400">
                {admissionNotice}
              </div>
            )}

            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
                {errorMsg}
              </div>
            )}

            {/* Publishing Actions Footer */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 relative">
              <button
                type="button"
                disabled={isVisitor}
                onClick={() => handleSubmit('draft')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{t.saveDraft}</span>
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <button
                    type="button"
                    disabled={isVisitor || insufficientForSchedule}
                    onClick={() => setShowSchedulePopover((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{t.schedulePost}</span>
                  </button>

                  {showSchedulePopover && (
                    <div className="absolute right-0 bottom-12 z-30 w-72 p-4 rounded-xl bg-white dark:bg-[#192231] border border-slate-200 dark:border-slate-700 shadow-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-indigo-500" />
                          {t.schedulePost}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowSchedulePopover(false)}
                          className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="space-y-2">
                        <input
                          type="date"
                          value={scheduledDate}
                          onChange={(e) => setScheduledDate(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        />
                        <input
                          type="time"
                          value={scheduledTime}
                          onChange={(e) => setScheduledTime(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={isVisitor || insufficientForSchedule}
                        onClick={() => handleSubmit('schedule')}
                        className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                      >
                        {t.schedulePost}
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isVisitor || insufficientForPublish}
                  onClick={() => handleSubmit('publish')}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {t.publishNow} ({activeSelected.length + (hasInfluAccess && publishToInflu ? 1 : 0)})
                    {!isSuperAdmin ? ` · ${publishActionCost} kr` : ''}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right 5 Columns: Real-Time Multi-Platform Preview */}
          <div className="xl:col-span-5">
            <PostPreviews
              selectedPlatforms={activeSelected}
              accounts={accounts}
              user={user}
              customNetworks={customNetworks}
              format={format}
              title={title}
              content={content}
              mediaUrls={mediaUrls}
              videoPreviewUrl={videoPreviewUrl}
              thumbnailUrl={thumbnailUrl}
              aspectRatio={aspectRatio}
            />
          </div>
        </div>
      )}

      {/* Real-Time Multi-Platform Publish Progress Modal */}
      {publishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {publishPhase === 'uploading'
                    ? 'Publishing Across Networks...'
                    : 'Cross-Posting Complete'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Distribiye konteni ou sou tout rezo yo an menm tan
                </p>
              </div>
              {publishPhase === 'done' && (
                <button
                  type="button"
                  onClick={() => {
                    setPublishModalOpen(false);
                    setContent('');
                    setTitle('');
                    setMediaUrls([]);
                    setThumbnailUrl('');
                    setVideoPreviewUrl(null);
                  }}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {Object.entries(platformProgress).map(([platformKey, info]) => {
                const platform = platformKey as SocialPlatform;
                const spec = getPlatformSpecSafe(platform, customNetworks);
                const acc = accounts.find((a) => a.platform === platform);
                const isLivePost = info.mode === 'live_api';
                const channelHref = info.channelUrl || resolveChannelUrl(platform, acc);
                const destinationUrl = isLivePost
                  ? info.url || channelHref
                  : channelHref;
                return (
                  <div
                    key={platform}
                    className="flex items-start justify-between gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800"
                  >
                    <a
                      href={destinationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-start gap-2.5 min-w-0 group flex-1"
                      title={
                        isLivePost
                          ? `View published post on ${spec.name}`
                          : `Open ${spec.name} profile`
                      }
                    >
                      <PlatformIcon
                        platform={platform}
                        className={`w-4 h-4 mt-0.5 shrink-0 ${getPlatformColorClass(platform)}`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-indigo-500 transition-colors flex items-center gap-1.5 flex-wrap">
                          <span>{spec.name}</span>
                          {acc?.accountHandle && (
                            <span className="font-normal text-slate-500 dark:text-slate-400 truncate">
                              ({acc.accountHandle})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                          {info.detail}
                        </div>
                      </div>
                    </a>

                    <div className="flex items-center gap-2 shrink-0">
                      {info.status === 'uploading' && (
                        <span className="inline-flex items-center gap-1 text-xs text-indigo-500 font-medium">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Uploading</span>
                        </span>
                      )}
                      {info.status === 'published' && (
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium ${
                              isLivePost
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-indigo-600 dark:text-indigo-400'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isLivePost ? 'Pibliye' : 'Anrejistre'}</span>
                          </span>
                          <a
                            href={destinationUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                            title={isLivePost ? 'Open published post' : 'Open your profile on this network'}
                          >
                            <span>{isLivePost ? 'View Post' : 'Open Profile'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                      {info.status === 'failed' && (
                        <span className="inline-flex items-center gap-1 text-xs text-red-500 font-medium">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Failed</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {publishPhase === 'done' && publishedPromotion && (
              <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/30 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2 font-semibold text-indigo-600 dark:text-indigo-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{publishedPromotion.headline}</span>
                  </span>
                  <span className="font-mono">
                    +{publishedPromotion.boostReach.toLocaleString()} Reach
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {publishedPromotion.promoCaption}
                </p>
              </div>
            )}

            {publishPhase === 'done' && (publishedInfluUrl || publicFeedShareUrls) && (
              <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Piblikasyon sou Rezo INFLU, Google & Fil Aktyalite Rezo Piblik</span>
                  </span>
                  {publishedInfluUrl && (
                    <a
                      href={publishedInfluUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-300 font-semibold hover:underline"
                    >
                      <span>Ouvri Paj Google SEO</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {publicFeedShareUrls && (
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={publicFeedShareUrls.facebookFeed}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold"
                    >
                      <span>Fil Aktyalite Facebook</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={publicFeedShareUrls.xFeed}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-semibold"
                    >
                      <span>Fil X / Twitter</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={publicFeedShareUrls.linkedinFeed}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-semibold"
                    >
                      <span>Fil LinkedIn</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={publicFeedShareUrls.whatsapp}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                    >
                      <span>WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {publishPhase === 'done' &&
              Object.values(platformProgress).some((p) => p.status === 'published' && p.mode !== 'live_api') && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300">
                  Piblikasyon an fèt sou Rezo INFLU, Google ak fil aktyalite piblik yo. Tout lòt sèvis rezo dirèk yo ap disponib biento apre Mòd Nwèl la.
                </div>
              )}

            {publishPhase === 'done' && (
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPublishModalOpen(false);
                    setContent('');
                    setTitle('');
                    setMediaUrls([]);
                    setThumbnailUrl('');
                    setVideoPreviewUrl(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
