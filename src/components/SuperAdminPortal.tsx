import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  Coins,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Eye,
  FileArchive,
  FileText,
  Film,
  Globe,
  Heart,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogOut,
  Megaphone,
  Music,
  Paperclip,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Repeat2,
  Rocket,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api, setSessionToken } from '../lib/api';
import { signInWithGoogleFirebase } from '../lib/firebaseGoogleAuth';
import { formatDurationHms, formatFileSize, readVideoDurationSeconds } from '../lib/mediaUtils';
import {
  ALL_PLATFORMS,
  AdminOverviewData,
  CONTENT_CATEGORIES,
  InfluAttachment,
  InfluContentType,
  MasterAppControls,
  NotificationAudience,
  NotificationSeverity,
  PLAN_CATALOG,
  PLATFORM_SPECS,
  PostContentCategory,
  SocialPlatform,
  SubscriptionPlanId,
  SupportTicketStatus,
  UserProfile,
  UserRole,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import { GoogleSignInButton } from './GoogleSignInButton';
import { InfluLogo } from './InfluLogo';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';

type AdminTab =
  | 'overview'
  | 'influ'
  | 'creators'
  | 'payments'
  | 'content'
  | 'platforms'
  | 'comms'
  | 'controls'
  | 'audit';

interface SuperAdminPortalProps {
  currentUser: UserProfile | null;
  onAuthenticatedAdmin: (user: UserProfile) => void;
  onExitToClient: () => void;
  onSignedOut: () => void;
}

export const SuperAdminPortal: React.FC<SuperAdminPortalProps> = ({
  currentUser,
  onAuthenticatedAdmin,
  onExitToClient,
  onSignedOut,
}) => {
  const [bootstrapStatus, setBootstrapStatus] = useState<{
    superAdminEmail: string;
    claimed: boolean;
    hasEnvPasscode: boolean;
  } | null>(null);
  const [email, setEmail] = useState('nickdoubleface@gmail.com');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [creatorSearch, setCreatorSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [busyStreamId, setBusyStreamId] = useState<string | null>(null);
  const [togglingPlatform, setTogglingPlatform] = useState<SocialPlatform | null>(null);

  // Add Delegated Admin Form
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  // Add Custom Social Network Form
  const [netName, setNetName] = useState('');
  const [netAccent, setNetAccent] = useState('#6366F1');
  const [netOauthUrl, setNetOauthUrl] = useState('');
  const [netMaxChars, setNetMaxChars] = useState(2000);
  const [netTextOnly, setNetTextOnly] = useState(true);
  const [netImages, setNetImages] = useState(true);
  const [netVideo, setNetVideo] = useState(true);
  const [netLive, setNetLive] = useState(false);
  const [creatingNet, setCreatingNet] = useState(false);
  const [busyNetId, setBusyNetId] = useState<string | null>(null);

  const [metaConfigInput, setMetaConfigInput] = useState('1199598359270805');
  const [savingConfig, setSavingConfig] = useState(false);
  const [copiedFbCallback, setCopiedFbCallback] = useState(false);
  const [tiktokVerifyFilename, setTiktokVerifyFilename] = useState('');
  const [tiktokVerifyContent, setTiktokVerifyContent] = useState('');
  const [savingTiktokVerify, setSavingTiktokVerify] = useState(false);
  const [googleVerifyInput, setGoogleVerifyInput] = useState('');
  const [pinterestVerifyInput, setPinterestVerifyInput] = useState('');
  const [facebookVerifyInput, setFacebookVerifyInput] = useState('');
  const [bingVerifyInput, setBingVerifyInput] = useState('');
  const [savingDomainVerify, setSavingDomainVerify] = useState(false);

  // Payment Configuration (MonCash / NatCash numbers, MonCash API & Tranzak Gateway)
  const [moncashNumberInput, setMoncashNumberInput] = useState('');
  const [natcashNumberInput, setNatcashNumberInput] = useState('');
  const [beneficiaryNameInput, setBeneficiaryNameInput] = useState('INFLU Publishing Hub');
  const [moncashModeInput, setMoncashModeInput] = useState<'live' | 'sandbox'>('live');
  const [tranzakModeInput, setTranzakModeInput] = useState<'live' | 'sandbox'>('live');
  const [tranzakCurrencyInput, setTranzakCurrencyInput] = useState<'HTG' | 'USD'>('HTG');
  const [savingPaymentConfig, setSavingPaymentConfig] = useState(false);
  const [testingMoncash, setTestingMoncash] = useState(false);
  const [testingTranzak, setTestingTranzak] = useState(false);

  // Notifications & Support State
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifSeverity, setNotifSeverity] = useState<NotificationSeverity>('info');
  const [notifAudience, setNotifAudience] = useState<NotificationAudience>('all');
  const [notifTargetEmail, setNotifTargetEmail] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [busyNotifId, setBusyNotifId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);

  // Master App Total Control State
  const [controlsDraft, setControlsDraft] = useState<MasterAppControls>({
    maintenanceMode: false,
    maintenanceMessage:
      'INFLU anba antretyen pwograme pou amelyore sèvis la. Tanpri eseye ankò nan kèk minit.',
    registrationsEnabled: true,
    aiCoachEnabled: true,
    liveStreamingEnabled: true,
    autoPromoteGlobalEnabled: true,
  });
  const [savingControls, setSavingControls] = useState(false);

  // INFLU Network, Admissions & Monetization State (Super Admin)
  const [influTitle, setInfluTitle] = useState('');
  const [influContent, setInfluContent] = useState('');
  const [influContentType, setInfluContentType] = useState<InfluContentType>('text');
  const [influCategory, setInfluCategory] = useState<PostContentCategory>('general');
  const [influAttachments, setInfluAttachments] = useState<InfluAttachment[]>([]);
  const [uploadingInfluFiles, setUploadingInfluFiles] = useState(false);
  const [publishingInflu, setPublishingInflu] = useState(false);
  const [lastInfluPublicUrl, setLastInfluPublicUrl] = useState<string | null>(null);
  const [busyAdmissionUserId, setBusyAdmissionUserId] = useState<string | null>(null);
  const [busyInfluPostId, setBusyInfluPostId] = useState<string | null>(null);
  const [ratePerView, setRatePerView] = useState('0.25');
  const [ratePerLike, setRatePerLike] = useState('1.5');
  const [ratePerShare, setRatePerShare] = useState('3');
  const [ratePerSubscribe, setRatePerSubscribe] = useState('10');
  const [rateHtgPerUsd, setRateHtgPerUsd] = useState('700');
  const [savingRates, setSavingRates] = useState(false);

  const isAuthorizedAdmin =
    currentUser?.role === 'super_admin' || currentUser?.role === 'admin';
  const isStrictSuperAdmin = currentUser?.role === 'super_admin';

  useEffect(() => {
    api
      .getAdminBootstrapStatus()
      .then((status) => {
        setBootstrapStatus(status);
        setEmail(status.superAdminEmail);
      })
      .catch(() => {});
  }, []);

  const fetchOverview = async () => {
    setLoadingOverview(true);
    setActionError(null);
    try {
      const data = await api.getAdminOverview();
      setOverview(data);
      if (data.metaConfigId) {
        setMetaConfigInput(data.metaConfigId);
      }
      if (data.domainVerification) {
        setGoogleVerifyInput(data.domainVerification.google || '');
        setPinterestVerifyInput(data.domainVerification.pinterest || '');
        setFacebookVerifyInput(data.domainVerification.facebook || '');
        setBingVerifyInput(data.domainVerification.bing || '');
      }
      if (data.paymentConfig) {
        setMoncashNumberInput(data.paymentConfig.moncashNumber || '');
        setNatcashNumberInput(data.paymentConfig.natcashNumber || '');
        setBeneficiaryNameInput(data.paymentConfig.beneficiaryName || 'INFLU Publishing Hub');
        setMoncashModeInput(data.paymentConfig.moncashMode || 'live');
        setTranzakModeInput(data.paymentConfig.tranzakMode || 'live');
        setTranzakCurrencyInput(data.paymentConfig.tranzakCurrency || 'HTG');
      }
      if (data.masterControls) {
        setControlsDraft(data.masterControls);
      }
      if (data.influMonetization?.rates) {
        setRatePerView(String(data.influMonetization.rates.perViewHtg));
        setRatePerLike(String(data.influMonetization.rates.perLikeHtg));
        setRatePerShare(String(data.influMonetization.rates.perShareHtg));
        setRatePerSubscribe(String(data.influMonetization.rates.perSubscribeHtg));
        setRateHtgPerUsd(String(data.influMonetization.rates.htgPerUsd));
      }
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    if (isAuthorizedAdmin) {
      fetchOverview();
    }
  }, [isAuthorizedAdmin]);

  const showNotice = (msg: string) => {
    setActionError(null);
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3500);
  };

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const isClaim = bootstrapStatus && !bootstrapStatus.claimed && !bootstrapStatus.hasEnvPasscode;
      const res = isClaim
        ? await api.claimAdmin({ email, password })
        : await api.loginAdmin({ email, password });
      onAuthenticatedAdmin(res.user);
      setPassword('');
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOutAdmin = async () => {
    await api.logout().catch(() => {});
    setSessionToken(null);
    onSignedOut();
  };

  const handleChangeUserPlan = async (userId: string, nextPlan: SubscriptionPlanId) => {
    setBusyUserId(userId);
    setActionError(null);
    try {
      await api.updateAdminUserPlan(userId, {
        subscriptionPlan: nextPlan,
        subscriptionStatus: nextPlan === 'none' ? 'inactive' : 'active',
      });
      await fetchOverview();
      showNotice(
        nextPlan === 'none'
          ? 'Plan retire sou kont kreyatè a.'
          : `Plan mete sou ${PLAN_CATALOG[nextPlan].intervalLabel}.`
      );
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleUserStatus = async (
    userId: string,
    currentStatus: 'active' | 'suspended',
    currentRole: UserRole
  ) => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    setBusyUserId(userId);
    setActionError(null);
    try {
      await api.updateAdminUserStatus(userId, {
        accountStatus: nextStatus,
        role: currentRole,
      });
      await fetchOverview();
      showNotice(
        nextStatus === 'suspended' ? 'Kont itilizatè a sispann.' : 'Kont itilizatè a re-aktive.'
      );
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleChangeUserRole = async (
    userId: string,
    currentStatus: 'active' | 'suspended',
    nextRole: UserRole
  ) => {
    setBusyUserId(userId);
    setActionError(null);
    try {
      await api.updateAdminUserStatus(userId, {
        accountStatus: currentStatus,
        role: nextRole,
      });
      await fetchOverview();
      showNotice(
        nextRole === 'admin'
          ? 'Itilizatè a mete Admin ak VIP Par Defo!'
          : 'Wòl itilizatè a retounen sou Creator.'
      );
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleUserVip = async (userId: string, nextVip: boolean) => {
    setBusyUserId(userId);
    setActionError(null);
    try {
      await api.toggleAdminUserVip(userId, nextVip);
      await fetchOverview();
      showNotice(nextVip ? 'VIP Full Access aktive pou itilizatè a.' : 'VIP retire sou itilizatè a.');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCreateAdminAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdmin(true);
    setActionError(null);
    try {
      await api.createAdminAccount({
        email: newAdminEmail.trim(),
        displayName: newAdminName.trim() || undefined,
        password: newAdminPassword.trim() || undefined,
      });
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      await fetchOverview();
      showNotice('Nouvo Admin ajoute ak statu VIP Par Defo!');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleCreateCustomNetwork = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingNet(true);
    setActionError(null);
    try {
      const res = await api.createAdminNetwork({
        name: netName.trim(),
        accentHex: netAccent,
        oauthAuthorizeUrl: netOauthUrl.trim() || undefined,
        maxChars: Number(netMaxChars) || 2000,
        supportsTextOnly: netTextOnly,
        supportsImages: netImages,
        supportsVideo: netVideo,
        supportsLive: netLive,
      });
      setNetName('');
      setNetOauthUrl('');
      await fetchOverview();
      showNotice(`Nouvo rezo "${res.network.name}" ajoute nan platfòm nan!`);
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setCreatingNet(false);
    }
  };

  const handleToggleCustomNetwork = async (networkId: string, enabled: boolean) => {
    setBusyNetId(networkId);
    setActionError(null);
    try {
      await api.updateAdminNetwork(networkId, { enabled });
      await fetchOverview();
      showNotice(enabled ? 'Rezo custom aktive.' : 'Rezo custom dezaktive.');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyNetId(null);
    }
  };

  const handleDeleteCustomNetwork = async (networkId: string) => {
    setBusyNetId(networkId);
    setActionError(null);
    try {
      await api.deleteAdminNetwork(networkId);
      await fetchOverview();
      showNotice('Rezo custom retire.');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyNetId(null);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (confirmDeleteUserId !== userId) {
      setConfirmDeleteUserId(userId);
      return;
    }
    setBusyUserId(userId);
    setActionError(null);
    try {
      await api.deleteAdminUser(userId);
      setConfirmDeleteUserId(null);
      await fetchOverview();
      showNotice('Kont kreyatè a efase.');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleReviewPayment = async (paymentId: string, decision: 'approve' | 'reject') => {
    setBusyPaymentId(paymentId);
    setActionError(null);
    try {
      await api.reviewAdminPayment(paymentId, decision);
      await fetchOverview();
      showNotice(decision === 'approve' ? 'Peman apwouve ak plan aktive.' : 'Peman rejte.');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPaymentConfig(true);
    setActionError(null);
    try {
      await api.updateAdminPaymentConfig({
        moncashNumber: moncashNumberInput.trim(),
        natcashNumber: natcashNumberInput.trim(),
        beneficiaryName: beneficiaryNameInput.trim() || 'INFLU Publishing Hub',
        moncashMode: moncashModeInput,
        tranzakMode: tranzakModeInput,
        tranzakCurrency: tranzakCurrencyInput,
      });
      await fetchOverview();
      showNotice('Konfigirasyon MonCash / NatCash / Tranzak yo anrejistre!');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setSavingPaymentConfig(false);
    }
  };

  const handleTestMonCash = async () => {
    setTestingMoncash(true);
    setActionError(null);
    try {
      const res = await api.testAdminMonCashConnection();
      showNotice(res.message);
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setTestingMoncash(false);
    }
  };

  const handleTestTranzak = async () => {
    setTestingTranzak(true);
    setActionError(null);
    try {
      const res = await api.testAdminTranzakConnection();
      showNotice(res.message);
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setTestingTranzak(false);
    }
  };

  const handleVerifyMonCashPayment = async (paymentId: string) => {
    setBusyPaymentId(paymentId);
    setActionError(null);
    try {
      const res = await api.verifyAdminMonCashPayment(paymentId);
      await fetchOverview();
      showNotice(`MonCash verifye (Txn ${res.transactionId} · ${res.amount} Gdes) — Plan aktive!`);
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleVerifyTranzakPayment = async (paymentId: string) => {
    setBusyPaymentId(paymentId);
    setActionError(null);
    try {
      const res = await api.verifyAdminTranzakPayment(paymentId);
      await fetchOverview();
      showNotice(
        `Tranzak verifye (${res.requestId} · ${res.amount} ${res.currencyCode}) — Plan aktive!`
      );
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setActionError(null);
    try {
      await api.deleteAdminPost(postId);
      await fetchOverview();
      showNotice('Piblikasyon retire sou platfòm nan.');
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleForceStopStream = async (streamId: string) => {
    setBusyStreamId(streamId);
    setActionError(null);
    try {
      await api.stopAdminLiveStream(streamId);
      await fetchOverview();
      showNotice('Diffizyon Live la kanpe pa Super Admin.');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyStreamId(null);
    }
  };

  const handleToggleGlobalPlatform = async (platform: SocialPlatform) => {
    if (!overview) return;
    setTogglingPlatform(platform);
    setActionError(null);
    const currentlyDisabled = overview.disabledPlatforms.includes(platform);
    const nextDisabled = currentlyDisabled
      ? overview.disabledPlatforms.filter((p) => p !== platform)
      : [...overview.disabledPlatforms, platform];
    try {
      const res = await api.updateAdminPlatforms(nextDisabled);
      setOverview((prev) => (prev ? { ...prev, disabledPlatforms: res.disabledPlatforms } : prev));
      await fetchOverview();
      showNotice(
        currentlyDisabled
          ? `${PLATFORM_SPECS[platform].name} re-aktive globalman.`
          : `${PLATFORM_SPECS[platform].name} dezaktive globalman.`
      );
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setTogglingPlatform(null);
    }
  };

  const handleSaveMetaConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setActionError(null);
    try {
      const res = await api.updateAdminConfig({ metaConfigId: metaConfigInput.trim() });
      setMetaConfigInput(res.metaConfigId);
      setOverview((prev) => (prev ? { ...prev, metaConfigId: res.metaConfigId } : prev));
      await fetchOverview();
      showNotice(`Meta Login Configuration ID saved (${res.metaConfigId}).`);
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveTikTokVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTiktokVerify(true);
    setActionError(null);
    try {
      await api.saveTikTokVerificationFile({
        filename: tiktokVerifyFilename.trim(),
        content: tiktokVerifyContent.trim(),
      });
      setTiktokVerifyFilename('');
      setTiktokVerifyContent('');
      await fetchOverview();
      showNotice('Fichye verifikasyon TikTok la anrejistre ak pibliye!');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setSavingTiktokVerify(false);
    }
  };

  const handleDeleteTikTokVerify = async (filename: string) => {
    setActionError(null);
    try {
      await api.deleteTikTokVerificationFile(filename);
      await fetchOverview();
      showNotice(`Fichye ${filename} retire.`);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleSaveDomainVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDomainVerify(true);
    setActionError(null);
    try {
      await api.updateDomainVerification({
        google: googleVerifyInput.trim(),
        pinterest: pinterestVerifyInput.trim(),
        facebook: facebookVerifyInput.trim(),
        bing: bingVerifyInput.trim(),
      });
      await fetchOverview();
      showNotice('Kòd verifikasyon domèn yo (Google, Pinterest, Meta, Bing) sove sou tout paj piblik yo!');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setSavingDomainVerify(false);
    }
  };

  const handleCopyFbCallback = async () => {
    if (!overview?.appUrl) return;
    try {
      await navigator.clipboard.writeText(`${overview.appUrl}/auth/social/facebook/callback`);
      setCopiedFbCallback(true);
      setTimeout(() => setCopiedFbCallback(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleBroadcastNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingNotif(true);
    setActionError(null);
    try {
      await api.createAdminNotification({
        title: notifTitle,
        message: notifMessage,
        severity: notifSeverity,
        targetAudience: notifAudience,
        targetEmail: notifAudience === 'user' ? notifTargetEmail : undefined,
      });
      setNotifTitle('');
      setNotifMessage('');
      setNotifTargetEmail('');
      await fetchOverview();
      showNotice('Notifikasyon pibliye bay itilizatè yo!');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setSendingNotif(false);
    }
  };

  const handleDeleteNotification = async (notifId: string) => {
    setBusyNotifId(notifId);
    setActionError(null);
    try {
      await api.deleteAdminNotification(notifId);
      await fetchOverview();
      showNotice('Notifikasyon efase.');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyNotifId(null);
    }
  };

  const handleReplySupportTicket = async (
    ticketId: string,
    nextStatus?: SupportTicketStatus
  ) => {
    setBusyTicketId(ticketId);
    setActionError(null);
    try {
      const draft = replyDrafts[ticketId];
      await api.replyAdminSupportTicket(ticketId, {
        adminReply: draft !== undefined ? draft : undefined,
        status: nextStatus,
      });
      await fetchOverview();
      showNotice(
        nextStatus === 'resolved'
          ? 'Tikè sipò make kòm rezoud!'
          : 'Repons admin nan voye bay itilizatè a.'
      );
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleSaveMasterControls = async (nextOverrides?: Partial<MasterAppControls>) => {
    const payload = { ...controlsDraft, ...(nextOverrides || {}) };
    setControlsDraft(payload);
    setSavingControls(true);
    setActionError(null);
    try {
      const res = await api.updateAdminMasterControls(payload);
      setControlsDraft(res.masterControls);
      await fetchOverview();
      showNotice('Paramèt Kontwòl Total yo sove ak aplike sou tout app la!');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setSavingControls(false);
    }
  };

  const handleUploadInfluAdminFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingInfluFiles(true);
    setActionError(null);
    try {
      const next: InfluAttachment[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const durationSeconds = await readVideoDurationSeconds(file);
        const uploaded = await api.uploadMediaFile(file, durationSeconds);
        next.push(uploaded.attachment);
      }
      setInfluAttachments((prev) => [...prev, ...next].slice(0, 12));
      if (next.length > 0 && influContentType === 'text') {
        const firstKind = next[0].kind;
        if (next.length > 1 && new Set(next.map((a) => a.kind)).size > 1) {
          setInfluContentType('mixed');
        } else if (
          firstKind === 'photo' ||
          firstKind === 'video' ||
          firstKind === 'document' ||
          firstKind === 'archive' ||
          firstKind === 'audio'
        ) {
          setInfluContentType(firstKind);
        }
      }
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan chajman fichye pou Rezo INFLU.');
    } finally {
      setUploadingInfluFiles(false);
    }
  };

  const handlePublishInfluAsAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!influContent.trim() && influAttachments.length === 0) return;
    setPublishingInflu(true);
    setActionError(null);
    setLastInfluPublicUrl(null);
    try {
      const mediaUrls = influAttachments
        .filter((a) => a.kind === 'photo' || a.kind === 'video')
        .map((a) => a.url);
      const { post } = await api.publishToInfluNetwork({
        title: influTitle.trim(),
        content: influContent.trim(),
        mediaUrls,
        attachments: influAttachments,
        contentType: influContentType,
        category: influCategory,
      });
      setInfluTitle('');
      setInfluContent('');
      setInfluAttachments([]);
      setInfluContentType('text');
      setLastInfluPublicUrl(post.publicUrl || `/p/${post.id}`);
      await fetchOverview();
      showNotice(
        `Pibliye sou Rezo INFLU & Akèy Google Piblik! (${post.publicUrl || `/p/${post.id}`})`
      );
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan piblikasyon sou INFLU.');
    } finally {
      setPublishingInflu(false);
    }
  };

  const handleReviewAdmission = async (
    userId: string,
    decision: 'approve' | 'reject' | 'revoke'
  ) => {
    setBusyAdmissionUserId(userId);
    setActionError(null);
    try {
      await api.reviewInfluAdmission(userId, decision);
      await fetchOverview();
      showNotice(
        decision === 'approve'
          ? 'Admisyon pibliye sou Rezo INFLU apwouve!'
          : decision === 'reject'
            ? 'Demand admisyon rejte.'
            : 'Aksè piblikasyon sou Rezo INFLU retire.'
      );
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan mizajou admisyon.');
    } finally {
      setBusyAdmissionUserId(null);
    }
  };

  const handleSaveMonetizationRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRates(true);
    setActionError(null);
    try {
      await api.updateInfluMonetizationRates({
        perViewHtg: Number(ratePerView),
        perLikeHtg: Number(ratePerLike),
        perShareHtg: Number(ratePerShare),
        perSubscribeHtg: Number(ratePerSubscribe),
        htgPerUsd: Number(rateHtgPerUsd),
      });
      await fetchOverview();
      showNotice('Tarif monetizasyon INFLU yo anrejistre ak rekalkile!');
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan sove tarif yo.');
    } finally {
      setSavingRates(false);
    }
  };

  const handleDeleteInfluPost = async (postId: string) => {
    setBusyInfluPostId(postId);
    setActionError(null);
    try {
      await api.deleteAdminInfluPost(postId);
      await fetchOverview();
      showNotice('Piblikasyon Rezo INFLU la retire.');
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan sipresyon.');
    } finally {
      setBusyInfluPostId(null);
    }
  };

  // Detached Admin Login / Initial Claim Screen
  if (!isAuthorizedAdmin) {
    const needsFirstClaim =
      bootstrapStatus && !bootstrapStatus.claimed && !bootstrapStatus.hasEnvPasscode;

    return (
      <div className="min-h-screen bg-[#070A10] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#111724] border border-slate-800 rounded-xl p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <InfluLogo variant="mark" size="md" theme="dark" />
              <div>
                <h1 className="text-sm font-semibold text-white">INFLU Admin & VIP Console</h1>
                <p className="text-xs text-slate-400">
                  Detached administration portal · Email admin sèlman
                </p>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs text-slate-300 space-y-1">
            <div className="font-medium text-white flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              <span>Authorized Admin / Super Admin</span>
            </div>
            <div className="font-mono text-indigo-300">nickdoubleface@gmail.com</div>
            <p className="text-[11px] text-slate-400 pt-1">
              {needsFirstClaim
                ? 'First-run setup: create your Super Admin password to claim console access.'
                : 'Enter your authorized Admin email and password to unlock administration.'}
            </p>
          </div>

          <form onSubmit={handleAdminAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#0B0F17] border border-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                {needsFirstClaim ? 'Create Super Admin Password (min 8 chars)' : 'Password / Passcode'}
              </label>
              <input
                type="password"
                required
                minLength={needsFirstClaim ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#0B0F17] border border-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {authError && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {authLoading
                  ? 'Verifying...'
                  : needsFirstClaim
                    ? 'Claim Super Admin Access'
                    : 'Sign In to Admin Console'}
              </span>
            </button>
          </form>

          <div className="pt-1">
            <GoogleSignInButton
              loading={googleLoading}
              label="Sign in with Google (Admin Email)"
              onClick={async () => {
                setGoogleLoading(true);
                setAuthError(null);
                try {
                  const fb = await signInWithGoogleFirebase();
                  const res = await api.firebaseGoogleLogin(fb.accessToken, fb.idToken);
                  if (res.user.role === 'super_admin' || res.user.role === 'admin') {
                    onAuthenticatedAdmin(res.user);
                  } else {
                    await api.logout().catch(() => {});
                    setAuthError(
                      'Kont Google sa a pa otorize kòm Admin sou platfòm nan.'
                    );
                  }
                } catch (err: any) {
                  const code = err?.code as string | undefined;
                  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
                    setAuthError('Google sign-in popup was closed before completing authorization.');
                  } else if (code === 'auth/popup-blocked') {
                    setAuthError('Please allow popups in your browser to sign in with Google.');
                  } else {
                    setAuthError(err?.message || 'Google sign-in failed.');
                  }
                } finally {
                  setGoogleLoading(false);
                }
              }}
            />
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-between items-center">
            <button
              type="button"
              onClick={onExitToClient}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Client App</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pendingAdmissionsCount = (overview?.users || []).filter(
    (u) => u.influAdmissionStatus === 'pending'
  ).length;

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'influ',
      label: 'Rezo INFLU & Monetizasyon',
      icon: Globe,
      badge: pendingAdmissionsCount || undefined,
    },
    {
      id: 'creators',
      label: 'Creators & Plans',
      icon: Users,
      badge: overview?.users.length,
    },
    {
      id: 'payments',
      label: 'Payments (HTG)',
      icon: CreditCard,
      badge: overview?.stats.pendingPaymentsCount || undefined,
    },
    {
      id: 'content',
      label: 'Content & Live',
      icon: Radio,
      badge: overview?.liveSessions.filter((l) => l.status === 'live').length || undefined,
    },
    { id: 'platforms', label: 'Platform Config', icon: SlidersHorizontal },
    {
      id: 'comms',
      label: 'Notifikasyon & Sipò',
      icon: Bell,
      badge: overview?.stats.openSupportTicketsCount || undefined,
    },
    { id: 'controls', label: 'Kontwòl Total', icon: Shield },
    { id: 'audit', label: 'Audit Log', icon: ClipboardList },
  ];

  const filteredUsers = (overview?.users || []).filter((u) => {
    if (!creatorSearch.trim()) return true;
    const q = creatorSearch.toLowerCase();
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.handle.toLowerCase().includes(q)
    );
  });

  const filteredPosts = (overview?.recentPosts || []).filter((p) => {
    if (categoryFilter === 'all') return true;
    return (p.contentCategory || 'general') === categoryFilter;
  });

  const enabledCustomCount = (overview?.customNetworks || []).filter((n) => n.enabled).length;
  const totalNetworkSlots = 7 + enabledCustomCount;

  return (
    <div className="min-h-screen bg-[#070A10] text-slate-100 flex flex-col">
      {/* Detached Admin Top Bar */}
      <header className="h-14 px-6 border-b border-slate-800 bg-[#0D121D] flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <InfluLogo variant="mark" size="sm" theme="dark" />
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white">INFLU Admin Portal</span>
            <Shield className="w-3.5 h-3.5 text-indigo-400" />
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-semibold">
              <Crown className="w-3 h-3" />
              <span>VIP Par Defo</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden md:inline text-xs font-mono text-indigo-300">
            {currentUser?.email}
          </span>
          <button
            type="button"
            disabled={loadingOverview}
            onClick={fetchOverview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={onExitToClient}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Client Workspace</span>
          </button>
          <button
            type="button"
            onClick={handleSignOutAdmin}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Admin Sub-Navigation */}
      <div className="border-b border-slate-800 bg-[#0B0F17]">
        <div className="max-w-[1440px] mx-auto px-6 flex items-center gap-1 overflow-x-auto py-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                      isActive ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <main className="flex-1 max-w-[1440px] w-full mx-auto p-6 space-y-6">
        {actionNotice && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}
        {actionError && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {loadingOverview && !overview ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Loading platform administration data...
          </div>
        ) : overview ? (
          <>
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Total Creators</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-white">
                      {overview.stats.totalUsers}
                    </div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Starter (500 Gdes)</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-sky-400">
                      {overview.stats.activeStarterCount}
                    </div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Pro (1,000 Gdes)</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-indigo-400">
                      {overview.stats.activeProCount}
                    </div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Monthly Revenue</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
                      {overview.stats.monthlyRevenueHtg.toLocaleString()} Gdes
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      {formatMultiCurrency(overview.stats.monthlyRevenueHtg).htgDollarText} ·{' '}
                      {formatMultiCurrency(overview.stats.monthlyRevenueHtg).usdText}
                    </div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Pending Payments</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-amber-400">
                      {overview.stats.pendingPaymentsCount}
                    </div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Promo & Custom Rezo</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-white">
                      {overview.stats.promotionsCount} / {overview.stats.customNetworksCount}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-mono text-slate-400">
                  {CURRENCY_CONVERSION_NOTE}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Subscription Tier Breakdown */}
                  <div className="lg:col-span-5 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Crown className="w-4 h-4 text-indigo-400" />
                        <span>Abònman & Rezo Disponib</span>
                      </h2>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab('comms')}
                          className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
                        >
                          Lage Notifikasyon →
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('creators')}
                          className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                        >
                          Ajoute Admin / Kreyatè →
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {(['starter_500', 'pro_1000'] as const).map((pid) => {
                        const plan = PLAN_CATALOG[pid];
                        const prices = formatMultiCurrency(plan.priceHtg);
                        const count =
                          pid === 'starter_500'
                            ? overview.stats.activeStarterCount
                            : overview.stats.activeProCount;
                        return (
                          <div
                            key={pid}
                            className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="text-xs font-semibold text-white">
                                {plan.name} · {prices.fullText}
                              </div>
                              <div className="text-[11px] text-slate-400">{plan.description}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-lg font-bold font-mono tabular-nums text-white">
                                {count}
                              </div>
                              <div className="text-[10px] text-slate-400">aktif</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Recent Audit Activity */}
                  <div className="lg:col-span-7 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Activity className="w-4 h-4 text-indigo-400" />
                        <span>Dènye Aksyon Administrasyon</span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('audit')}
                        className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                      >
                        Tout Istorik →
                      </button>
                    </div>
                    {overview.auditLogs.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Poko gen aksyon ki anrejistre.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {overview.auditLogs.slice(0, 6).map((log) => (
                          <div
                            key={log.id}
                            className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[11px] text-indigo-400 mr-2">
                                {log.action}
                              </span>
                              <span className="text-slate-300 truncate">{log.detail}</span>
                            </div>
                            <span className="text-[11px] text-slate-500 whitespace-nowrap font-mono">
                              {new Date(log.createdAt).toLocaleTimeString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: REZO INFLU, ADMISYON & MONETIZASYON (SUPER ADMIN EXCLUSIVE) */}
            {activeTab === 'influ' && (
              <div className="space-y-6">
                {!isStrictSuperAdmin ? (
                  <div className="bg-[#111724] border border-amber-500/30 rounded-xl p-6 text-center space-y-2">
                    <Lock className="w-6 h-6 text-amber-400 mx-auto" />
                    <div className="text-sm font-semibold text-white">
                      Fonksyon Rezève Sèlman pou Super Admin (nickdoubleface@gmail.com)
                    </div>
                    <p className="text-xs text-slate-400">
                      Apwobasyon admisyon, piblikasyon ofisyèl sou akèy Google piblik la, ak tarif monetizasyon yo kontwole sèlman pa Super Admin nan.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* INFLU Network KPI Row */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                        <div className="text-xs text-slate-400 mb-1">Revni Rezo INFLU</div>
                        <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
                          {(overview.influMonetization?.totalRevenueHtg || 0).toLocaleString()} HTG
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          ${(overview.influMonetization?.totalRevenueUsd || 0).toFixed(2)} USD
                        </div>
                      </div>
                      <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                        <div className="text-xs text-slate-400 mb-1">Piblikasyon Google SEO</div>
                        <div className="text-2xl font-bold font-mono tabular-nums text-white">
                          {overview.stats.influNetworkPostsCount || 0}
                        </div>
                        <a
                          href="/feed"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-indigo-400 hover:underline inline-flex items-center gap-1 mt-1"
                        >
                          <span>Ouvri /feed</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                        <div className="text-xs text-slate-400 mb-1">Odyans Abòne INFLU</div>
                        <div className="text-2xl font-bold font-mono tabular-nums text-indigo-400">
                          {overview.stats.influSubscribersCount || 0}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {(overview.influMonetization?.totalUniqueVisitors || 0).toLocaleString()} vizitè inik
                        </div>
                      </div>
                      <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                        <div className="text-xs text-slate-400 mb-1">Demand Admisyon</div>
                        <div className="text-2xl font-bold font-mono tabular-nums text-amber-400">
                          {pendingAdmissionsCount}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {overview.users.filter((u) => u.canPublishToInflu).length} kreyatè otorize
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Publish directly onto INFLU Network & Google Public Home */}
                      <form
                        onSubmit={handlePublishInfluAsAdmin}
                        className="lg:col-span-7 bg-[#111724] border border-indigo-500/30 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                              <Globe className="w-4 h-4 text-indigo-400" />
                              <span>Pibliye sou INFLU an tan ke Rezo (Akèy Google Piblik)</span>
                            </h2>
                            <p className="text-[11px] text-slate-400">
                              Chak piblikasyon Super Admin ale dirèkteman sou /feed, sitemap.xml Google, ak bar mayetik la.
                            </p>
                          </div>
                          <a
                            href="/feed"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 text-[11px] font-semibold"
                          >
                            <span>Akèy Piblik</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Tit Piblikasyon (Google SEO)
                            </label>
                            <input
                              type="text"
                              value={influTitle}
                              onChange={(e) => setInfluTitle(e.target.value)}
                              placeholder="Ex: Anons Ofisyèl Super Admin INFLU..."
                              className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">Tip</label>
                              <select
                                value={influContentType}
                                onChange={(e) => setInfluContentType(e.target.value as InfluContentType)}
                                className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                              >
                                <option value="text">Tèks</option>
                                <option value="photo">Foto (Tout Kalite)</option>
                                <option value="video">Videyo (Limit 02:00:00)</option>
                                <option value="live">Live</option>
                                <option value="document">Dokiman (PDF/Word/Excel...)</option>
                                <option value="archive">ZIP / Achiv</option>
                                <option value="audio">Odyo</option>
                                <option value="mixed">Melanje (Tout Kalite)</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">Kategori</label>
                              <select
                                value={influCategory}
                                onChange={(e) =>
                                  setInfluCategory(e.target.value as PostContentCategory)
                                }
                                className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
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
                          rows={4}
                          value={influContent}
                          onChange={(e) => setInfluContent(e.target.value)}
                          placeholder="Ekri konteni ki pral pibliye sou Rezo INFLU ak sou akèy Google piblik la..."
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white resize-none"
                        />

                        {influAttachments.length > 0 && (
                          <div className="space-y-1.5">
                            {influAttachments.map((att, idx) => (
                              <div
                                key={`${att.url}-${idx}`}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {att.kind === 'video' ? (
                                    <Film className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                  ) : att.kind === 'archive' ? (
                                    <FileArchive className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  ) : att.kind === 'audio' ? (
                                    <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  ) : (
                                    <FileText className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                  )}
                                  <span className="text-slate-200 truncate">{att.name}</span>
                                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                    {att.kind.toUpperCase()}
                                    {att.sizeBytes ? ` · ${formatFileSize(att.sizeBytes)}` : ''}
                                    {att.durationSeconds ? ` · ${formatDurationHms(att.durationSeconds)}` : ''}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setInfluAttachments((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="text-slate-400 hover:text-red-400"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {lastInfluPublicUrl && (
                          <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs text-emerald-300">
                            <span>Pibliye! Lyen Google SEO: {lastInfluPublicUrl}</span>
                            <a
                              href={lastInfluPublicUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 underline font-semibold"
                            >
                              <span>Louvri</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 hover:border-indigo-500 text-xs text-slate-200 cursor-pointer">
                            <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                            <span>
                              {uploadingInfluFiles
                                ? 'Ap chaje fichye...'
                                : 'Ajoute Foto, Videyo (02:00:00), Dokiman, ZIP...'}
                            </span>
                            <input
                              type="file"
                              accept="*/*"
                              multiple
                              disabled={uploadingInfluFiles}
                              className="hidden"
                              onChange={(e) => {
                                handleUploadInfluAdminFiles(e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>

                          <button
                            type="submit"
                            disabled={
                              publishingInflu ||
                              uploadingInfluFiles ||
                              (!influContent.trim() && influAttachments.length === 0)
                            }
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {publishingInflu
                                ? 'Ap Pibliye...'
                                : 'Pibliye sou INFLU & Google Piblik'}
                            </span>
                          </button>
                        </div>
                      </form>

                      {/* Monetization Rates Configurator */}
                      <form
                        onSubmit={handleSaveMonetizationRates}
                        className="lg:col-span-5 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-center gap-2">
                          <Coins className="w-4 h-4 text-emerald-400" />
                          <div>
                            <h2 className="text-sm font-semibold text-white">
                              Tarif Monetizasyon (HTG / USD)
                            </h2>
                            <p className="text-[11px] text-slate-400">
                              Ajiste konbyen chak piblikasyon rapòte pa vi, liké, partage, ak abòne.
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              HTG pa Vi
                            </label>
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              value={ratePerView}
                              onChange={(e) => setRatePerView(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              HTG pa Liké
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={ratePerLike}
                              onChange={(e) => setRatePerLike(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              HTG pa Repartager / Share
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={ratePerShare}
                              onChange={(e) => setRatePerShare(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              HTG pa Abòne
                            </label>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              value={ratePerSubscribe}
                              onChange={(e) => setRatePerSubscribe(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            To Konvèsyon (HTG pou $1 USD)
                          </label>
                          <input
                            type="number"
                            step="1"
                            min="1"
                            value={rateHtgPerUsd}
                            onChange={(e) => setRateHtgPerUsd(e.target.value)}
                            className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={savingRates}
                          className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          {savingRates ? 'Ap Anrejistre...' : 'Sove & Rekalkile Monetizasyon'}
                        </button>
                      </form>
                    </div>

                    {/* Admissions Management Table */}
                    <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                        <div>
                          <h2 className="text-sm font-semibold text-white">
                            Demand Admisyon & Kontwòl Aksè Rezo INFLU
                          </h2>
                          <p className="text-[11px] text-slate-400">
                            Bay lòt kreyatè oswa admin aksè pou yo pibliye sou Rezo INFLU, oswa retire aksè a nenpòt lè.
                          </p>
                        </div>
                        <span className="text-xs font-mono text-amber-400">
                          {pendingAdmissionsCount} annatant
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                            <tr>
                              <th className="py-3 px-5 font-medium">Itilizatè</th>
                              <th className="py-3 px-4 font-medium">Estati Admisyon</th>
                              <th className="py-3 px-4 font-medium">Rezon Demand lan</th>
                              <th className="py-3 px-5 font-medium text-right">Aksyon Super Admin</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {overview.users.map((u) => {
                              const isPrimarySuper = u.role === 'super_admin';
                              const busy = busyAdmissionUserId === u.id;
                              return (
                                <tr key={u.id} className="hover:bg-slate-900/40">
                                  <td className="py-3 px-5">
                                    <div className="font-semibold text-white">{u.displayName}</div>
                                    <div className="text-[11px] text-slate-400">
                                      {u.email} · {u.role}
                                    </div>
                                  </td>
                                  <td className="py-3 px-4">
                                    {isPrimarySuper ? (
                                      <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[11px] font-semibold">
                                        Super Admin (Tout Aksè)
                                      </span>
                                    ) : u.canPublishToInflu ? (
                                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[11px] font-semibold">
                                        Otorize (Apwouve)
                                      </span>
                                    ) : u.influAdmissionStatus === 'pending' ? (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[11px] font-semibold">
                                        Demand Annatant
                                      </span>
                                    ) : u.influAdmissionStatus === 'rejected' ? (
                                      <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-400 text-[11px] font-semibold">
                                        Refize
                                      </span>
                                    ) : (
                                      <span className="text-slate-500 text-[11px]">Pa gen aksè</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-[11px] text-slate-300 max-w-[340px] whitespace-pre-wrap break-words">
                                    {u.influAdmissionNote || '—'}
                                  </td>
                                  <td className="py-3 px-5 text-right">
                                    {isPrimarySuper ? (
                                      <span className="text-[11px] text-slate-500">Pwoteje</span>
                                    ) : (
                                      <div className="inline-flex items-center gap-1.5">
                                        {!u.canPublishToInflu ? (
                                          <>
                                            <button
                                              type="button"
                                              disabled={busy}
                                              onClick={() => handleReviewAdmission(u.id, 'approve')}
                                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-semibold"
                                            >
                                              Apwouve Aksè
                                            </button>
                                            {u.influAdmissionStatus === 'pending' && (
                                              <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => handleReviewAdmission(u.id, 'reject')}
                                                className="px-2.5 py-1 rounded border border-red-500/40 text-red-400 hover:bg-red-500/10 text-[11px] font-semibold"
                                              >
                                                Rejte
                                              </button>
                                            )}
                                          </>
                                        ) : (
                                          <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => handleReviewAdmission(u.id, 'revoke')}
                                            className="px-2.5 py-1 rounded border border-amber-500/40 text-amber-300 hover:bg-amber-500/10 text-[11px] font-semibold"
                                          >
                                            Retire Aksè
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* INFLU Network Posts & Per-Post Monetization Ledger */}
                    <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-white">
                          Piblikasyon Rezo INFLU & Revni pa Pòs (
                          {overview.influMonetization?.posts.length || 0})
                        </h2>
                        <span className="text-xs font-mono text-emerald-400">
                          Total: {(overview.influMonetization?.totalRevenueHtg || 0).toLocaleString()} HTG
                        </span>
                      </div>

                      {!overview.influMonetization ||
                      overview.influMonetization.posts.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400">
                          Poko gen piblikasyon sou Rezo INFLU. Sèvi ak fòm anlè a pou pibliye premye a!
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                              <tr>
                                <th className="py-3 px-5 font-medium">Otè & Tit</th>
                                <th className="py-3 px-4 font-medium text-right">Vi / Vizitè</th>
                                <th className="py-3 px-4 font-medium text-right">Angajman</th>
                                <th className="py-3 px-4 font-medium text-right">Revni</th>
                                <th className="py-3 px-5 font-medium text-right">Aksyon</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {overview.influMonetization.posts.map((post) => (
                                <tr key={post.id} className="hover:bg-slate-900/40">
                                  <td className="py-3 px-5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-semibold text-white truncate max-w-[240px]">
                                        {post.title || post.content.slice(0, 55)}
                                      </span>
                                      {post.isFeaturedAdmin && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                                          Admin
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      {post.authorName} · {post.contentType}
                                    </div>
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono text-slate-300">
                                    <span className="inline-flex items-center gap-1">
                                      <Eye className="w-3 h-3 text-sky-400" />
                                      {post.viewsCount}/{post.uniqueVisitorsCount}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono text-slate-300">
                                    <span className="inline-flex items-center gap-1 mr-2">
                                      <Heart className="w-3 h-3 text-rose-400" />
                                      {post.likesCount}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <Repeat2 className="w-3 h-3 text-emerald-400" />
                                      {post.resharesCount + post.sharesCount}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-400">
                                    {post.revenueHtg.toLocaleString()} HTG (${post.revenueUsd.toFixed(2)})
                                  </td>
                                  <td className="py-3 px-5 text-right">
                                    <div className="inline-flex items-center gap-2">
                                      <a
                                        href={`/p/${encodeURIComponent(post.id)}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="px-2 py-1 rounded border border-slate-700 text-indigo-300 hover:border-indigo-500 text-[11px]"
                                      >
                                        Paj Google
                                      </a>
                                      <button
                                        type="button"
                                        disabled={busyInfluPostId === post.id}
                                        onClick={() => handleDeleteInfluPost(post.id)}
                                        className="p-1.5 rounded border border-slate-700 text-slate-400 hover:text-red-400"
                                        title="Efase piblikasyon INFLU"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 2: CREATORS, ADMINS & PLANS */}
            {activeTab === 'creators' && (
              <div className="space-y-5">
                {/* Add Another Admin (VIP by Default) */}
                <form
                  onSubmit={handleCreateAdminAccount}
                  className="bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-indigo-400" />
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          Ajoute yon Lòt Admin (VIP Par Defo)
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Nenpòt Admin ou ajoute gen akse VIP Full Access ak tout kontwòl administrasyon otomatikman.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Non Admin</label>
                      <input
                        type="text"
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        placeholder="Alex Admin"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Email Admin *</label>
                      <input
                        type="email"
                        required
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="admin2@influ.app"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Modpas (min 6 car.)</label>
                      <input
                        type="password"
                        minLength={6}
                        value={newAdminPassword}
                        onChange={(e) => setNewAdminPassword(e.target.value)}
                        placeholder="Opsyonèl pou Google login"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creatingAdmin}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {creatingAdmin ? 'Ap kreye...' : '+ Ajoute Admin (VIP)'}
                    </button>
                  </div>
                </form>

                <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-400" />
                      <h2 className="text-sm font-semibold text-white">
                        Kreyatè, Admin & Jere Plan Abònman
                      </h2>
                      <span className="text-xs font-mono text-slate-400">
                        ({filteredUsers.length}/{overview.users.length})
                      </span>
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={creatorSearch}
                        onChange={(e) => setCreatorSearch(e.target.value)}
                        placeholder="Chèche email, non, @handle..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-3 px-5 font-medium">Kont</th>
                          <th className="py-3 px-4 font-medium">Wòl / VIP</th>
                          <th className="py-3 px-4 font-medium">Plan (Gdes / USD)</th>
                          <th className="py-3 px-4 font-medium text-right">Rezo</th>
                          <th className="py-3 px-4 font-medium text-right">Pòs</th>
                          <th className="py-3 px-5 font-medium text-right">Aksyon</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {filteredUsers.map((u) => {
                          const isPrimarySuper =
                            u.role === 'super_admin' ||
                            u.email.toLowerCase() === 'nickdoubleface@gmail.com';
                          const isBusy = busyUserId === u.id;
                          return (
                            <tr key={u.id} className="hover:bg-slate-900/40">
                              <td className="py-3 px-5">
                                <div className="font-semibold text-white">{u.displayName}</div>
                                <div className="text-[11px] text-slate-400">
                                  {u.email} · <span className="font-mono">{u.handle}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {isPrimarySuper ? (
                                    <span className="inline-flex items-center gap-1 text-indigo-400 font-semibold">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Super Admin</span>
                                    </span>
                                  ) : (
                                    <select
                                      disabled={isBusy}
                                      value={u.role}
                                      onChange={(e) =>
                                        handleChangeUserRole(
                                          u.id,
                                          u.accountStatus,
                                          e.target.value as UserRole
                                        )
                                      }
                                      className="px-2 py-1 text-[11px] rounded bg-[#0B0F17] border border-slate-700 text-white"
                                    >
                                      <option value="creator">Creator</option>
                                      <option value="admin">Admin</option>
                                    </select>
                                  )}
                                  {u.isVip && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                                      <Crown className="w-3 h-3" />
                                      <span>VIP</span>
                                    </span>
                                  )}
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                      u.accountStatus === 'suspended'
                                        ? 'bg-red-500/15 text-red-400'
                                        : 'bg-emerald-500/15 text-emerald-400'
                                    }`}
                                  >
                                    {u.accountStatus}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <select
                                  disabled={isBusy || isPrimarySuper}
                                  value={u.subscriptionPlan}
                                  onChange={(e) =>
                                    handleChangeUserPlan(u.id, e.target.value as SubscriptionPlanId)
                                  }
                                  className="px-2.5 py-1.5 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                                >
                                  <option value="none">Pa gen plan (0 Gdes)</option>
                                  <option value="starter_500">500 Gdes ($0.71 USD)</option>
                                  <option value="pro_1000">1,000 Gdes ($1.43 USD · Full)</option>
                                </select>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                                {u.connectedCount}/{totalNetworkSlots}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                                {u.postsCount}
                              </td>
                              <td className="py-3 px-5 text-right">
                                {!isPrimarySuper ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleToggleUserVip(u.id, !u.isVip)}
                                      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                                        u.isVip
                                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                          : 'border-slate-700 text-slate-300 hover:border-amber-500/40'
                                      }`}
                                      title="Toggle VIP Full Access"
                                    >
                                      <Crown className="w-3 h-3" />
                                      <span>{u.isVip ? 'VIP' : '+VIP'}</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleToggleUserStatus(u.id, u.accountStatus, u.role)
                                      }
                                      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                                        u.accountStatus === 'active'
                                          ? 'border-amber-500/30 text-amber-400 hover:bg-amber-500/10'
                                          : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                                      }`}
                                    >
                                      {u.accountStatus === 'active' ? (
                                        <>
                                          <Ban className="w-3 h-3" />
                                          <span>Sispann</span>
                                        </>
                                      ) : (
                                        <>
                                          <UserCheck className="w-3 h-3" />
                                          <span>Aktive</span>
                                        </>
                                      )}
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleDeleteUser(u.id)}
                                      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                                        confirmDeleteUserId === u.id
                                          ? 'bg-red-600 border-red-600 text-white'
                                          : 'border-slate-700 text-slate-400 hover:text-red-400 hover:border-red-500/40'
                                      }`}
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>
                                        {confirmDeleteUserId === u.id ? 'Konfime?' : 'Efase'}
                                      </span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-500">Pwoteje</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PAYMENTS (HTG / $HT / USD) */}
            {activeTab === 'payments' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Revni Chak Mwa</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
                      {formatMultiCurrency(overview.stats.monthlyRevenueHtg).fullText}
                    </div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Abòne 500 Gdes / 1,000 Gdes</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-white">
                      {overview.stats.activeStarterCount} / {overview.stats.activeProCount}
                    </div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Peman an Atant</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-amber-400">
                      {overview.stats.pendingPaymentsCount}
                    </div>
                  </div>
                </div>

                {/* MonCash / NatCash Receiving Numbers & MonCash Business API Config */}
                <form
                  onSubmit={handleSavePaymentConfig}
                  className="bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-red-400" />
                        <span>Konfigirasyon Nimewo MonCash / NatCash & Lyen Callback</span>
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Kliyan yo ap wè nimewo sa yo pou voye kòb la, epi y ap soumèt referans SMS la pou ou konfime anba a.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                          overview.paymentConfig?.moncashApiConfigured
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {overview.paymentConfig?.moncashApiConfigured
                          ? 'MonCash API Secrets Konfigure'
                          : 'Mete MONCASH_CLIENT_ID & SECRET nan Secrets'}
                      </span>
                      {overview.paymentConfig?.moncashApiConfigured && (
                        <button
                          type="button"
                          disabled={testingMoncash}
                          onClick={handleTestMonCash}
                          className="px-3 py-1 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-200 font-medium"
                        >
                          {testingMoncash ? 'Tès...' : 'Teste MonCash API'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">
                        Nimewo MonCash Resepsyon
                      </label>
                      <input
                        type="text"
                        value={moncashNumberInput}
                        onChange={(e) => setMoncashNumberInput(e.target.value)}
                        placeholder="+509 3700-0000"
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">
                        Nimewo NatCash Resepsyon
                      </label>
                      <input
                        type="text"
                        value={natcashNumberInput}
                        onChange={(e) => setNatcashNumberInput(e.target.value)}
                        placeholder="+509 4000-0000"
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">
                        Non Benefisyè (Kont ou)
                      </label>
                      <input
                        type="text"
                        value={beneficiaryNameInput}
                        onChange={(e) => setBeneficiaryNameInput(e.target.value)}
                        placeholder="INFLU Publishing Hub"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">
                        Mòd MonCash API
                      </label>
                      <select
                        value={moncashModeInput}
                        onChange={(e) =>
                          setMoncashModeInput(e.target.value === 'sandbox' ? 'sandbox' : 'live')
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="live">Live (Pwodiksyon)</option>
                        <option value="sandbox">Sandbox (Tès)</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 space-y-1.5 text-[11px] text-slate-300">
                    <div>
                      <span className="text-slate-400">MonCash Callback URL *:</span>{' '}
                      <code className="font-mono text-indigo-300 select-all">
                        {(overview.appUrl || window.location.origin).replace(/\/$/, '')}/api/payments/moncash/callback
                      </code>
                    </div>
                    <div>
                      <span className="text-slate-400">MonCash Alert URL:</span>{' '}
                      <code className="font-mono text-indigo-300 select-all">
                        {(overview.appUrl || window.location.origin).replace(/\/$/, '')}/api/payments/moncash/alert
                      </code>
                    </div>
                    <div className="text-slate-400 pt-1">
                      <strong>Kijan pou w konfime peman nimewo dirèk yo:</strong> Lè yon kliyan voye lajan sou nimewo MonCash/NatCash ou, li antre <strong>ID/Referans SMS</strong> la. Peman an parèt anba a ak estati <strong>pending</strong>; ou verifye SMS la sou telefòn ou epi klike <strong>Approve</strong> (oswa <strong>Verifye API</strong> pou MonCash Business).
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-indigo-400" />
                          <span>Tranzak Payment Gateway (Resevwa Lajan & Payouts Live)</span>
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Lajan abònman Tranzak yo pral tonbe dirèk sou metòd peman ou konfigire nan{' '}
                          <a
                            href="https://dashboard.tranzak.co/customer/payment-methods"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-indigo-400 hover:underline font-medium"
                          >
                            dashboard.tranzak.co/customer/payment-methods
                          </a>
                          .
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                            overview.paymentConfig?.tranzakApiConfigured
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {overview.paymentConfig?.tranzakApiConfigured
                            ? `Tranzak API Aktif (${overview.paymentConfig.tranzakWebhookConfigured ? 'Webhook Signe' : 'Sans Webhook Secret'})`
                            : 'Mete TRANZAK_APP_ID & TRANZAK_APP_KEY nan Secrets'}
                        </span>
                        {overview.paymentConfig?.tranzakApiConfigured && (
                          <button
                            type="button"
                            disabled={testingTranzak}
                            onClick={handleTestTranzak}
                            className="px-3 py-1 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-200 font-medium"
                          >
                            {testingTranzak ? 'Tès...' : 'Teste Tranzak API'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Mòd Tranzak API
                        </label>
                        <select
                          value={tranzakModeInput}
                          onChange={(e) =>
                            setTranzakModeInput(e.target.value === 'sandbox' ? 'sandbox' : 'live')
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[#111724] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="live">Live (Pwodiksyon — dsapi.tranzak.me)</option>
                          <option value="sandbox">Sandbox (Tès — sandbox.dsapi.tranzak.me)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Deviz Checkout Tranzak
                        </label>
                        <select
                          value={tranzakCurrencyInput}
                          onChange={(e) =>
                            setTranzakCurrencyInput(e.target.value === 'USD' ? 'USD' : 'HTG')
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[#111724] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="HTG">HTG (500 / 1,000 Gdes · MonCash/NatCash)</option>
                          <option value="USD">USD ($0.71 / $1.43 · Kat Visa/Mastercard)</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1 text-[11px] text-slate-300">
                      <div>
                        <span className="text-slate-400">Tranzak Return / Callback URL *:</span>{' '}
                        <code className="font-mono text-indigo-300 select-all">
                          {(overview.appUrl || window.location.origin).replace(/\/$/, '')}/api/payments/tranzak/return
                        </code>
                      </div>
                      <div>
                        <span className="text-slate-400">Tranzak Cancel URL:</span>{' '}
                        <code className="font-mono text-indigo-300 select-all">
                          {(overview.appUrl || window.location.origin).replace(/\/$/, '')}/api/payments/tranzak/cancel
                        </code>
                      </div>
                      <div>
                        <span className="text-slate-400">Tranzak Webhook URL (POST):</span>{' '}
                        <code className="font-mono text-indigo-300 select-all">
                          {(overview.appUrl || window.location.origin).replace(/\/$/, '')}/api/payments/tranzak/webhook
                        </code>
                      </div>
                      <div className="text-slate-400 pt-1">
                        <strong>Secrets sèvè pou w mete lè w pase Live:</strong>{' '}
                        <code className="font-mono text-slate-200">TRANZAK_APP_ID</code>,{' '}
                        <code className="font-mono text-slate-200">TRANZAK_APP_KEY</code>, ak (opsyonèl pou siyati){' '}
                        <code className="font-mono text-slate-200">TRANZAK_WEBHOOK_SECRET</code>.
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingPaymentConfig}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                    >
                      {savingPaymentConfig ? 'Anrejistreman...' : 'Anrejistre Konfigirasyon Peman Yo'}
                    </button>
                  </div>
                </form>

                <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-indigo-400" />
                      <span>Tranzaksyon Plan Abònman (MonCash / NatCash / Tranzak / Card)</span>
                    </h2>
                    <span className="text-xs font-mono text-slate-400">
                      {overview.payments.length} peman
                    </span>
                  </div>

                  {overview.payments.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      Poko gen tranzaksyon abònman ki anrejistre.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                          <tr>
                            <th className="py-3 px-5 font-medium">Kreyatè</th>
                            <th className="py-3 px-4 font-medium">Plan</th>
                            <th className="py-3 px-4 font-medium">Montan</th>
                            <th className="py-3 px-4 font-medium">Metòd & Referans</th>
                            <th className="py-3 px-4 font-medium">Estati</th>
                            <th className="py-3 px-5 font-medium text-right">Revizyon</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {overview.payments.map((pay) => {
                            const isBusy = busyPaymentId === pay.id;
                            return (
                              <tr key={pay.id} className="hover:bg-slate-900/40">
                                <td className="py-3 px-5">
                                  <div className="font-semibold text-white">
                                    {pay.userName || pay.userId}
                                  </div>
                                  <div className="text-[11px] text-slate-400">{pay.userEmail}</div>
                                </td>
                                <td className="py-3 px-4 font-medium text-slate-200">
                                  {PLAN_CATALOG[pay.planId]?.name || pay.planId}
                                </td>
                                <td className="py-3 px-4 font-mono tabular-nums text-emerald-400 font-semibold">
                                  {pay.amountHtg.toLocaleString()} Gdes
                                </td>
                                <td className="py-3 px-4">
                                  <div>
                                    <span className="text-slate-200">{pay.paymentMethod}</span>
                                    <span className="ml-2 font-mono text-[11px] text-slate-300">
                                      {pay.referenceCode}
                                    </span>
                                  </div>
                                  {(pay.payerPhone || pay.transactionId) && (
                                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                      {pay.payerPhone ? `Tel: ${pay.payerPhone}` : ''}
                                      {pay.payerPhone && pay.transactionId ? ' · ' : ''}
                                      {pay.transactionId ? `Txn: ${pay.transactionId}` : ''}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                                      pay.status === 'active'
                                        ? 'bg-emerald-500/15 text-emerald-400'
                                        : pay.status === 'pending'
                                          ? 'bg-amber-500/15 text-amber-400'
                                          : 'bg-red-500/15 text-red-400'
                                    }`}
                                  >
                                    {pay.status}
                                  </span>
                                </td>
                                <td className="py-3 px-5 text-right">
                                  {pay.status === 'pending' ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      {pay.paymentMethod === 'MonCash' &&
                                        overview.paymentConfig?.moncashApiConfigured &&
                                        (pay.orderId || pay.transactionId) && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleVerifyMonCashPayment(pay.id)}
                                            className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                                          >
                                            Verifye API
                                          </button>
                                        )}
                                      {pay.paymentMethod === 'Tranzak' &&
                                        overview.paymentConfig?.tranzakApiConfigured &&
                                        pay.transactionId && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleVerifyTranzakPayment(pay.id)}
                                            className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                                          >
                                            Verifye Tranzak
                                          </button>
                                        )}
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleReviewPayment(pay.id, 'approve')}
                                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleReviewPayment(pay.id, 'reject')}
                                        className="px-2.5 py-1 rounded border border-red-500/40 text-red-400 hover:bg-red-500/10 text-[11px] font-semibold"
                                      >
                                        Reject
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-slate-500 font-mono">
                                      {pay.reviewedAt
                                        ? new Date(pay.reviewedAt).toLocaleDateString()
                                        : 'Konfime'}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: CONTENT & LIVE */}
            {activeTab === 'content' && (
              <div className="space-y-6">
                {/* Live Broadcast Monitor */}
                <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Radio className="w-4 h-4 text-red-400" />
                      <span>Siveyans Diffizyon Live yo</span>
                    </h2>
                    <span className="text-xs font-mono text-slate-400">
                      {overview.liveSessions.length} konfigirasyon
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-3 px-5 font-medium">Kreyatè</th>
                          <th className="py-3 px-4 font-medium">Tit Live la</th>
                          <th className="py-3 px-4 font-medium">Platfòm</th>
                          <th className="py-3 px-4 font-medium">Estati</th>
                          <th className="py-3 px-4 font-medium text-right">Peak Viewers</th>
                          <th className="py-3 px-5 font-medium text-right">Kontwòl</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {overview.liveSessions.map((live) => (
                          <tr key={live.id} className="hover:bg-slate-900/40">
                            <td className="py-3 px-5">
                              <div className="font-semibold text-white">{live.displayName}</div>
                              <div className="text-[11px] text-slate-400">{live.userEmail}</div>
                            </td>
                            <td className="py-3 px-4 text-slate-200">{live.title}</td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1.5">
                                {live.platforms.map((p) => (
                                  <PlatformIcon
                                    key={p}
                                    platform={p}
                                    className={`w-3.5 h-3.5 ${getPlatformColorClass(p)}`}
                                  />
                                ))}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                                  live.status === 'live'
                                    ? 'bg-red-500/20 text-red-400'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {live.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                              {live.peakViewers.toLocaleString()}
                            </td>
                            <td className="py-3 px-5 text-right">
                              {live.status === 'live' ? (
                                <button
                                  type="button"
                                  disabled={busyStreamId === live.id}
                                  onClick={() => handleForceStopStream(live.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-[11px] font-semibold"
                                >
                                  <Square className="w-3 h-3" />
                                  <span>Force Stop</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-500">Idle</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Global Content Moderation Feed */}
                <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold text-white">
                      Moderasyon Piblikasyon yo (pa Kategori)
                    </h2>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="all">Tout Kategori yo</option>
                      {CONTENT_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-3 px-5 font-medium">Kreyatè</th>
                          <th className="py-3 px-4 font-medium">Fòma / Kategori</th>
                          <th className="py-3 px-4 font-medium">Konteni</th>
                          <th className="py-3 px-4 font-medium">Estati</th>
                          <th className="py-3 px-4 font-medium text-right">Rezo</th>
                          <th className="py-3 px-5 font-medium text-right">Aksyon</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {filteredPosts.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-900/40">
                            <td className="py-3 px-5 whitespace-nowrap">
                              <div className="font-medium text-white">{p.displayName}</div>
                              <div className="text-[11px] text-slate-400">{p.userEmail}</div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-mono text-[11px] text-indigo-300">{p.format}</div>
                              <div className="text-[11px] text-slate-400 capitalize">
                                {p.contentCategory || 'general'}
                              </div>
                            </td>
                            <td className="py-3 px-4 max-w-md truncate text-slate-300">
                              <div className="flex items-center gap-2">
                                <span className="truncate">{p.title || p.content}</span>
                                {p.autoPromoted && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-[10px] font-semibold shrink-0">
                                    <Sparkles className="w-3 h-3" />
                                    <span>Auto-Promoted</span>
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 capitalize text-slate-300">{p.status}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                              {p.platformsCount}
                            </td>
                            <td className="py-3 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeletePost(p.id)}
                                className="p-1.5 rounded-lg border border-slate-700 text-slate-400 hover:text-red-400 hover:border-red-500/40 transition-colors"
                                title="Remove post"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Auto-Promotion Campaigns Monitor */}
                <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Rocket className="w-4 h-4 text-indigo-400" />
                      <span>Kanpay Pwomosyon Otomatik (Plan 1,000 Gdes / VIP)</span>
                    </h2>
                    <span className="text-xs font-mono text-slate-400">
                      {overview.promotions.length} kanpay
                    </span>
                  </div>
                  {overview.promotions.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Poko gen kanpay pwomosyon otomatik ki lanse.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800">
                      {overview.promotions.slice(0, 12).map((promo) => (
                        <div
                          key={promo.id}
                          className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-semibold text-white truncate">
                              {promo.headline}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {promo.displayName || promo.userEmail} · {promo.targetType.toUpperCase()} ·{' '}
                              {promo.channels.join(', ')}
                            </div>
                          </div>
                          <div className="text-right shrink-0 font-mono">
                            <div className="text-emerald-400 font-semibold">
                              +{promo.boostReach.toLocaleString()} Reach
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {new Date(promo.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: PLATFORM CONFIG, CUSTOM NETWORKS & GLOBAL TOGGLES */}
            {activeTab === 'platforms' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold text-white">
                          Meta Business Login Config (v27.0)
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          Applied automatically to Facebook Login & Instagram Business linking
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-emerald-400">config_id active</span>
                    </div>

                    <form onSubmit={handleSaveMetaConfig} className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1">
                          Meta Developer Configuration ID
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            value={metaConfigInput}
                            onChange={(e) => setMetaConfigInput(e.target.value)}
                            placeholder="1199598359270805"
                            className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <button
                            type="submit"
                            disabled={savingConfig}
                            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                          >
                            {savingConfig ? 'Saving...' : 'Save ID'}
                          </button>
                        </div>
                      </div>
                    </form>

                    {overview.appUrl && (
                      <div className="space-y-1">
                        <div className="text-[11px] text-slate-400">Facebook OAuth Callback URI</div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            readOnly
                            value={`${overview.appUrl}/auth/social/facebook/callback`}
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-slate-300"
                          />
                          <button
                            type="button"
                            onClick={handleCopyFbCallback}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 text-[11px] font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                          >
                            {copiedFbCallback ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedFbCallback ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <div>
                        <h3 className="text-xs font-semibold text-white">
                          TikTok URL Property Verification (.txt)
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Chwazi <strong>Préfixe d&apos;URL</strong> nan TikTok Developer, telechaje fichye siyati a, epi kole non li ak tèks li isit la.
                        </p>
                      </div>
                      <form onSubmit={handleSaveTikTokVerify} className="space-y-2">
                        <input
                          type="text"
                          required
                          value={tiktokVerifyFilename}
                          onChange={(e) => setTiktokVerifyFilename(e.target.value)}
                          placeholder="Non fichye (egz. tiktokAbCdEf12345.txt)"
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            value={tiktokVerifyContent}
                            onChange={(e) => setTiktokVerifyContent(e.target.value)}
                            placeholder="tiktok-developers-site-verification=..."
                            className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <button
                            type="submit"
                            disabled={savingTiktokVerify}
                            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            {savingTiktokVerify ? 'Saving...' : 'Publish'}
                          </button>
                        </div>
                      </form>
                      {overview.tiktokVerificationFiles && overview.tiktokVerificationFiles.length > 0 && (
                        <div className="space-y-1.5">
                          {overview.tiktokVerificationFiles.map((f) => (
                            <div
                              key={f.filename}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-[11px]"
                            >
                              <div className="min-w-0 truncate font-mono text-emerald-400">
                                /{f.filename} · /uploads/{f.filename}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteTikTokVerify(f.filename)}
                                className="text-red-400 hover:text-red-300 shrink-0 font-semibold"
                              >
                                Retire
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <div>
                        <h3 className="text-xs font-semibold text-white">
                          SEO &amp; Verifikasyon Domèn (Google, Pinterest, Meta, Bing)
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Kole sèlman kòd <code className="text-indigo-300">content=&quot;...&quot;</code> la pou w verifye domèn nan nan Google Search Console, Pinterest Claim, Meta Domain, ak Bing Webmaster.
                        </p>
                      </div>
                      <form onSubmit={handleSaveDomainVerify} className="space-y-2">
                        <input
                          type="text"
                          value={googleVerifyInput}
                          onChange={(e) => setGoogleVerifyInput(e.target.value)}
                          placeholder="Google Search Console (google-site-verification)"
                          className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                        />
                        <input
                          type="text"
                          value={pinterestVerifyInput}
                          onChange={(e) => setPinterestVerifyInput(e.target.value)}
                          placeholder="Pinterest Domain Claim (p:domain_verify)"
                          className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                        />
                        <input
                          type="text"
                          value={facebookVerifyInput}
                          onChange={(e) => setFacebookVerifyInput(e.target.value)}
                          placeholder="Meta / Facebook Domain Verification"
                          className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={bingVerifyInput}
                            onChange={(e) => setBingVerifyInput(e.target.value)}
                            placeholder="Bing Webmaster (msvalidate.01)"
                            className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          />
                          <button
                            type="submit"
                            disabled={savingDomainVerify}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            {savingDomainVerify ? 'Saving...' : 'Sove Tags'}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>

                  <div className="lg:col-span-7 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-4">
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        Kontwòl Global Rezo yo & OAuth Readiness
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        Aktive oswa dezaktive nenpòt platfòm pou tout itilizatè yo an tan reyèl.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {ALL_PLATFORMS.map((p) => {
                        const ready = overview.envReadiness[p];
                        const isDisabled = overview.disabledPlatforms.includes(p);
                        const isToggling = togglingPlatform === p;
                        return (
                          <div
                            key={p}
                            className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                              isDisabled
                                ? 'bg-[#0B0F17]/60 border-red-500/30'
                                : 'bg-[#0B0F17] border-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <PlatformIcon
                                platform={p}
                                className={`w-4 h-4 ${getPlatformColorClass(p)}`}
                              />
                              <div>
                                <div className="text-xs font-semibold text-white">
                                  {PLATFORM_SPECS[p].name}
                                </div>
                                <div
                                  className={`text-[11px] ${
                                    ready ? 'text-emerald-400' : 'text-slate-400'
                                  }`}
                                >
                                  {ready ? 'Live API Ready' : 'Sandbox Bridge'}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => handleToggleGlobalPlatform(p)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                isDisabled
                                  ? 'border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20'
                                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                              }`}
                            >
                              <Power className="w-3 h-3" />
                              <span>{isDisabled ? 'Disabled' : 'Enabled'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Add Custom Social Network */}
                <div className="bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-5">
                  <div>
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Plus className="w-4 h-4 text-indigo-400" />
                      <span>Ajoute yon Nouvo Rezo Sosyal (Admin Only)</span>
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Tout rezo ou ajoute isit la vin disponib pou itilizatè Full Access (1,000 Gdes / VIP) nan Konpozè, Kont, ak Analiz.
                    </p>
                  </div>

                  <form onSubmit={handleCreateCustomNetwork} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-slate-400 mb-1">Non Rezo a *</label>
                      <input
                        type="text"
                        required
                        value={netName}
                        onChange={(e) => setNetName(e.target.value)}
                        placeholder="Threads, Bluesky, Kick..."
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] text-slate-400 mb-1">OAuth / Portal URL</label>
                      <input
                        type="url"
                        value={netOauthUrl}
                        onChange={(e) => setNetOauthUrl(e.target.value)}
                        placeholder="https://threads.net/oauth/authorize"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-400 mb-1">Max Chars</label>
                      <input
                        type="number"
                        min={100}
                        max={50000}
                        value={netMaxChars}
                        onChange={(e) => setNetMaxChars(Number(e.target.value) || 2000)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] text-slate-400 mb-1">Koulè</label>
                      <input
                        type="color"
                        value={netAccent}
                        onChange={(e) => setNetAccent(e.target.value)}
                        className="w-full h-9 rounded-lg bg-[#0B0F17] border border-slate-800 cursor-pointer"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={creatingNet}
                        className="w-full px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {creatingNet ? 'Adding...' : '+ Ajoute Rezo'}
                      </button>
                    </div>

                    <div className="sm:col-span-12 flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={netTextOnly}
                          onChange={(e) => setNetTextOnly(e.target.checked)}
                        />
                        <span>Text Only</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={netImages}
                          onChange={(e) => setNetImages(e.target.checked)}
                        />
                        <span>Photo / Image</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={netVideo}
                          onChange={(e) => setNetVideo(e.target.checked)}
                        />
                        <span>Video</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={netLive}
                          onChange={(e) => setNetLive(e.target.checked)}
                        />
                        <span>Go Live</span>
                      </label>
                    </div>
                  </form>

                  {overview.customNetworks.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-slate-800">
                      {overview.customNetworks.map((net) => {
                        const busy = busyNetId === net.id;
                        return (
                          <div
                            key={net.id}
                            className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: net.accentHex }}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">
                                  {net.name}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400 truncate">
                                  {net.slug} · {[
                                    net.supportsTextOnly && 'Text',
                                    net.supportsImages && 'Photo',
                                    net.supportsVideo && 'Video',
                                    net.supportsLive && 'Live',
                                  ]
                                    .filter(Boolean)
                                    .join('/')}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleCustomNetwork(net.id, !net.enabled)}
                                className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                                  net.enabled
                                    ? 'border-emerald-500/40 text-emerald-400'
                                    : 'border-red-500/40 text-red-400'
                                }`}
                              >
                                {net.enabled ? 'On' : 'Off'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteCustomNetwork(net.id)}
                                className="p-1.5 rounded border border-slate-700 text-slate-400 hover:text-red-400"
                                title="Delete network"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 6: NOTIFIKASYON & SIPÒ */}
            {activeTab === 'comms' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Broadcast Notification Form */}
                  <form
                    onSubmit={handleBroadcastNotification}
                    className="lg:col-span-5 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-indigo-400" />
                      <div>
                        <h2 className="text-sm font-semibold text-white">
                          Lage yon Notifikasyon Bay Itilizatè yo
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          Mesaj sa ap parèt touswit nan bouton klòch Notifikasyon itilizatè yo.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Tit Notifikasyon an *
                      </label>
                      <input
                        type="text"
                        required
                        value={notifTitle}
                        onChange={(e) => setNotifTitle(e.target.value)}
                        placeholder="Ex: Nouvo mizajou Live Studio ak MonCash!"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Tip</label>
                        <select
                          value={notifSeverity}
                          onChange={(e) =>
                            setNotifSeverity(e.target.value as NotificationSeverity)
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                        >
                          <option value="info">Anons (Info)</option>
                          <option value="success">Siksè</option>
                          <option value="warning">Enpòtan / Avètisman</option>
                          <option value="promo">Pwomosyon / Of</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Sib (Ki moun)</label>
                        <select
                          value={notifAudience}
                          onChange={(e) =>
                            setNotifAudience(e.target.value as NotificationAudience)
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                        >
                          <option value="all">Tout Itilizatè yo</option>
                          <option value="pro_1000">Plan Pro (1,000 Gdes / VIP)</option>
                          <option value="starter_500">Plan Essentiel (500 Gdes)</option>
                          <option value="user">Yon Itilizatè Espesifik</option>
                        </select>
                      </div>
                    </div>

                    {notifAudience === 'user' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Email Itilizatè a *
                        </label>
                        <input
                          type="email"
                          required
                          value={notifTargetEmail}
                          onChange={(e) => setNotifTargetEmail(e.target.value)}
                          placeholder="kreyate@egzanp.com"
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Mesaj la *</label>
                      <textarea
                        required
                        rows={4}
                        value={notifMessage}
                        onChange={(e) => setNotifMessage(e.target.value)}
                        placeholder="Ekri detay anons oswa enfòmasyon ou vle pataje ak kreyatè yo..."
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={sendingNotif}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sendingNotif ? 'Ap voye...' : 'Lage Notifikasyon Kounye a'}</span>
                    </button>
                  </form>

                  {/* Sent Notifications History */}
                  <div className="lg:col-span-7 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Bell className="w-4 h-4 text-indigo-400" />
                        <span>Notifikasyon ki Lage ({overview.notifications.length})</span>
                      </h2>
                    </div>

                    {overview.notifications.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">
                        Ou poko lage okenn notifikasyon. Sèvi ak fòm agòch la pou voye premye anons ou.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {overview.notifications.map((n) => (
                          <div
                            key={n.id}
                            className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-white">{n.title}</span>
                                <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-[10px] font-mono uppercase">
                                  {n.severity}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                                  Sib: {n.targetAudience}
                                  {n.targetEmail ? ` (${n.targetEmail})` : ''}
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 whitespace-pre-wrap">
                                {n.message}
                              </p>
                              <div className="text-[10px] font-mono text-slate-500">
                                {new Date(n.createdAt).toLocaleString()} · Pa {n.createdBy}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busyNotifId === n.id}
                              onClick={() => handleDeleteNotification(n.id)}
                              title="Efase notifikasyon"
                              className="p-1.5 rounded-lg border border-slate-700 text-slate-400 hover:text-red-400 hover:border-red-500/40 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Support Tickets Inbox */}
                <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <LifeBuoy className="w-4 h-4 text-emerald-400" />
                      <span>Demann Sipò Itilizatè yo ({overview.supportTickets.length})</span>
                    </h2>
                    <span className="text-xs font-mono text-amber-400">
                      {overview.supportTickets.filter((t) => t.status === 'open').length} annatant
                    </span>
                  </div>

                  {overview.supportTickets.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      Poko gen okenn demann sipò itilizatè yo voye.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800">
                      {overview.supportTickets.map((t) => {
                        const draftValue =
                          replyDrafts[t.id] !== undefined ? replyDrafts[t.id] : t.adminReply;
                        const busy = busyTicketId === t.id;
                        return (
                          <div key={t.id} className="p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-semibold text-white">{t.subject}</div>
                                <div className="text-[11px] text-slate-400">
                                  {t.userName} ({t.userEmail}) · Kategori: {t.category} ·{' '}
                                  {new Date(t.createdAt).toLocaleString()}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold border uppercase ${
                                  t.status === 'resolved'
                                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                    : t.status === 'answered'
                                      ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
                                      : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                }`}
                              >
                                {t.status}
                              </span>
                            </div>

                            <p className="text-xs text-slate-300 bg-[#0B0F17] border border-slate-800 rounded-lg p-3 whitespace-pre-wrap">
                              {t.message}
                            </p>

                            <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
                              <textarea
                                rows={2}
                                value={draftValue}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                                }
                                placeholder="Ekri repons ou bay itilizatè a isit la..."
                                className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white resize-none"
                              />
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleReplySupportTicket(t.id, 'answered')}
                                  className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                                >
                                  Voye Repons
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleReplySupportTicket(t.id, 'resolved')}
                                  className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 text-emerald-300 text-xs font-semibold whitespace-nowrap"
                                >
                                  Make Rezoud
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 7: KONTWÒL TOTAL SOU APP LA */}
            {activeTab === 'controls' && (
              <div className="space-y-6">
                <div className="bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Shield className="w-5 h-5 text-indigo-400" />
                      <div>
                        <h2 className="text-sm font-semibold text-white">
                          Kontwòl Total sou Tout Aplikasyon INFLU
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          Kontwole disponiblite platfòm nan, enskripsyon, Konseye IA, difizyon Live, ak pwomosyon otomatik an tan reyèl. Admins toujou kenbe aksè konplè.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingControls}
                      onClick={() => handleSaveMasterControls()}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                    >
                      {savingControls ? 'Ap anrejistre...' : 'Anrejistre Tout Paramèt'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Maintenance Mode */}
                    <div
                      className={`p-4 rounded-xl border space-y-3 ${
                        controlsDraft.maintenanceMode
                          ? 'bg-red-950/20 border-red-500/40'
                          : 'bg-[#0B0F17] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <AlertTriangle
                            className={`w-4 h-4 ${
                              controlsDraft.maintenanceMode ? 'text-red-400' : 'text-slate-400'
                            }`}
                          />
                          <div>
                            <div className="text-xs font-semibold text-white">
                              Mòd Antretyen (Maintenance Mode)
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Fèmen piblikasyon ak Live pou itilizatè nòmal pandan mizajou.
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={savingControls}
                          onClick={() =>
                            handleSaveMasterControls({
                              maintenanceMode: !controlsDraft.maintenanceMode,
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            controlsDraft.maintenanceMode
                              ? 'border-red-500 bg-red-600 text-white'
                              : 'border-slate-700 bg-slate-800 text-slate-300'
                          }`}
                        >
                          {controlsDraft.maintenanceMode ? 'AKTIVE' : 'DEAKTIVE'}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={controlsDraft.maintenanceMessage}
                        onChange={(e) =>
                          setControlsDraft((prev) => ({
                            ...prev,
                            maintenanceMessage: e.target.value,
                          }))
                        }
                        placeholder="Mesaj ki parèt pou itilizatè yo lè antretyen an aktive..."
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#111724] border border-slate-800 text-white"
                      />
                    </div>

                    {/* Registrations Toggle */}
                    <div className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <UserPlus className="w-4 h-4 text-sky-400 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-white">
                            Enskripsyon Nouvo Kreyatè
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Otorize oswa bloke kreyasyon nouvo kont sou paj antre a.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingControls}
                        onClick={() =>
                          handleSaveMasterControls({
                            registrationsEnabled: !controlsDraft.registrationsEnabled,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shrink-0 ${
                          controlsDraft.registrationsEnabled
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-red-500/40 bg-red-500/15 text-red-300'
                        }`}
                      >
                        {controlsDraft.registrationsEnabled ? 'Ouvè' : 'Fèmen'}
                      </button>
                    </div>

                    {/* AI Influencer Coach Toggle */}
                    <div className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Bot className="w-4 h-4 text-indigo-400 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-white">
                            Chatbot Konseye Enfliyansè IA
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Aktive oswa mete an poz konseye entèlijan an pou kreyatè yo.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingControls}
                        onClick={() =>
                          handleSaveMasterControls({
                            aiCoachEnabled: !controlsDraft.aiCoachEnabled,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shrink-0 ${
                          controlsDraft.aiCoachEnabled
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-red-500/40 bg-red-500/15 text-red-300'
                        }`}
                      >
                        {controlsDraft.aiCoachEnabled ? 'Aktive' : 'Fèmen'}
                      </button>
                    </div>

                    {/* Live Streaming Global Toggle */}
                    <div className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Radio className="w-4 h-4 text-rose-400 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-white">
                            Difizyon Live Multi-Platfòm Global
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Koupe oswa ouvri tout difizyon Live pou kreyatè yo an tan reyèl.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingControls}
                        onClick={() =>
                          handleSaveMasterControls({
                            liveStreamingEnabled: !controlsDraft.liveStreamingEnabled,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shrink-0 ${
                          controlsDraft.liveStreamingEnabled
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-red-500/40 bg-red-500/15 text-red-300'
                        }`}
                      >
                        {controlsDraft.liveStreamingEnabled ? 'Aktive' : 'Fèmen'}
                      </button>
                    </div>

                    {/* Auto-Promote Global Toggle */}
                    <div className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3 md:col-span-2">
                      <div className="flex items-center gap-2.5">
                        <Rocket className="w-4 h-4 text-amber-400 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-white">
                            Pwomosyon Otomatik Global (Plan Pro / VIP)
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Kontwole si kreyatè Pro yo ka lanse kanpay pwomosyon otomatik lè yap pibliye oswa fè Live.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingControls}
                        onClick={() =>
                          handleSaveMasterControls({
                            autoPromoteGlobalEnabled: !controlsDraft.autoPromoteGlobalEnabled,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shrink-0 ${
                          controlsDraft.autoPromoteGlobalEnabled
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-red-500/40 bg-red-500/15 text-red-300'
                        }`}
                      >
                        {controlsDraft.autoPromoteGlobalEnabled ? 'Aktive' : 'Fèmen'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick Admin Command Links */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('creators')}
                    className="p-4 rounded-xl bg-[#111724] border border-slate-800 hover:border-indigo-500/50 text-left space-y-1 transition-colors"
                  >
                    <div className="text-xs font-semibold text-white">Ajoute Admin & VIP</div>
                    <div className="text-[11px] text-slate-400">
                      Ajoute nouvo admin, sispann kont, oswa bay aksè VIP.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="p-4 rounded-xl bg-[#111724] border border-slate-800 hover:border-indigo-500/50 text-left space-y-1 transition-colors"
                  >
                    <div className="text-xs font-semibold text-white">MonCash & NatCash</div>
                    <div className="text-[11px] text-slate-400">
                      Chanje nimewo resepsyon ak verifye peman yo.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('platforms')}
                    className="p-4 rounded-xl bg-[#111724] border border-slate-800 hover:border-indigo-500/50 text-left space-y-1 transition-colors"
                  >
                    <div className="text-xs font-semibold text-white">Rezo & Nouvo Platfòm</div>
                    <div className="text-[11px] text-slate-400">
                      Fèmen/louvri nenpòt rezo oswa ajoute nouvo rezo sosyal.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('comms')}
                    className="p-4 rounded-xl bg-[#111724] border border-slate-800 hover:border-indigo-500/50 text-left space-y-1 transition-colors"
                  >
                    <div className="text-xs font-semibold text-white">Notifikasyon & Sipò</div>
                    <div className="text-[11px] text-slate-400">
                      Lage anons bay tout moun epi reponn tikè sipò.
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 8: AUDIT LOG */}
            {activeTab === 'audit' && (
              <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-indigo-400" />
                    <span>Jounal Sekirite & Aksyon Super Admin</span>
                  </h2>
                  <span className="text-xs font-mono text-slate-400">
                    {overview.auditLogs.length} evènman
                  </span>
                </div>

                {overview.auditLogs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Poko gen evènman anrejistre nan jounal la.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-3 px-5 font-medium">Dat / Lè</th>
                          <th className="py-3 px-4 font-medium">Admin</th>
                          <th className="py-3 px-4 font-medium">Aksyon</th>
                          <th className="py-3 px-4 font-medium">Sib</th>
                          <th className="py-3 px-5 font-medium">Detay</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {overview.auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-900/40">
                            <td className="py-3 px-5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td className="py-3 px-4 font-mono text-indigo-300">{log.adminEmail}</td>
                            <td className="py-3 px-4 font-mono font-semibold text-white">
                              {log.action}
                            </td>
                            <td className="py-3 px-4 text-slate-400 capitalize">{log.targetType}</td>
                            <td className="py-3 px-5 text-slate-200">{log.detail}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
};
