import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Rocket,
  Send,
  Sliders,
  Snowflake,
  Sparkles,
  Square,
  Trash2,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import { TranslationDict } from '../i18n';
import { api } from '../lib/api';
import {
  ConnectedAccount,
  CreditPricingConfig,
  CustomNetworkDefinition,
  FacebookBroadcastErrorItem,
  FacebookEncoderSettingsResult,
  FacebookIngestStream,
  FacebookLiveVideo,
  LiveStreamSession,
  PromotionCampaignRecord,
  SocialPlatform,
  SubscriptionPlanId,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import { resolveChannelUrl } from '../utils/channelUrl';
import {
  canUseLiveAndPromote,
  getCompatiblePlatformsForMode,
  getPlatformSpecSafe,
  getUserAllowedPlatforms,
  isChristmasPlanActive,
} from '../utils/planAccess';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';
import type { WorkspaceStatusMode } from './UserDashboard';

interface LiveStudioProps {
  accounts: ConnectedAccount[];
  user: UserProfile;
  t?: TranslationDict;
  customNetworks?: CustomNetworkDefinition[];
  disabledPlatforms?: SocialPlatform[];
  workspaceStatus?: WorkspaceStatusMode;
  creditsBalance?: number;
  creditPricing?: CreditPricingConfig | null;
  onCreditsBalanceChange?: (newBalance: number) => void;
  onOpenCreditTopup?: () => void;
  onNavigateFeed?: () => void;
  onPromotionCreated?: (campaign: PromotionCampaignRecord) => void;
  onOpenPlanModal?: (highlight?: Exclude<SubscriptionPlanId, 'none'>) => void;
  onNavigateAccounts: () => void;
  onUserUpdated?: (user: UserProfile) => void;
  onInfluPublished?: () => void;
}

interface ChatMessage {
  id: string;
  platform: SocialPlatform | 'host';
  author: string;
  message: string;
  timestamp: string;
}

export const LiveStudio: React.FC<LiveStudioProps> = ({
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
  onPromotionCreated,
  onOpenPlanModal,
  onNavigateAccounts,
  onUserUpdated,
  onInfluPublished,
}) => {
  const isSuperAdmin = user.role === 'super_admin';
  const liveRoleCosts =
    user.role === 'admin' ? creditPricing?.otherAdminCosts : creditPricing?.creatorCosts;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const isVisitor = workspaceStatus === 'visitor';
  const canLiveAndPromote = canUseLiveAndPromote(user);
  const hasInfluAccess =
    user.role === 'super_admin' || Boolean(user.canPublishToInflu) || isChristmasPlanActive(user);
  const [publishToInflu, setPublishToInflu] = useState<boolean>(user.role === 'super_admin');
  const [requestingAdmission, setRequestingAdmission] = useState(false);
  const [admissionReason, setAdmissionReason] = useState('');
  const livePlatforms = getCompatiblePlatformsForMode('live', customNetworks);
  const allowedSet = new Set(getUserAllowedPlatforms(user, disabledPlatforms, customNetworks));
  const [session, setSession] = useState<LiveStreamSession | null>(null);
  const [title, setTitle] = useState('Creator Lighting & Multi-Cam Q&A');
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>(() =>
    livePlatforms.filter((p) => allowedSet.has(p))
  );
  const [autoPromoteLive, setAutoPromoteLive] = useState<boolean>(true);
  const [activePromo, setActivePromo] = useState<PromotionCampaignRecord | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [viewerCount, setViewerCount] = useState(0);

  // Media / WebRTC state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // RTMP key state
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'url' | 'key' | null>(null);
  const [rotatingKey, setRotatingKey] = useState(false);

  // Unified Live Chat state (persisted in SQLite + synced from Facebook Live Graph API)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [broadcastRelays, setBroadcastRelays] = useState<
    Array<{
      platform: SocialPlatform;
      status: string;
      rtmpUrl?: string;
      streamKeyMasked?: string;
      watchUrl?: string;
      detail: string;
    }>
  >([]);

  // Facebook Graph API v27.0 /video_encoder_settings state
  const [encResolution, setEncResolution] = useState<'1920x1080' | '1280x720'>('1920x1080');
  const [encFramerate, setEncFramerate] = useState<number>(30);
  const [encBitrate, setEncBitrate] = useState<number>(6000);
  const [encAudioChannels, setEncAudioChannels] = useState<number>(2);
  const [encSampleRate, setEncSampleRate] = useState<number>(48000);
  const [verifyingEncoder, setVerifyingEncoder] = useState(false);
  const [encoderResult, setEncoderResult] = useState<FacebookEncoderSettingsResult | null>(null);

  // Facebook Live Video Broadcasting v27.0 state
  const [fbBroadcasts, setFbBroadcasts] = useState<FacebookLiveVideo[]>([]);
  const [activeFbBroadcastId, setActiveFbBroadcastId] = useState<string | null>(null);
  const [fbTargetType, setFbTargetType] = useState<'page' | 'user'>('page');
  const [fbBroadcastStatus, setFbBroadcastStatus] = useState<'LIVE_NOW' | 'PREVIEW'>('LIVE_NOW');
  const [fbInbandOption, setFbInbandOption] = useState(false);
  const [fbBroadcastDesc, setFbBroadcastDesc] = useState("Today's live broadcast powered by Influ");
  const [fbBusy, setFbBusy] = useState(false);
  const [fbNotice, setFbNotice] = useState<string | null>(null);
  const [fbIngestStreams, setFbIngestStreams] = useState<FacebookIngestStream[]>([]);
  const [fbErrorsList, setFbErrorsList] = useState<FacebookBroadcastErrorItem[]>([]);
  const [lastHealthPollAt, setLastHealthPollAt] = useState<number>(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedFbField, setCopiedFbField] = useState<'rtmp' | 'rtmps' | null>(null);
  const [customEndId, setCustomEndId] = useState<string>('');

  const connectedSet = new Set(accounts.filter((a) => a.connected).map((a) => a.platform));

  const runEncoderVerification = async (
    resStr = encResolution,
    fps = encFramerate,
    bitrate = encBitrate,
    channels = encAudioChannels,
    samplerate = encSampleRate
  ) => {
    setVerifyingEncoder(true);
    try {
      const [w, h] = resStr.split('x').map(Number);
      const data = await api.getFacebookEncoderSettings({
        videoType: 'live',
        inputVideoWidth: w || 1920,
        inputVideoHeight: h || 1080,
        inputVideoFramerate: fps,
        inputVideoBitrate: bitrate,
        inputAudioChannels: channels,
        inputAudioSamplerate: samplerate,
        capStreamingProtocols: 'rtmps',
        capVideoCodecs: 'h264',
        capAudioCodecs: 'aac',
      });
      setEncoderResult(data);
    } catch (err: any) {
      setStatusMessage(err.message);
    } finally {
      setVerifyingEncoder(false);
    }
  };

  const loadFbBroadcasts = async () => {
    try {
      const { broadcasts } = await api.getFacebookBroadcasts();
      setFbBroadcasts(broadcasts);
      if (broadcasts.length > 0 && !activeFbBroadcastId) {
        setActiveFbBroadcastId(broadcasts[0].id);
      }
    } catch {
      // Ignore silent load errors
    }
  };

  useEffect(() => {
    runEncoderVerification();
    loadFbBroadcasts();
  }, []);

  const activeFbBroadcast =
    fbBroadcasts.find((b) => b.id === activeFbBroadcastId) || fbBroadcasts[0] || null;

  const handleCreateFbBroadcast = async () => {
    if (isVisitor) {
      setFbNotice('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou kreye diffizyon.');
      return;
    }
    setFbBusy(true);
    setFbNotice(null);
    setFbErrorsList([]);
    setFbIngestStreams([]);
    try {
      const res = await api.createFacebookBroadcast({
        targetType: fbTargetType,
        title: title.trim() || "Today's Live Video",
        description: fbBroadcastDesc.trim() || 'Live via Influ',
        status: fbBroadcastStatus,
        inbandGoLive: fbBroadcastStatus === 'PREVIEW' && fbInbandOption,
      });
      setFbBroadcasts((prev) => [res.broadcast, ...prev.filter((b) => b.id !== res.broadcast.id)]);
      setActiveFbBroadcastId(res.broadcast.id);
      setFbNotice(
        `Diffizyon Facebook la kreye ak sikè (${
          res.broadcast.status === 'PREVIEW' ? 'Preparasyon' : 'An Dirèk'
        })${res.broadcast.inbandGoLive ? ' ak senkronizasyon imaj egzak aktive' : ''}.`
      );
    } catch (err: any) {
      setFbNotice(err.message || 'Pa kapab kreye diffizyon Facebook la.');
    } finally {
      setFbBusy(false);
    }
  };

  const handleQuickMeLiveNow = async () => {
    if (isVisitor) {
      setFbNotice('Ou nan mòd Visitor (lekti sèlman).');
      return;
    }
    setFbBusy(true);
    setFbNotice(null);
    setFbErrorsList([]);
    setFbIngestStreams([]);
    setFbTargetType('user');
    setFbBroadcastStatus('LIVE_NOW');
    try {
      const res = await api.createFacebookMeLiveVideo({
        title: title.trim() || "Today's Live Video",
        description: fbBroadcastDesc.trim() || 'This is the live video for today.',
        status: 'LIVE_NOW',
      });
      setFbBroadcasts((prev) => [res.broadcast, ...prev.filter((b) => b.id !== res.broadcast.id)]);
      setActiveFbBroadcastId(res.broadcast.id);
      setFbNotice('Diffizyon rapid Facebook pèsonèl la kreye ak sikè.');
    } catch (err: any) {
      setFbNotice(err.message || 'Pa kapab lanse Live rapid Facebook la.');
    } finally {
      setFbBusy(false);
    }
  };

  const handleEnableInband = async (liveVideoId: string) => {
    setFbBusy(true);
    setFbNotice(null);
    try {
      const res = await api.enableFacebookInbandGoLive(liveVideoId);
      setFbBroadcasts((prev) => prev.map((b) => (b.id === liveVideoId ? res.broadcast : b)));
      setFbNotice('Lyen difizyon sekirize a aktive pou kòmanse sou imaj egzak la.');
    } catch (err: any) {
      setFbNotice(err.message);
    } finally {
      setFbBusy(false);
    }
  };

  const handlePromoteFbLive = async (liveVideoId: string) => {
    setFbBusy(true);
    setFbNotice(null);
    try {
      const res = await api.promoteFacebookBroadcastLive(liveVideoId);
      setFbBroadcasts((prev) => prev.map((b) => (b.id === liveVideoId ? res.broadcast : b)));
      setFbNotice('Diffizyon an pare pou pase an dirèk (Live) kounye a.');
    } catch (err: any) {
      setFbNotice(err.message);
    } finally {
      setFbBusy(false);
    }
  };

  const handlePollStreamHealth = async (liveVideoId: string) => {
    const now = Date.now();
    if (now - lastHealthPollAt < 2000) {
      setFbNotice('Tann 2 segond anvan ou tcheke sante diffizyon an ankò.');
      return;
    }
    setLastHealthPollAt(now);
    setFbBusy(true);
    setFbNotice(null);
    try {
      const res = await api.getFacebookStreamData(liveVideoId);
      setFbIngestStreams(res.ingest_streams || []);
    } catch (err: any) {
      setFbNotice(err.message);
    } finally {
      setFbBusy(false);
    }
  };

  const handleFetchFbErrors = async (liveVideoId: string) => {
    setFbBusy(true);
    setFbNotice(null);
    try {
      const res = await api.getFacebookBroadcastErrors(liveVideoId);
      setFbErrorsList(res.errors?.data || []);
    } catch (err: any) {
      setFbNotice(err.message);
    } finally {
      setFbBusy(false);
    }
  };

  const handleEndFbBroadcast = async (liveVideoId: string) => {
    const cleanId = liveVideoId.trim();
    if (!cleanId) return;
    setFbBusy(true);
    setFbNotice(null);
    try {
      const res = await api.endFacebookBroadcast(cleanId);
      setFbBroadcasts((prev) => {
        const exists = prev.some((b) => b.id === cleanId);
        return exists
          ? prev.map((b) => (b.id === cleanId ? res.broadcast : b))
          : [res.broadcast, ...prev];
      });
      setActiveFbBroadcastId(cleanId);
      setCustomEndId('');
      setFbNotice('Diffizyon Facebook la fini epi sove kòm videyo anrejistre.');
    } catch (err: any) {
      setFbNotice(err.message);
    } finally {
      setFbBusy(false);
    }
  };

  const handleDeleteFbBroadcast = async (liveVideoId: string) => {
    if (confirmDeleteId !== liveVideoId) {
      setConfirmDeleteId(liveVideoId);
      return;
    }
    setFbBusy(true);
    setFbNotice(null);
    try {
      await api.deleteFacebookBroadcast(liveVideoId);
      setFbBroadcasts((prev) => prev.filter((b) => b.id !== liveVideoId));
      if (activeFbBroadcastId === liveVideoId) {
        setActiveFbBroadcastId(null);
        setFbIngestStreams([]);
        setFbErrorsList([]);
      }
      setConfirmDeleteId(null);
      setFbNotice('Anrejistreman diffizyon an efase nèt.');
    } catch (err: any) {
      setFbNotice(err.message);
    } finally {
      setFbBusy(false);
    }
  };

  const handleCopyFbUrl = async (field: 'rtmp' | 'rtmps', value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedFbField(field);
    setTimeout(() => setCopiedFbField(null), 1600);
  };

  useEffect(() => {
    let mounted = true;
    api
      .getLiveSession()
      .then(({ liveSession }) => {
        if (!mounted) return;
        setSession(liveSession);
        setTitle(liveSession.title);
        const valid = liveSession.platforms.filter((p) => connectedSet.has(p) && allowedSet.has(p));
        if (valid.length > 0) setSelectedPlatforms(valid);
        if (liveSession.status === 'live') {
          setIsLive(true);
          setViewerCount(liveSession.peakViewers || 0);
        }
        api
          .getLiveChat({ liveStreamId: liveSession.id })
          .then((res) => {
            if (!mounted) return;
            setChatMessages(
              res.messages.map((m) => ({
                id: m.id,
                platform: m.platform as SocialPlatform | 'host',
                author: m.author,
                message: m.message,
                timestamp: m.timestamp,
              }))
            );
            setViewerCount(res.activeViewers);
          })
          .catch(() => {});
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Cleanup WebRTC stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Live broadcast timer + real viewer count & chat sync from server / Facebook Live comments
  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);

    const syncRealLive = () => {
      api
        .getLiveChat({
          liveStreamId: session?.id,
          facebookLiveVideoId: activeFbBroadcast?.id,
        })
        .then((res) => {
          setViewerCount(res.activeViewers);
          setChatMessages(
            res.messages.map((m) => ({
              id: m.id,
              platform: m.platform as SocialPlatform | 'host',
              author: m.author,
              message: m.message,
              timestamp: m.timestamp,
            }))
          );
        })
        .catch(() => {});
    };

    syncRealLive();
    const chatTimer = setInterval(syncRealLive, 3000);

    return () => {
      clearInterval(timer);
      clearInterval(chatTimer);
    };
  }, [isLive, session?.id, activeFbBroadcast?.id]);

  const startCameraPreview = async () => {
    setMediaError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaError('Camera/microphone access is unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      setCameraEnabled(true);
      setMicEnabled(true);
    } catch {
      setMediaError(
        'Camera or microphone permission was denied. You can still broadcast using OBS or Streamlabs with the stream key below.'
      );
    }
  };

  const stopCameraPreview = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const toggleCameraTrack = () => {
    if (!streamRef.current) return;
    const next = !cameraEnabled;
    streamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCameraEnabled(next);
  };

  const toggleMicTrack = () => {
    if (!streamRef.current) return;
    const next = !micEnabled;
    streamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  };

  const togglePlatform = (platform: SocialPlatform) => {
    if (!allowedSet.has(platform)) {
      onOpenPlanModal?.(user.subscriptionPlan === 'starter_500' ? 'pro_1000' : 'starter_500');
      return;
    }
    if (!connectedSet.has(platform)) return;
    setSelectedPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleToggleRevealKey = async () => {
    if (revealedKey) {
      setRevealedKey(null);
      return;
    }
    try {
      const { streamKeyRaw } = await api.revealLiveKey();
      setRevealedKey(streamKeyRaw);
    } catch (err: any) {
      setStatusMessage(err.message);
    }
  };

  const handleRotateKey = async () => {
    setRotatingKey(true);
    try {
      const data = await api.rotateLiveKey();
      setRevealedKey(data.streamKeyRaw);
      setSession((prev) => (prev ? { ...prev, streamKeyMasked: data.streamKeyMasked } : prev));
      setStatusMessage('Stream key rotated. Update your OBS or Streamlabs settings before connecting.');
    } catch (err: any) {
      setStatusMessage(err.message);
    } finally {
      setRotatingKey(false);
    }
  };

  const handleCopy = async (field: 'url' | 'key') => {
    if (!session) return;
    let value = session.rtmpIngestUrl;
    if (field === 'key') {
      if (revealedKey) {
        value = revealedKey;
      } else {
        const res = await api.revealLiveKey().catch(() => null);
        if (!res) return;
        value = res.streamKeyRaw;
        setRevealedKey(value);
      }
    }
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const handleRequestAdmission = async () => {
    const reason = admissionReason.trim();
    if (!reason) {
      setStatusMessage('Tanpri ekri rezon ki fè ou vle difize sou Rezo INFLU anvan ou voye demand lan.');
      return;
    }
    setRequestingAdmission(true);
    setStatusMessage(null);
    try {
      const res = await api.requestInfluAdmission(reason);
      onUserUpdated?.(res.user);
      setAdmissionReason('');
      setStatusMessage('Demand admisyon ou a voye bay Super Admin INFLU!');
    } catch (err: any) {
      setStatusMessage(err?.message || 'Pa kapab voye demand admisyon an.');
    } finally {
      setRequestingAdmission(false);
    }
  };

  const handleGoLive = async () => {
    if (isVisitor) {
      setStatusMessage('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou ale Live.');
      return;
    }
    if (!canLiveAndPromote) {
      onOpenPlanModal?.('pro_1000');
      return;
    }
    const willPublishToInflu = hasInfluAccess && publishToInflu;
    if (selectedPlatforms.length === 0 && !willPublishToInflu) {
      setStatusMessage('Chwazi omwen yon rezo pou Live oswa aktive Rezo INFLU.');
      return;
    }
    const liveCost =
      (liveRoleCosts?.startLive ?? 5) +
      (autoPromoteLive ? liveRoleCosts?.autoPromote ?? 4 : 0);
    if (!isSuperAdmin && creditsBalance < liveCost) {
      setStatusMessage(
        `Ou pa gen kredi ase (${creditsBalance} Kredi) pou lanse Live sa a (${liveCost} Kredi nesesè). Rechaje bous kredi ou oswa gade fil aktyalite a sèlman.`
      );
      return;
    }
    setIsStarting(true);
    setStatusMessage(null);
    try {
      const { liveSession, broadcastResults, promotionCampaign, influNetworkPost, creditsBalance: nextCredits } =
        await api.startLive({
          title: title.trim() || 'Live Multi-Stream',
          platforms: selectedPlatforms,
          autoPromote: autoPromoteLive,
          publishToInflu: willPublishToInflu,
        });
      if (typeof nextCredits === 'number') {
        onCreditsBalanceChange?.(nextCredits);
      }
      setSession(liveSession);
      setBroadcastRelays(Array.isArray(broadcastResults) ? broadcastResults : []);
      if (promotionCampaign) {
        setActivePromo(promotionCampaign);
        onPromotionCreated?.(promotionCampaign);
      } else {
        setActivePromo(null);
      }
      if (influNetworkPost) {
        onInfluPublished?.();
      }
      setIsLive(true);
      setElapsedSeconds(0);
      setViewerCount(0);
      api
        .getLiveChat({
          liveStreamId: liveSession.id,
          facebookLiveVideoId: activeFbBroadcast?.id,
        })
        .then((res) => {
          setViewerCount(res.activeViewers);
          setChatMessages(
            res.messages.map((m) => ({
              id: m.id,
              platform: m.platform as SocialPlatform | 'host',
              author: m.author,
              message: m.message,
              timestamp: m.timestamp,
            }))
          );
        })
        .catch(() => {});
      setStatusMessage(
        `Broadcasting simultaneously to ${
          [
            ...selectedPlatforms.map((p) => getPlatformSpecSafe(p, customNetworks).name),
            ...(willPublishToInflu ? ['INFLU Network'] : []),
          ].join(', ')
        }.`
      );
    } catch (err: any) {
      if (typeof err?.balanceCredits === 'number') {
        onCreditsBalanceChange?.(err.balanceCredits);
      }
      setStatusMessage(err.message);
    } finally {
      setIsStarting(false);
    }
  };

  const handleEndBroadcast = async () => {
    if (isVisitor) {
      setStatusMessage('Ou nan mòd Visitor (lekti sèlman).');
      return;
    }
    try {
      const { liveSession } = await api.stopLive(viewerCount);
      setSession(liveSession);
      setIsLive(false);
      setStatusMessage(`Broadcast ended. Peak concurrent viewers: ${viewerCount}.`);
    } catch (err: any) {
      setStatusMessage(err.message);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    try {
      const res = await api.sendLiveChatMessage({
        liveStreamId: session?.id,
        message: text,
        platform: 'host',
      });
      setChatMessages((prev) => [
        ...prev.filter((m) => m.id !== res.message.id),
        {
          id: res.message.id,
          platform: (res.message.platform as SocialPlatform | 'host') || 'host',
          author: res.message.author,
          message: res.message.message,
          timestamp: res.message.timestamp,
        },
      ]);
    } catch (err: any) {
      setStatusMessage(err?.message || 'Pa kapab voye mesaj chat la.');
    }
  };

  const formatTimer = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
  };

  const isAdminUser = user.role === 'super_admin' || user.role === 'admin';
  if (!isAdminUser) {
    return (
      <div className="bg-white dark:bg-[#131A26] border border-emerald-500/30 rounded-xl p-8 max-w-2xl mx-auto text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500 mx-auto">
          <Snowflake className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            Estidyo Live — Fèmen nan Mòd Nwèl (Biento)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Diffizyon Live ak koneksyon dirèk rezo sosyal yo fèmen pandan Mòd Nwèl la. Tout sèvis yo ap disponib biento! Ou ka kontinye pibliye pòs, foto ak videyo ou yo sou Rezo INFLU, Google ak fil aktyalite piblik yo.
          </p>
        </div>
      </div>
    );
  }

  if (!canLiveAndPromote) {
    const proCurrency = formatMultiCurrency(2000);
    const starterCurrency = formatMultiCurrency(1000);
    return (
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-2xl mx-auto text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            Diffizyon Live Milti-Platfòm Rezève pou Plan Pro (Full Access)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Plan Nwèl Gratis ($0.00 · APK) ak Plan Essentiel (<strong>{starterCurrency.fullText}</strong>) se pou piblikasyon ak pwomosyon konteni sou Rezo INFLU, Google, ak rezo piblik yo.
            Passe nan <strong>{proCurrency.fullText}</strong> pou debloke Diffizyon Live milti-platfòm ak tout rezo sosyal yo.
          </p>
          <p className="text-[11px] font-mono text-slate-400">{CURRENCY_CONVERSION_NOTE}</p>
        </div>
        {onOpenPlanModal && (
          <button
            type="button"
            onClick={() => onOpenPlanModal('pro_1000')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
          >
            <Crown className="w-4 h-4" />
            <span>Debloke Plan Pro ({proCurrency.gdesText} · {proCurrency.htgDollarText} · {proCurrency.usdText})</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 8 Columns: Camera Preview + Stream Setup + RTMP */}
      <div className="lg:col-span-8 space-y-5">
        {/* Video Stage */}
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="relative aspect-video bg-slate-950 flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`w-full h-full object-cover ${cameraActive && cameraEnabled ? 'block' : 'hidden'}`}
            />

            {(!cameraActive || !cameraEnabled) && (
              <div className="flex flex-col items-center justify-center text-center px-6 py-10 max-w-md">
                <div className="w-12 h-12 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-300 mb-3">
                  {cameraActive ? <CameraOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </div>
                <h3 className="text-sm font-semibold text-white mb-1">
                  {cameraActive ? 'Camera Video Muted' : 'Studio Camera Standby'}
                </h3>
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  {mediaError ||
                    'Enable your webcam and microphone for browser preview, or push directly from OBS / Streamlabs.'}
                </p>
                {!cameraActive && (
                  <button
                    type="button"
                    onClick={startCameraPreview}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap"
                  >
                    Enable Camera & Mic
                  </button>
                )}
              </div>
            )}

            {/* Real Live Telemetry Overlay (only shown when actively broadcasting or previewing) */}
            <div className="absolute top-3 left-3 flex items-center gap-2">
              {isLive ? (
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-semibold shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <span>LIVE</span>
                  <span className="font-mono tabular-nums">{formatTimer(elapsedSeconds)}</span>
                </div>
              ) : (
                <div className="px-2.5 py-1 rounded-md bg-slate-900/80 border border-slate-700 text-slate-200 text-xs font-medium">
                  Standby Preview
                </div>
              )}

              {isLive && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900/85 border border-slate-700 text-white text-xs font-mono tabular-nums">
                  <Users className="w-3.5 h-3.5 text-slate-300" />
                  <span>{viewerCount}</span>
                </div>
              )}
            </div>

            {/* Bottom Media Controls */}
            {cameraActive && (
              <div className="absolute bottom-3 left-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMicTrack}
                  className={`p-2.5 rounded-lg border text-xs font-medium transition-colors ${
                    micEnabled
                      ? 'bg-slate-900/85 border-slate-700 text-white hover:bg-slate-800'
                      : 'bg-red-600 border-red-500 text-white'
                  }`}
                  title={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                >
                  {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleCameraTrack}
                  className={`p-2.5 rounded-lg border text-xs font-medium transition-colors ${
                    cameraEnabled
                      ? 'bg-slate-900/85 border-slate-700 text-white hover:bg-slate-800'
                      : 'bg-red-600 border-red-500 text-white'
                  }`}
                  title={cameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                >
                  {cameraEnabled ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={stopCameraPreview}
                  className="px-3 py-2 rounded-lg bg-slate-900/85 border border-slate-700 text-slate-200 hover:bg-slate-800 text-xs font-medium transition-colors"
                >
                  Release Device
                </button>
              </div>
            )}
          </div>

          {/* Broadcast Title & Destinations */}
          <div className="p-5 space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Stream Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isLive}
                placeholder="Enter broadcast title across all streams..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Multi-Stream Destinations
                </span>
                <button
                  type="button"
                  onClick={onNavigateAccounts}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Manage Connections
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {livePlatforms.map((platform) => {
                  const spec = getPlatformSpecSafe(platform, customNetworks);
                  const isPlanAllowed = allowedSet.has(platform);
                  const connected = connectedSet.has(platform);
                  const active = isPlanAllowed && selectedPlatforms.includes(platform);
                  return (
                    <button
                      key={platform}
                      type="button"
                      disabled={(!connected && isPlanAllowed) || isLive}
                      onClick={() => togglePlatform(platform)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors ${
                        !isPlanAllowed
                          ? 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10'
                          : !connected
                            ? 'border-slate-200 dark:border-slate-800/60 bg-slate-100/60 dark:bg-slate-900/30 opacity-50 cursor-not-allowed'
                            : active
                              ? 'border-indigo-500 bg-indigo-500/10 text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <PlatformIcon
                          platform={platform}
                          className={`w-4 h-4 shrink-0 ${getPlatformColorClass(platform)}`}
                        />
                        <span className="text-xs font-medium truncate">
                          {spec.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {!isPlanAllowed ? '2,000 Gdes' : !connected ? 'Off' : active ? 'On' : 'Ready'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Auto-Promote Live Broadcast Toggle */}
            <div className="p-3 rounded-lg border border-indigo-500/30 bg-indigo-500/5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <Rocket className="w-4 h-4 text-indigo-500 shrink-0" />
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Pwomosyon Otomatik Diffizyon Live
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Booste odyans lan otomatikman lè ou kòmanse Live (Full Access / VIP).
                  </div>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isLive}
                  checked={autoPromoteLive}
                  onChange={(e) => setAutoPromoteLive(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                />
                <span>{autoPromoteLive ? 'Aktive' : 'Dezaktive'}</span>
              </label>
            </div>

            {/* Publish Live onto INFLU Social Network (Only unlocked once approved by Super Admin) */}
            <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <Globe className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Difize sou Rezo INFLU (Akèy Piblik Google)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {hasInfluAccess
                        ? 'Difize Live ou a sou Rezo INFLU ak sou akèy piblik la.'
                        : 'Se sèlman Super Admin ki ka louvri aksè sa a. Ekri rezon ou epi voye demand admisyon.'}
                    </div>
                  </div>
                </div>
                {hasInfluAccess ? (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isLive}
                      checked={publishToInflu}
                      onChange={(e) => setPublishToInflu(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{publishToInflu ? 'Aktive' : 'Dezaktive'}</span>
                  </label>
                ) : user.influAdmissionStatus === 'pending' ? (
                  <span className="px-2.5 py-1 rounded bg-amber-500/15 text-amber-500 text-[11px] font-semibold">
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
                    placeholder="Ekri rezon ki fè ou vle difize sou Rezo INFLU..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={requestingAdmission || !admissionReason.trim()}
                    onClick={handleRequestAdmission}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-semibold whitespace-nowrap"
                  >
                    {requestingAdmission ? 'Ap voye...' : 'Mande Admisyon INFLU'}
                  </button>
                </div>
              )}
            </div>

            {activePromo && (
              <div className="p-3 rounded-lg bg-indigo-600/10 border border-indigo-500/30 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 dark:text-indigo-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{activePromo.headline}</span>
                </span>
                <span className="font-mono text-emerald-500 font-semibold">
                  +{activePromo.boostReach.toLocaleString()} Reach
                </span>
              </div>
            )}

            {statusMessage && (
              <div className="px-3.5 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                {statusMessage}
              </div>
            )}

            {(() => {
              const liveCost =
                (liveRoleCosts?.startLive ?? 5) +
                (autoPromoteLive ? liveRoleCosts?.autoPromote ?? 4 : 0);
              const insufficientLiveCredits = !isSuperAdmin && creditsBalance < liveCost;
              return (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {!isSuperAdmin && insufficientLiveCredits && !isLive && (
                    <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
                      <span>
                        Ou pa gen ase kredi ({creditsBalance} Kredi) pou lanse Live ({liveCost} Kredi). Rechaje kredi oswa gade fil aktyalite a sèlman.
                      </span>
                      <div className="flex items-center gap-2">
                        {onNavigateFeed && (
                          <button
                            type="button"
                            onClick={onNavigateFeed}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F17] text-[11px] font-semibold"
                          >
                            Fil Aktyalite
                          </button>
                        )}
                        {onOpenCreditTopup && (
                          <button
                            type="button"
                            onClick={onOpenCreditTopup}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold"
                          >
                            Rechaje Kredi
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedPlatforms.length + (hasInfluAccess && publishToInflu ? 1 : 0)} live destination
                      {selectedPlatforms.length + (hasInfluAccess && publishToInflu ? 1 : 0) === 1 ? '' : 's'} armed
                      {!isSuperAdmin && (
                        <span className="ml-2 font-mono text-amber-500">
                          · Balans: {creditsBalance} kr / Pri: {liveCost} kr
                        </span>
                      )}
                    </div>
                    {!isLive ? (
                      <button
                        type="button"
                        disabled={
                          isStarting ||
                          insufficientLiveCredits ||
                          (selectedPlatforms.length === 0 && !(hasInfluAccess && publishToInflu)) ||
                          isVisitor
                        }
                        onClick={handleGoLive}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                      >
                        <Radio className="w-4 h-4" />
                        <span>
                          {isStarting
                            ? 'Connecting Relays...'
                            : isSuperAdmin
                              ? 'Go Live Everywhere'
                              : `Go Live (${liveCost} kr)`}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isVisitor}
                        onClick={handleEndBroadcast}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                      >
                        <Square className="w-4 h-4 fill-current" />
                        <span>End Broadcast</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Studio Streaming Credentials */}
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Enfòmasyon Koneksyon Studio (OBS / Streamlabs)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kole nan OBS Studio oswa Streamlabs pou difize sou tout rezo aktif ou yo an menm tan.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRotateKey}
              disabled={rotatingKey || isLive}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rotatingKey ? 'animate-spin' : ''}`} />
              <span>Renouvle Kle a</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Server URL (OBS)
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 truncate">
                  {session?.rtmpIngestUrl || 'rtmps://ingest.influ.com/live'}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('url')}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Kopye Server URL"
                >
                  {copiedField === 'url' ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Stream Key
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 truncate">
                  {revealedKey || session?.streamKeyMasked || 'live_sk_••••••••••••'}
                </code>
                <button
                  type="button"
                  onClick={handleToggleRevealKey}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title={revealedKey ? 'Hide key' : 'Reveal key'}
                >
                  {revealedKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('key')}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Copy Stream Key"
                >
                  {copiedField === 'key' ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {broadcastRelays.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Destinasyon Live Aktif
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {broadcastRelays.map((relay) => {
                  const spec = getPlatformSpecSafe(relay.platform, customNetworks);
                  const acc = accounts.find((a) => a.platform === relay.platform);
                  const watchHref = relay.watchUrl || resolveChannelUrl(relay.platform, acc);
                  return (
                    <div
                      key={relay.platform}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={watchHref}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white hover:text-indigo-500 transition-colors"
                        >
                          <PlatformIcon
                            platform={relay.platform}
                            className={`w-3.5 h-3.5 ${getPlatformColorClass(relay.platform)}`}
                          />
                          <span>{spec.name}</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                        <span className="text-[11px] text-emerald-500 font-medium capitalize">
                          {relay.status}
                        </span>
                      </div>
                      {relay.rtmpUrl && (
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {relay.rtmpUrl} ({relay.streamKeyMasked || 'key'})
                        </div>
                      )}
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {relay.detail}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Facebook Live Video Broadcasting Control Deck */}
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 shrink-0">
                <PlatformIcon platform="facebook" className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Studio Diffizyon Live Facebook
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kreye, kontwole epi jere diffizyon an dirèk sou Paj Facebook oswa Pwofil ou.
                </p>
              </div>
            </div>
          </div>

          {/* Eligibility Notice */}
          <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/25 text-xs text-slate-700 dark:text-slate-300 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Kondisyon pou fè Live sou Facebook</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Kont lan dwe gen omwen 60 jou depi li kreye epi Paj la oswa pwofil pwofesyonèl la dwe gen omwen 100 abonnés pou difize an dirèk.
            </p>
          </div>

          {/* Create Live Form */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Destinasyon
              </label>
              <select
                value={fbTargetType}
                onChange={(e) => setFbTargetType(e.target.value === 'user' ? 'user' : 'page')}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              >
                <option value="page">Paj Facebook</option>
                <option value="user">Pwofil Pèsonèl</option>
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Mòd Demaraj
              </label>
              <select
                value={fbBroadcastStatus}
                onChange={(e) =>
                  setFbBroadcastStatus(e.target.value === 'PREVIEW' ? 'PREVIEW' : 'LIVE_NOW')
                }
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              >
                <option value="LIVE_NOW">Go Live Kounye a</option>
                <option value="PREVIEW">Preparasyon anvan Live</option>
              </select>
            </div>

            <div className="sm:col-span-5">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Deskripsyon
              </label>
              <input
                type="text"
                value={fbBroadcastDesc}
                onChange={(e) => setFbBroadcastDesc(e.target.value)}
                placeholder="Deskripsyon diffizyon jodi a..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={fbBroadcastStatus === 'PREVIEW' && fbInbandOption}
                disabled={fbBroadcastStatus !== 'PREVIEW'}
                onChange={(e) => setFbInbandOption(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
              />
              <span className={fbBroadcastStatus !== 'PREVIEW' ? 'opacity-50' : ''}>
                Aktive demaraj senkronize sou imaj egzak la
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={fbBusy}
                onClick={handleQuickMeLiveNow}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20 disabled:opacity-50 text-blue-600 dark:text-blue-300 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Live Rapid Facebook</span>
              </button>

              <button
                type="button"
                disabled={fbBusy}
                onClick={handleCreateFbBroadcast}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Kreye Diffizyon Facebook</span>
              </button>
            </div>
          </div>

          {fbNotice && (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
              <div>{fbNotice}</div>
            </div>
          )}

          {/* Active Facebook Broadcast Controls */}
          {activeFbBroadcast && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {activeFbBroadcast.targetType === 'page' ? 'Paj' : 'Pwofil'}: {activeFbBroadcast.targetName}
                    </span>
                    {activeFbBroadcast.inbandGoLive && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-indigo-500 font-medium">Demaraj Senkronize</span>
                      </>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {activeFbBroadcast.title}
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    activeFbBroadcast.status === 'VOD'
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      : activeFbBroadcast.status === 'PREVIEW'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {activeFbBroadcast.status === 'VOD'
                    ? 'Anrejistre'
                    : activeFbBroadcast.status === 'PREVIEW'
                      ? 'Preparasyon'
                      : 'An Dirèk'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Lyen Sekirize (OBS)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <code className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-800 dark:text-slate-200 truncate">
                      {activeFbBroadcast.secureStreamUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyFbUrl('rtmps', activeFbBroadcast.secureStreamUrl)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Kopye Lyen Sekirize"
                    >
                      {copiedFbField === 'rtmps' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Lyen Estanda
                  </span>
                  <div className="flex items-center gap-1.5">
                    <code className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-800 dark:text-slate-200 truncate">
                      {activeFbBroadcast.streamUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyFbUrl('rtmp', activeFbBroadcast.streamUrl)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Kopye Lyen Estanda"
                    >
                      {copiedFbField === 'rtmp' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {activeFbBroadcast.inbandGoLive && (
                <div className="p-2.5 rounded-lg bg-indigo-500/5 border border-indigo-500/20 text-[11px] text-slate-600 dark:text-slate-300">
                  Mòd senkronize aktive: odyans lan ap wè diffizyon an kou ou lanse siyal Live la depi lojisyèl studio ou a.
                </div>
              )}

              {/* Broadcast Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {activeFbBroadcast.status === 'PREVIEW' && !activeFbBroadcast.inbandGoLive && (
                  <button
                    type="button"
                    disabled={fbBusy}
                    onClick={() => handleEnableInband(activeFbBroadcast.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-xs font-medium hover:bg-indigo-500/20 whitespace-nowrap"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Aktive Demaraj Senkronize</span>
                  </button>
                )}

                {activeFbBroadcast.status === 'PREVIEW' && (
                  <button
                    type="button"
                    disabled={fbBusy}
                    onClick={() => handlePromoteFbLive(activeFbBroadcast.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Pase An Dirèk</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={fbBusy}
                  onClick={() => handlePollStreamHealth(activeFbBroadcast.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium whitespace-nowrap"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Tcheke Kalite Live</span>
                </button>

                <button
                  type="button"
                  disabled={fbBusy}
                  onClick={() => handleFetchFbErrors(activeFbBroadcast.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium whitespace-nowrap"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Tcheke Erè</span>
                </button>

                {activeFbBroadcast.status !== 'VOD' && (
                  <button
                    type="button"
                    disabled={fbBusy}
                    onClick={() => handleEndFbBroadcast(activeFbBroadcast.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Fèmen Diffizyon</span>
                  </button>
                )}

                {activeFbBroadcast.status === 'VOD' && (
                  <button
                    type="button"
                    disabled={fbBusy}
                    onClick={() => handleDeleteFbBroadcast(activeFbBroadcast.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-500 hover:bg-red-500/20 text-xs font-semibold whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {confirmDeleteId === activeFbBroadcast.id
                        ? 'Konfime Efase Nèt'
                        : 'Efase Anrejistreman'}
                    </span>
                  </button>
                )}
              </div>

              {/* Stream Quality Metrics */}
              {fbIngestStreams.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Sante Siyal Diffizyon an
                    </span>
                    <span className="font-medium">
                      {fbIngestStreams[0].is_master ? 'Siyal Prensipal' : 'Siyal Segondè'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="p-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] text-slate-400">Debi Videyo</div>
                      <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {(fbIngestStreams[0].stream_health.video_bitrate / 1000).toFixed(0)} kbps
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] text-slate-400">Imaj / Segond</div>
                      <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {fbIngestStreams[0].stream_health.video_framerate} fps
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] text-slate-400">Rezolisyon</div>
                      <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {fbIngestStreams[0].stream_health.video_width}×{fbIngestStreams[0].stream_health.video_height}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] text-slate-400">Estabilite Imaj</div>
                      <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {fbIngestStreams[0].stream_health.video_gop_size} ms
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] text-slate-400">Kalite Son</div>
                      <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {(fbIngestStreams[0].stream_health.audio_bitrate / 1000).toFixed(1)} kbps
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Broadcast Alerts */}
              {fbErrorsList.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Rapò Erè Diffizyon an
                  </div>
                  {fbErrorsList.map((errItem, idx) => (
                    <div
                      key={`${errItem.error_code}_${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-[11px]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="uppercase font-medium text-[10px] text-amber-500">
                          {errItem.error_type}
                        </span>
                        <span className="text-slate-700 dark:text-slate-300">
                          {errItem.error_message}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {errItem.creation_time}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* End Broadcast Control */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customEndId}
              onChange={(e) => setCustomEndId(e.target.value)}
              placeholder={activeFbBroadcast ? `Chwazi diffizyon aktif (${activeFbBroadcast.title})` : 'Antre non oswa nimewo diffizyon pou fèmen...'}
              className="flex-1 min-w-[200px] px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            />
            <button
              type="button"
              disabled={fbBusy || (!customEndId.trim() && !activeFbBroadcast)}
              onClick={() => handleEndFbBroadcast(customEndId.trim() || activeFbBroadcast?.id || '')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-50 text-red-500 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Fèmen Diffizyon Facebook la</span>
            </button>
          </div>

          {/* Recent Facebook Broadcasts List */}
          {fbBroadcasts.length > 1 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Diffizyon Facebook Resan ({fbBroadcasts.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {fbBroadcasts.slice(0, 6).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setActiveFbBroadcastId(b.id);
                      setConfirmDeleteId(null);
                      setFbIngestStreams([]);
                      setFbErrorsList([]);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs transition-colors whitespace-nowrap ${
                      activeFbBroadcast?.id === b.id
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {b.title.slice(0, 22)} · {b.status === 'VOD' ? 'Anrejistre' : b.status === 'PREVIEW' ? 'Preparasyon' : 'An Dirèk'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Video & Audio Quality Validator */}
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Kalite Videyo & Odyo pou Live
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verifye rezolisyon, FPS ak son anvan ou ale an dirèk
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={verifyingEncoder}
              onClick={() => runEncoderVerification()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${verifyingEncoder ? 'animate-spin' : ''}`} />
              <span>{verifyingEncoder ? 'Ap verifye...' : 'Verifye Kalite Live'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Rezolisyon
              </label>
              <select
                value={encResolution}
                onChange={(e) => {
                  const val = e.target.value as '1920x1080' | '1280x720';
                  setEncResolution(val);
                  runEncoderVerification(val, encFramerate, encBitrate, encAudioChannels, encSampleRate);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              >
                <option value="1920x1080">1920×1080</option>
                <option value="1280x720">1280×720</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                FPS
              </label>
              <select
                value={encFramerate}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEncFramerate(val);
                  runEncoderVerification(encResolution, val, encBitrate, encAudioChannels, encSampleRate);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              >
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Debi (kbps)
              </label>
              <input
                type="number"
                min={1000}
                max={12000}
                step={500}
                value={encBitrate}
                onChange={(e) => setEncBitrate(Number(e.target.value) || 6000)}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Kanal Odyo
              </label>
              <select
                value={encAudioChannels}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEncAudioChannels(val);
                  runEncoderVerification(encResolution, encFramerate, encBitrate, val, encSampleRate);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              >
                <option value={2}>2 (Stereo)</option>
                <option value={1}>1 (Mono)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Frekans Son
              </label>
              <select
                value={encSampleRate}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEncSampleRate(val);
                  runEncoderVerification(encResolution, encFramerate, encBitrate, encAudioChannels, val);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              >
                <option value={48000}>48000 Hz</option>
                <option value={44100}>44100 Hz</option>
              </select>
            </div>
          </div>

          {encoderResult && (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Paramèt Live yo verifye ak siksè
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                  {encoderResult.recommendedSettings.videoCodec.toUpperCase()} ·{' '}
                  {encoderResult.recommendedSettings.audioCodec.toUpperCase()} · Keyframe{' '}
                  {encoderResult.recommendedSettings.keyframeIntervalSec}s
                </span>
              </div>
              {encoderResult.warnings.length > 0 && (
                <div className="text-[11px] text-amber-500">
                  {encoderResult.warnings.join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right 4 Columns: Unified Multi-Platform Live Chat */}
      <div className="lg:col-span-4 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[560px]">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Unified Live Chat
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aggregated from {selectedPlatforms.length || 0} connected stream{selectedPlatforms.length === 1 ? '' : 's'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {chatMessages.length} msgs
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chatMessages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-2.5 text-xs">
              <div className="mt-0.5 shrink-0">
                {msg.platform === 'host' ? (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-indigo-600 text-white font-semibold text-[10px]">
                    IN
                  </span>
                ) : (
                  <PlatformIcon
                    platform={msg.platform}
                    className={`w-4 h-4 ${getPlatformColorClass(msg.platform)}`}
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {msg.author}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {msg.timestamp}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                  {msg.message}
                </p>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSendChat}
          className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Reply to all platforms..."
            className="flex-1 px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={!chatInput.trim()}
            className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-colors"
            title="Send to all chats"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
