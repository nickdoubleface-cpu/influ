import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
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
  Flag,
  Gift,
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
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { api, setSessionToken } from '../lib/api';
import { signInWithGoogleFirebase } from '../lib/firebaseGoogleAuth';
import { formatDurationHms, formatFileSize, readVideoDurationSeconds } from '../lib/mediaUtils';
import {
  ALL_PLATFORMS,
  AdCampaignRequest,
  AdPlacement,
  AdRequestStatus,
  AdminOverviewData,
  CONTENT_CATEGORIES,
  CreditActionCosts,
  CreditPricingConfig,
  InfluAttachment,
  InfluContentType,
  KRYPTINFLU_HTG_RATE,
  MasterAppControls,
  NotificationAudience,
  NotificationSeverity,
  PLAN_CATALOG,
  PLATFORM_SPECS,
  PlatformActivityCategory,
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
  const [visitorSearch, setVisitorSearch] = useState('');
  const [visitorTypeFilter, setVisitorTypeFilter] = useState<
    'all' | 'registered' | 'public' | 'online'
  >('all');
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

  // Custom Domain & HTTPS Configuration (influ.com)
  const [domainHostInput, setDomainHostInput] = useState('influ.com');
  const [domainHttpsInput, setDomainHttpsInput] = useState(true);
  const [forceCanonicalSharesInput, setForceCanonicalSharesInput] = useState(true);
  const [savingDomainConfig, setSavingDomainConfig] = useState(false);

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

  // Super Admin Credit Wallet & Pricing Configuration (Creators vs Other Admins)
  const [creditPricingDraft, setCreditPricingDraft] = useState<CreditPricingConfig>({
    packPriceHtg: 50,
    packCredits: 10,
    creatorCosts: {
      publishPost: 3,
      publishInflu: 3,
      startLive: 5,
      autoPromote: 4,
      adRequest: 2,
    },
    otherAdminCosts: {
      publishPost: 3,
      publishInflu: 3,
      startLive: 5,
      autoPromote: 4,
      adRequest: 2,
    },
  });
  const [savingCreditPricing, setSavingCreditPricing] = useState(false);
  const [busyCreditTxId, setBusyCreditTxId] = useState<string | null>(null);
  const [creditAdjustTarget, setCreditAdjustTarget] = useState<{
    userId: string;
    displayName: string;
    currentBalance: number;
  } | null>(null);
  const [creditAdjustOp, setCreditAdjustOp] = useState<'add' | 'deduct' | 'set'>('add');
  const [creditAdjustAmount, setCreditAdjustAmount] = useState('10');
  const [creditAdjustNote, setCreditAdjustNote] = useState('');
  const [savingCreditAdjust, setSavingCreditAdjust] = useState(false);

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
  const [influPriceHtg, setInfluPriceHtg] = useState('0');
  const [influAttachments, setInfluAttachments] = useState<InfluAttachment[]>([]);
  const [uploadingInfluFiles, setUploadingInfluFiles] = useState(false);
  const [publishingInflu, setPublishingInflu] = useState(false);
  const [lastInfluPublicUrl, setLastInfluPublicUrl] = useState<string | null>(null);
  const [busyAdmissionUserId, setBusyAdmissionUserId] = useState<string | null>(null);
  const [busyInfluPostId, setBusyInfluPostId] = useState<string | null>(null);
  const [ratePerPost, setRatePerPost] = useState('5');
  const [ratePerView, setRatePerView] = useState('0.25');
  const [ratePerLike, setRatePerLike] = useState('1.5');
  const [ratePerShare, setRatePerShare] = useState('3');
  const [ratePerSubscribe, setRatePerSubscribe] = useState('10');
  const [rateHtgPerUsd, setRateHtgPerUsd] = useState('700');
  const [savingRates, setSavingRates] = useState(false);
  const [creatorShareInput, setCreatorShareInput] = useState('80');
  const [adsensePublisherInput, setAdsensePublisherInput] = useState('');
  const [savingRealSettings, setSavingRealSettings] = useState(false);
  const [busyContentTxId, setBusyContentTxId] = useState<string | null>(null);
  const [busyWithdrawalId, setBusyWithdrawalId] = useState<string | null>(null);
  const [withdrawalRefDrafts, setWithdrawalRefDrafts] = useState<Record<string, string>>({});

  // Ads & Christmas APK Promo State (Super Admin)
  const [adTitle, setAdTitle] = useState('');
  const [adDescription, setAdDescription] = useState('');
  const [adCtaLabel, setAdCtaLabel] = useState('Dekouvri');
  const [adTargetUrl, setAdTargetUrl] = useState('/apk');
  const [adVideoUrl, setAdVideoUrl] = useState('');
  const [adImageUrl, setAdImageUrl] = useState('');
  const [uploadingAdMedia, setUploadingAdMedia] = useState(false);
  const [adSponsorName, setAdSponsorName] = useState('INFLU Sponsorize');
  const [adPlacement, setAdPlacement] = useState<AdPlacement['placement']>('all');
  const [creatingAd, setCreatingAd] = useState(false);
  const [busyAdId, setBusyAdId] = useState<string | null>(null);
  const [adRequestNotes, setAdRequestNotes] = useState<Record<string, string>>({});
  const [busyAdRequestId, setBusyAdRequestId] = useState<string | null>(null);
  const [christmasPromoEnabled, setChristmasPromoEnabled] = useState(true);
  const [apkDownloadUrl, setApkDownloadUrl] = useState('');
  const [ayrshareFutureMode, setAyrshareFutureMode] = useState(true);
  const [savingChristmasConfig, setSavingChristmasConfig] = useState(false);
  const [copiedPaymentField, setCopiedPaymentField] = useState<string | null>(null);
  const [claimAmountHtgInput, setClaimAmountHtgInput] = useState('');
  const [claimNoteInput, setClaimNoteInput] = useState('');
  const [claimingWallet, setClaimingWallet] = useState(false);
  const [withdrawAmountKriInput, setWithdrawAmountKriInput] = useState('');
  const [withdrawMethodInput, setWithdrawMethodInput] = useState<
    'DirectVault' | 'Tranzak' | 'MonCash' | 'NatCash'
  >('DirectVault');
  const [withdrawAccountInput, setWithdrawAccountInput] = useState('');
  const [withdrawingWallet, setWithdrawingWallet] = useState(false);
  const [resolvingLedgerId, setResolvingLedgerId] = useState<string | null>(null);
  const [activityFilter, setActivityFilter] = useState<'all' | PlatformActivityCategory>('all');
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);
  const [exportingDump, setExportingDump] = useState(false);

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
      if (data.domainConfig) {
        setDomainHostInput(data.domainConfig.domain || 'influ.com');
        setDomainHttpsInput(Boolean(data.domainConfig.httpsEnabled));
        setForceCanonicalSharesInput(Boolean(data.domainConfig.forceCanonicalShareLinks));
      }
      if (data.paymentConfig) {
        setMoncashNumberInput(data.paymentConfig.moncashNumber || '');
        setNatcashNumberInput(data.paymentConfig.natcashNumber || '');
        setBeneficiaryNameInput(data.paymentConfig.beneficiaryName || 'INFLU Publishing Hub');
        setMoncashModeInput(data.paymentConfig.moncashMode || 'live');
        setTranzakModeInput(data.paymentConfig.tranzakMode || 'live');
        setTranzakCurrencyInput(data.paymentConfig.tranzakCurrency || 'HTG');
        setCreatorShareInput(String(data.paymentConfig.creatorSharePercent ?? 80));
        setAdsensePublisherInput(data.paymentConfig.adsensePublisherId || '');
      }
      if (data.masterControls) {
        setControlsDraft(data.masterControls);
      }
      if (data.influMonetization?.rates) {
        setRatePerPost(String(data.influMonetization.rates.perPostHtg ?? 5));
        setRatePerView(String(data.influMonetization.rates.perViewHtg));
        setRatePerLike(String(data.influMonetization.rates.perLikeHtg));
        setRatePerShare(String(data.influMonetization.rates.perShareHtg));
        setRatePerSubscribe(String(data.influMonetization.rates.perSubscribeHtg));
        setRateHtgPerUsd(String(data.influMonetization.rates.htgPerUsd));
      }
      if (data.christmasConfig) {
        setChristmasPromoEnabled(Boolean(data.christmasConfig.christmasPromoEnabled));
        setApkDownloadUrl(data.christmasConfig.apkDownloadUrl || '');
        setAyrshareFutureMode(Boolean(data.christmasConfig.ayrshareFutureMode));
      }
      if (data.creditPricing) {
        setCreditPricingDraft(data.creditPricing);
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

  const handleCopyPaymentValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPaymentField(key);
      setTimeout(() => setCopiedPaymentField((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      setActionError('Pa kapab kopye lyen an otomatikman.');
    }
  };

  const handleCreateRecoverySnapshot = async () => {
    setCreatingSnapshot(true);
    setActionError(null);
    try {
      const res = await api.triggerAdminRecoverySnapshot();
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              platformActivity: res.platformActivity,
              recoverySummary: res.recoverySummary,
            }
          : prev
      );
      await fetchOverview();
      showNotice(`Checkpoint WAL ak backup "${res.filename}" anrejistre avèk siksè!`);
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan kreyasyon backup la.');
    } finally {
      setCreatingSnapshot(false);
    }
  };

  const handleDownloadRecoveryExport = async () => {
    setExportingDump(true);
    setActionError(null);
    try {
      await api.downloadAdminRecoveryExport();
      showNotice('Fichye rekiperasyon tout done ak aktivite yo telechaje!');
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab telechaje fichye backup la.');
    } finally {
      setExportingDump(false);
    }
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

  const handleSaveCreditPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCreditPricing(true);
    setActionError(null);
    try {
      const res = await api.updateAdminCreditPricing(creditPricingDraft);
      setCreditPricingDraft(res.pricing);
      await fetchOverview();
      showNotice(
        `Pri kredi yo anrejistre (${res.pricing.packPriceHtg} Gdes = ${res.pricing.packCredits} Kredi)!`
      );
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab sove pri kredi yo.');
    } finally {
      setSavingCreditPricing(false);
    }
  };

  const handleQuickGrantCredits = async (
    userId: string,
    amountCredits: number,
    operation: 'add' | 'deduct' | 'set' = 'add',
    note?: string
  ) => {
    setBusyUserId(userId);
    setActionError(null);
    try {
      const res = await api.adjustAdminUserCredits(userId, {
        mode: operation,
        creditsAmount: amountCredits,
        note: note || `Ajisteman admin (${operation} ${amountCredits} kredi)`,
      });
      await fetchOverview();
      showNotice(`Balans kredi mete sou ${res.balanceAfter} Kredi.`);
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab ajiste kredi yo.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSubmitCreditAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditAdjustTarget) return;
    setSavingCreditAdjust(true);
    setActionError(null);
    try {
      const amt = Number(creditAdjustAmount);
      const res = await api.adjustAdminUserCredits(creditAdjustTarget.userId, {
        mode: creditAdjustOp,
        creditsAmount: Number.isFinite(amt) ? amt : 0,
        note: creditAdjustNote.trim() || undefined,
      });
      setCreditAdjustTarget(null);
      setCreditAdjustNote('');
      await fetchOverview();
      showNotice(`Balans kredi ${creditAdjustTarget.displayName} mete sou ${res.balanceAfter} Kredi.`);
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab ajiste kredi yo.');
    } finally {
      setSavingCreditAdjust(false);
    }
  };

  const handleReviewCreditTransaction = async (
    txId: string,
    decision: 'approve' | 'reject'
  ) => {
    setBusyCreditTxId(txId);
    setActionError(null);
    try {
      const res = await api.reviewAdminCreditTransaction(txId, decision);
      await fetchOverview();
      showNotice(
        decision === 'approve'
          ? `Rechaj apwouve! Nouvo balans itilizatè: ${res.transaction.balanceAfter} Kredi.`
          : 'Rechaj kredi a refize.'
      );
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab trete demand rechaj kredi a.');
    } finally {
      setBusyCreditTxId(null);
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

  const handleSaveDomainConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDomainConfig(true);
    setActionError(null);
    try {
      const res = await api.updateAdminDomainConfig({
        domain: domainHostInput.trim().toLowerCase() || 'influ.com',
        httpsEnabled: domainHttpsInput,
        forceCanonicalShareLinks: forceCanonicalSharesInput,
      });
      setDomainHostInput(res.domainConfig.domain);
      setDomainHttpsInput(res.domainConfig.httpsEnabled);
      setForceCanonicalSharesInput(res.domainConfig.forceCanonicalShareLinks);
      await fetchOverview();
      showNotice(`Domèn ofisyèl mete sou ${res.domainConfig.canonicalUrl} ak HTTPS aktive!`);
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab sove konfigirasyon domèn nan.');
    } finally {
      setSavingDomainConfig(false);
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
        priceHtg: Number(influPriceHtg) >= 25 ? Math.round(Number(influPriceHtg)) : 0,
      });
      setInfluTitle('');
      setInfluContent('');
      setInfluAttachments([]);
      setInfluContentType('text');
      setInfluPriceHtg('0');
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
        perPostHtg: Number(ratePerPost),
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

  const handleSaveRealMonetizationSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRealSettings(true);
    setActionError(null);
    try {
      await api.updateAdminRealMonetizationSettings({
        creatorSharePercent: Number(creatorShareInput),
        adsensePublisherId: adsensePublisherInput.trim(),
      });
      await fetchOverview();
      showNotice('Paramèt Pataj Kreyatè ak Google AdSense yo anrejistre!');
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab anrejistre paramèt reyèl yo.');
    } finally {
      setSavingRealSettings(false);
    }
  };

  const handleReviewContentTx = async (txId: string, decision: 'approve' | 'reject') => {
    setBusyContentTxId(txId);
    setActionError(null);
    try {
      await api.reviewAdminContentTransaction(txId, decision);
      await fetchOverview();
      showNotice(
        decision === 'approve'
          ? 'Peman konteni reyèl konfime ak bous kredite!'
          : 'Tranzaksyon konteni refize.'
      );
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab trete tranzaksyon konteni an.');
    } finally {
      setBusyContentTxId(null);
    }
  };

  const handleResolveCreatorWithdrawal = async (
    withdrawalId: string,
    action: 'paid' | 'reject'
  ) => {
    setBusyWithdrawalId(withdrawalId);
    setActionError(null);
    try {
      const ref = (withdrawalRefDrafts[withdrawalId] || '').trim();
      await api.resolveAdminCreatorWithdrawal(withdrawalId, {
        action,
        payoutReference: ref || undefined,
      });
      await fetchOverview();
      showNotice(
        action === 'paid'
          ? 'Retrè kreyatè a make kòm peye!'
          : 'Retrè a refize e kòb la retounen nan bous kreyatè a.'
      );
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab trete demand retrè kreyatè a.');
    } finally {
      setBusyWithdrawalId(null);
    }
  };

  const handleClaimKryptinflu = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimingWallet(true);
    setActionError(null);
    try {
      const parsedAmount = claimAmountHtgInput.trim() ? Number(claimAmountHtgInput.trim()) : undefined;
      const res = await api.claimKryptinfluWallet({
        amountHtg: parsedAmount,
        note: claimNoteInput.trim() || undefined,
      });
      setOverview((prev) => (prev ? { ...prev, kryptinfluWallet: res.wallet } : prev));
      setClaimAmountHtgInput('');
      setClaimNoteInput('');
      showNotice(
        `Ankese ${res.entry.amountHtg.toLocaleString()} HTG → +${res.entry.amountKri.toFixed(4)} Kryptinflu nan bous ou!`
      );
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab ankese kòb la nan bous Kryptinflu la.');
    } finally {
      setClaimingWallet(false);
    }
  };

  const handleWithdrawKryptinflu = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawingWallet(true);
    setActionError(null);
    try {
      const res = await api.withdrawKryptinfluWallet({
        amountKri: Number(withdrawAmountKriInput),
        payoutMethod: withdrawMethodInput,
        payoutAccount: withdrawAccountInput.trim() || undefined,
      });
      setOverview((prev) => (prev ? { ...prev, kryptinfluWallet: res.wallet } : prev));
      setWithdrawAmountKriInput('');
      setWithdrawAccountInput('');
      showNotice(
        `Retrè ${res.entry.amountKri.toFixed(4)} KRI (${res.entry.amountHtg.toLocaleString()} HTG) anrejistre pou ${withdrawMethodInput}!`
      );
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab soumèt retrè Kryptinflu a.');
    } finally {
      setWithdrawingWallet(false);
    }
  };

  const handleResolveKryptinfluWithdrawal = async (
    entryId: string,
    action: 'settle' | 'cancel'
  ) => {
    setResolvingLedgerId(entryId);
    setActionError(null);
    try {
      const res = await api.resolveKryptinfluWithdrawal(entryId, action);
      setOverview((prev) => (prev ? { ...prev, kryptinfluWallet: res.wallet } : prev));
      showNotice(
        action === 'cancel'
          ? `Retrè anile epi ${res.entry.amountKri.toFixed(4)} KRI ranbouse nan bous Kryptinflu ou!`
          : `Retrè ${res.entry.amountKri.toFixed(4)} KRI (${res.entry.amountHtg.toLocaleString()} HTG) konfime!`
      );
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab mete estati retrè Kryptinflu a ajou.');
    } finally {
      setResolvingLedgerId(null);
    }
  };

  const handleUploadAdMedia = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingAdMedia(true);
    setActionError(null);
    try {
      const durationSeconds = await readVideoDurationSeconds(file);
      const uploaded = await api.uploadMediaFile(file, durationSeconds);
      if (uploaded.attachment.kind === 'video') {
        setAdVideoUrl(uploaded.attachment.url);
        showNotice('Videyo piblisite a chaje ak siksè!');
      } else if (uploaded.attachment.kind === 'photo') {
        setAdImageUrl(uploaded.attachment.url);
        showNotice('Imaj piblisite a chaje ak siksè!');
      } else {
        setActionError('Chwazi yon fichye videyo (MP4, WebM, MOV) oswa foto pou piblisite a.');
      }
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan chajman medya piblisite a.');
    } finally {
      setUploadingAdMedia(false);
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adTitle.trim() && !adVideoUrl.trim() && !adImageUrl.trim()) return;
    setCreatingAd(true);
    setActionError(null);
    try {
      await api.createAdminAd({
        title: adTitle.trim() || 'Piblisite',
        description: adDescription.trim(),
        ctaLabel: adCtaLabel.trim() || 'Dekouvri',
        targetUrl: adTargetUrl.trim() || '/apk',
        imageUrl: adImageUrl.trim(),
        videoUrl: adVideoUrl.trim(),
        sponsorName: adSponsorName.trim() || 'INFLU Sponsorize',
        placement: adPlacement,
        active: true,
      });
      setAdTitle('');
      setAdDescription('');
      setAdCtaLabel('Dekouvri');
      setAdTargetUrl('/apk');
      setAdImageUrl('');
      setAdVideoUrl('');
      await fetchOverview();
      showNotice('Nouvo piblisite a pibliye sou INFLU ak Google Feed!');
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan kreyasyon piblisite a.');
    } finally {
      setCreatingAd(false);
    }
  };

  const handleReviewAdRequest = async (reqItem: AdCampaignRequest, status: AdRequestStatus) => {
    setBusyAdRequestId(reqItem.id);
    setActionError(null);
    try {
      const note = adRequestNotes[reqItem.id] ?? reqItem.adminNote ?? '';
      await api.reviewAdminAdRequest(reqItem.id, { status, adminNote: note });
      await fetchOverview();
      showNotice(`Demand piblisite "${reqItem.advertiserName}" mete ajou (${status}).`);
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan revizyon demand piblisite a.');
    } finally {
      setBusyAdRequestId(null);
    }
  };

  const handleToggleAd = async (ad: AdPlacement) => {
    setBusyAdId(ad.id);
    setActionError(null);
    try {
      await api.updateAdminAd(ad.id, { active: !ad.active });
      await fetchOverview();
      showNotice(ad.active ? 'Piblisite a mete sou pòz.' : 'Piblisite a aktive!');
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan mizajou piblisite a.');
    } finally {
      setBusyAdId(null);
    }
  };

  const handleDeleteAd = async (adId: string) => {
    setBusyAdId(adId);
    setActionError(null);
    try {
      await api.deleteAdminAd(adId);
      await fetchOverview();
      showNotice('Piblisite a retire.');
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan sipresyon piblisite a.');
    } finally {
      setBusyAdId(null);
    }
  };

  const handleSaveChristmasConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingChristmasConfig(true);
    setActionError(null);
    try {
      await api.updateChristmasConfig({
        christmasPromoEnabled,
        apkDownloadUrl: apkDownloadUrl.trim(),
        ayrshareFutureMode,
      });
      await fetchOverview();
      showNotice('Paramèt Plan Nwèl Gratis & APK yo anrejistre!');
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan sove konfigirasyon Plan Nwèl la.');
    } finally {
      setSavingChristmasConfig(false);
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

  const [busyReportId, setBusyReportId] = useState<string | null>(null);
  const handleResolveInfluReport = async (
    reportId: string,
    status: 'resolved' | 'dismissed'
  ) => {
    setBusyReportId(reportId);
    setActionError(null);
    try {
      await api.resolveAdminInfluReport(reportId, status);
      await fetchOverview();
      showNotice(status === 'resolved' ? 'Siyalman make kòm rezoud.' : 'Siyalman klase.');
    } catch (err: any) {
      setActionError(err?.message || 'Erè pandan mizajou siyalman an.');
    } finally {
      setBusyReportId(null);
    }
  };

  const handleUnrestrictSafetyUser = async (userId: string) => {
    setActionError(null);
    try {
      await api.unrestrictAdminInfluUser(userId);
      await fetchOverview();
      showNotice('Restriksyon sekirite 24h la retire pou kont sa a.');
    } catch (err: any) {
      setActionError(err?.message || 'Pa kapab retire restriksyon an.');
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
    ...(isStrictSuperAdmin
      ? [
          {
            id: 'influ' as AdminTab,
            label: 'Rezo INFLU & Monetizasyon',
            icon: Globe,
            badge: pendingAdmissionsCount || undefined,
          },
        ]
      : []),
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
    {
      id: 'audit',
      label: 'Aktivite & Rekiperasyon',
      icon: ClipboardList,
      badge: overview?.platformActivity?.length || overview?.auditLogs.length || undefined,
    },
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
                    <div className="text-[11px] font-mono text-emerald-400 mt-0.5">
                      {overview.stats.activeChristmasCount || 0} Plan Nwèl
                    </div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Essentiel (1,000 Gdes)</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-sky-400">
                      {overview.stats.activeStarterCount}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">$1.43 USD</div>
                  </div>
                  <div className="bg-[#111724] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400 mb-1">Pro (2,000 Gdes)</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-indigo-400">
                      {overview.stats.activeProCount}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">$2.86 USD</div>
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
                    <div className="text-xs text-slate-400 mb-1">Ads Klik / Promo</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-white">
                      {(overview.stats.adClicksCount || 0)} / {overview.stats.promotionsCount}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {overview.stats.adsCount || 0} piblisite aktif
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
                      {(['christmas_apk', 'starter_500', 'pro_1000'] as const).map((pid) => {
                        const plan = PLAN_CATALOG[pid];
                        const prices = formatMultiCurrency(plan.priceHtg);
                        const count =
                          pid === 'christmas_apk'
                            ? overview.stats.activeChristmasCount || 0
                            : pid === 'starter_500'
                              ? overview.stats.activeStarterCount
                              : overview.stats.activeProCount;
                        return (
                          <div
                            key={pid}
                            className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="text-xs font-semibold text-white">
                                {plan.name} · {prices.gdesText}
                              </div>
                              <div className="text-[11px] font-mono text-indigo-300">
                                {prices.usdText}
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

                  {/* Recent Platform & Admin Activity */}
                  <div className="lg:col-span-7 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Activity className="w-4 h-4 text-indigo-400" />
                        <span>Dènye Aktivite Platfòm &amp; Administrasyon</span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('audit')}
                        className="text-xs text-indigo-400 hover:text-indigo-300 font-medium whitespace-nowrap"
                      >
                        Tout Done &amp; Rekiperasyon →
                      </button>
                    </div>
                    {overview.platformActivity && overview.platformActivity.length > 0 ? (
                      <div className="space-y-2">
                        {overview.platformActivity.slice(0, 7).map((item) => (
                          <div
                            key={item.id}
                            className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 mr-2">
                                {item.category}
                              </span>
                              <span className="font-semibold text-white mr-1.5">{item.title}:</span>
                              <span className="text-slate-300 truncate">{item.detail}</span>
                            </div>
                            <span className="text-[11px] text-slate-500 whitespace-nowrap font-mono">
                              {new Date(item.createdAt).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : overview.auditLogs.length === 0 ? (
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

                {isStrictSuperAdmin && overview.visitorsOverview && (
                  <div className="bg-[#111724] border border-emerald-500/30 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-emerald-400" />
                        <h2 className="text-sm font-semibold text-white">
                          Tout Vizitè INFLU (An Dirèk &amp; Istorik)
                        </h2>
                      </div>
                      <p className="text-xs text-slate-400">
                        <span className="font-mono text-emerald-400 font-semibold">
                          {overview.visitorsOverview.onlineLast15MinCount} an liy kounye a
                        </span>{' '}
                        · {overview.visitorsOverview.uniqueVisitorsCount} vizitè inik ({overview.visitorsOverview.registeredVisitorsCount} kont enskri ·{' '}
                        {overview.visitorsOverview.publicVisitorsCount} vizitè piblik) ·{' '}
                        {overview.visitorsOverview.totalVisits} vizit total
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('influ')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Wè Lis Tout Vizitè yo</span>
                    </button>
                  </div>
                )}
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
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs text-slate-400">Revni Rezo INFLU</span>
                          <a
                            href="https://dashboard.tranzak.co/customer/payment-methods"
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-semibold text-emerald-400 hover:underline inline-flex items-center gap-1"
                          >
                            <span>Payout Tranzak</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
                          {(overview.influMonetization?.totalRevenueHtg || 0).toLocaleString()} HTG
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          ${(overview.influMonetization?.totalRevenueUsd || 0).toFixed(2)} USD · {(overview.influMonetization?.totalAdImpressions || 0).toLocaleString()} vi ads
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

                    {/* Real Confirmed Cash Revenue Breakdown (Tranzak / MonCash / NatCash) */}
                    {(() => {
                      const rc = overview.influMonetization?.realCashSummary;
                      return (
                        <div className="bg-[#111724] border border-emerald-500/40 rounded-xl p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                                <Coins className="w-4 h-4 text-emerald-400" />
                                <span>Lajan Reyèl Konfime (Tranzak / MonCash / NatCash)</span>
                              </h2>
                              <p className="text-[11px] text-slate-400">
                                Tout lajan reyèl ki deja rantre via Tips, Konteni Peye, Boust ak Abònman (separe ak metrik angajman).
                              </p>
                            </div>
                            <div className="text-right">
                              <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
                                {(rc?.totalRealRevenueHtg || 0).toLocaleString()} HTG
                              </div>
                              <div className="text-[11px] font-mono text-slate-400">
                                ≈ ${(rc?.totalRealRevenueUsd || 0).toFixed(2)} USD
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
                            <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                              <div className="text-[11px] text-slate-400">Tips / Sipò</div>
                              <div className="font-mono font-bold text-white mt-0.5">
                                {(rc?.tipsRevenueHtg || 0).toLocaleString()} HTG
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                              <div className="text-[11px] text-slate-400">Konteni Peye</div>
                              <div className="font-mono font-bold text-amber-300 mt-0.5">
                                {(rc?.unlocksRevenueHtg || 0).toLocaleString()} HTG
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                              <div className="text-[11px] text-slate-400">Boust Pòs</div>
                              <div className="font-mono font-bold text-orange-400 mt-0.5">
                                {(rc?.boostsRevenueHtg || 0).toLocaleString()} HTG
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                              <div className="text-[11px] text-slate-400">Abònman Plan</div>
                              <div className="font-mono font-bold text-sky-400 mt-0.5">
                                {(rc?.subscriptionsRevenueHtg || 0).toLocaleString()} HTG
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                              <div className="text-[11px] text-slate-400">Pati Platfòm</div>
                              <div className="font-mono font-bold text-emerald-400 mt-0.5">
                                {(rc?.platformCommissionHtg || 0).toLocaleString()} HTG
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                              <div className="text-[11px] text-slate-400">Pati Kreyatè Yo</div>
                              <div className="font-mono font-bold text-indigo-300 mt-0.5">
                                {(rc?.creatorShareOwedHtg || 0).toLocaleString()} HTG
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Super Admin Kryptinflu Wallet (1 Kryptinflu = 50 HTG) */}
                    {(() => {
                      const wallet = overview.kryptinfluWallet;
                      const claimableHtg = wallet?.claimableHtg ?? 0;
                      const previewHtg = claimAmountHtgInput.trim()
                        ? Math.max(0, Math.min(claimableHtg, Number(claimAmountHtgInput) || 0))
                        : claimableHtg;
                      const previewKri = previewHtg / KRYPTINFLU_HTG_RATE;
                      const withdrawKriNum = Math.max(0, Number(withdrawAmountKriInput) || 0);
                      const withdrawHtgPreview = withdrawKriNum * KRYPTINFLU_HTG_RATE;

                      return (
                        <div className="bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-5">
                          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Wallet className="w-4 h-4 text-emerald-400" />
                                <h2 className="text-sm font-semibold text-white">
                                  Bous Super Admin — Kryptinflu Vault
                                </h2>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                <span className="font-mono">{wallet?.walletAddress || 'KRI-ADMIN-INFLU-01'}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-emerald-400 font-semibold">
                                  1 Kryptinflu (KRI) = {wallet?.rateHtgPerKri || KRYPTINFLU_HTG_RATE} HTG
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {wallet?.payoutReady
                                    ? 'Mwayen Peman Ofisyèl Konekte'
                                    : 'Ankese an Kryptinflu jiskaske w konekte mwayen peman yo'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyPaymentValue(
                                    'kri_wallet',
                                    wallet?.walletAddress || 'KRI-ADMIN-INFLU-01'
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
                              >
                                {copiedPaymentField === 'kri_wallet' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Adrès Kopye</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Kopye Adrès Bous</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab('payments')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-xs font-semibold text-indigo-300 whitespace-nowrap shrink-0"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Konekte Mwayen Peman</span>
                              </button>
                            </div>
                          </div>

                          {/* 3-Column Balance Strip */}
                          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800 bg-[#0B0F17] border border-slate-800 rounded-xl overflow-hidden">
                            <div className="p-4 space-y-1">
                              <div className="text-xs text-slate-400">Balans Kryptinflu Ou</div>
                              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
                                {(wallet?.balanceKri || 0).toFixed(4)} KRI
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                ≈ {(wallet?.balanceHtgValue || 0).toLocaleString()} HTG · $
                                {(wallet?.balanceUsdValue || 0).toFixed(2)} USD
                              </div>
                            </div>

                            <div className="p-4 space-y-1">
                              <div className="text-xs text-slate-400">Disponib pou Ankese (HTG → KRI)</div>
                              <div className="text-2xl font-bold font-mono tabular-nums text-white">
                                {claimableHtg.toLocaleString()} HTG
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-indigo-300">
                                = {(wallet?.claimableKri || 0).toFixed(4)} KRI · Rezo:{' '}
                                {(wallet?.networkRevenueHtg || 0).toLocaleString()} + Plan:{' '}
                                {(wallet?.subscriptionRevenueHtg || 0).toLocaleString()} HTG
                              </div>
                            </div>

                            <div className="p-4 space-y-1">
                              <div className="text-xs text-slate-400">Total Deja Ankese nan Bous la</div>
                              <div className="text-2xl font-bold font-mono tabular-nums text-slate-100">
                                {(wallet?.totalDepositedHtg || 0).toLocaleString()} HTG
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                Total Retrè: {(wallet?.totalWithdrawnKri || 0).toFixed(4)} KRI
                              </div>
                            </div>
                          </div>

                          {/* Claim & Future Payout Split */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            <form
                              onSubmit={handleClaimKryptinflu}
                              className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                                  <ArrowDownToLine className="w-4 h-4 text-emerald-400" />
                                  <span>Ankese Revni Monetizasyon an Kryptinflu</span>
                                </h3>
                                <span className="text-[11px] font-mono text-emerald-400">
                                  ÷ {KRYPTINFLU_HTG_RATE} HTG
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400">
                                Chak fwa paj ou yo jenere kòb HTG (vi, liké, partage, abòne, oswa abònman), transfòme yo an Kryptinflu isit la san pèdi yon goud.
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    Montan HTG (vid = tout disponib)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    max={claimableHtg > 0 ? claimableHtg : undefined}
                                    value={claimAmountHtgInput}
                                    onChange={(e) => setClaimAmountHtgInput(e.target.value)}
                                    placeholder={claimableHtg > 0 ? String(claimableHtg) : '0.00'}
                                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#111724] border border-slate-700 text-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    Nòt (opsyonèl)
                                  </label>
                                  <input
                                    type="text"
                                    value={claimNoteInput}
                                    onChange={(e) => setClaimNoteInput(e.target.value)}
                                    placeholder="Egz: Ankesman Nwèl..."
                                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#111724] border border-slate-700 text-white"
                                  />
                                </div>
                              </div>
                              <button
                                type="submit"
                                disabled={claimingWallet || claimableHtg < 0.01}
                                className="w-full py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                              >
                                <ArrowDownToLine className="w-3.5 h-3.5" />
                                <span>
                                  {claimingWallet
                                    ? 'Ap Ankese...'
                                    : claimableHtg < 0.01
                                      ? 'Tout Revni Deja Ankese'
                                      : `Ankese nan Bous Kryptinflu (+${previewKri.toFixed(4)} KRI)`}
                                </span>
                              </button>
                            </form>

                            <form
                              onSubmit={handleWithdrawKryptinflu}
                              className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                                  <ArrowUpRight className="w-4 h-4 text-indigo-400" />
                                  <span>Retire nan Bous Kryptinflu</span>
                                </h3>
                                <span
                                  className={`text-[11px] font-medium ${
                                    wallet?.payoutReady ? 'text-emerald-400' : 'text-sky-300'
                                  }`}
                                >
                                  {wallet?.payoutReady
                                    ? 'Mwayen Peman Konekte'
                                    : 'Retrè Dirèk / Planifye Aktif'}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    Metòd Retrè
                                  </label>
                                  <select
                                    value={withdrawMethodInput}
                                    onChange={(e) =>
                                      setWithdrawMethodInput(
                                        e.target.value as
                                          | 'DirectVault'
                                          | 'Tranzak'
                                          | 'MonCash'
                                          | 'NatCash'
                                      )
                                    }
                                    className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#111724] border border-slate-700 text-white"
                                  >
                                    <option value="DirectVault">DirectVault (Bous Dirèk)</option>
                                    <option value="Tranzak">Tranzak</option>
                                    <option value="MonCash">MonCash</option>
                                    <option value="NatCash">NatCash</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    Kantite KRI
                                  </label>
                                  <input
                                    type="number"
                                    step="0.0001"
                                    min="0.0001"
                                    max={wallet?.balanceKri || undefined}
                                    value={withdrawAmountKriInput}
                                    onChange={(e) => setWithdrawAmountKriInput(e.target.value)}
                                    placeholder="0.0000"
                                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#111724] border border-slate-700 text-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    Kont / Nimewo
                                  </label>
                                  <input
                                    type="text"
                                    value={withdrawAccountInput}
                                    onChange={(e) => setWithdrawAccountInput(e.target.value)}
                                    placeholder={
                                      withdrawMethodInput === 'DirectVault'
                                        ? 'Bous Super Admin'
                                        : '+509...'
                                    }
                                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#111724] border border-slate-700 text-white"
                                  />
                                </div>
                              </div>
                              {(wallet?.balanceKri || 0) > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {[
                                    { label: '25%', factor: 0.25 },
                                    { label: '50%', factor: 0.5 },
                                    { label: '100% MAX', factor: 1 },
                                  ].map((pct) => (
                                    <button
                                      key={pct.label}
                                      type="button"
                                      onClick={() =>
                                        setWithdrawAmountKriInput(
                                          ((wallet?.balanceKri || 0) * pct.factor).toFixed(4)
                                        )
                                      }
                                      className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-mono font-semibold text-slate-200"
                                    >
                                      {pct.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                                <span className="font-mono tabular-nums">
                                  Ekivalan: {withdrawHtgPreview.toLocaleString()} HTG
                                </span>
                                {!wallet?.payoutReady && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('payments')}
                                    className="text-indigo-400 hover:underline font-medium"
                                  >
                                    Konfigire Tranzak / MonCash / NatCash →
                                  </button>
                                )}
                              </div>
                              <button
                                type="submit"
                                disabled={
                                  withdrawingWallet ||
                                  (wallet?.balanceKri || 0) <= 0 ||
                                  withdrawKriNum <= 0 ||
                                  withdrawKriNum > (wallet?.balanceKri || 0)
                                }
                                className="w-full py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                                <span>
                                  {withdrawingWallet
                                    ? 'Ap Trete Retrè...'
                                    : (wallet?.balanceKri || 0) <= 0
                                      ? 'Bous Kryptinflu Vid (Ankese HTG Anvan)'
                                      : `Retire ${withdrawKriNum > 0 ? withdrawKriNum.toFixed(4) : ''} KRI nan Bous Kryptinflu`}
                                </span>
                              </button>
                            </form>
                          </div>

                          {/* Real Monetization Verification Checklist */}
                          <div className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-2.5">
                            <div className="flex items-center gap-2 text-xs font-semibold text-white">
                              <ShieldCheck className="w-4 h-4 text-emerald-400" />
                              <span>Kijan pou w Verifye Paj la ap Monetize Vre</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[11px] text-slate-300">
                              <div className="space-y-0.5">
                                <div className="font-semibold text-white">1. Trafik Google &amp; Pataj Reyèl</div>
                                <div className="text-slate-400 font-mono tabular-nums">
                                  {overview.influMonetization?.totalViews || 0} vi ·{' '}
                                  {overview.influMonetization?.totalUniqueVisitors || 0} vizitè inik anrejistre
                                </div>
                              </div>
                              <div className="space-y-0.5">
                                <div className="font-semibold text-white">2. Kòb sou Chak Angajman</div>
                                <div className="text-slate-400 font-mono tabular-nums">
                                  {overview.influMonetization?.rates.perPostHtg || 5} HTG/pòs ·{' '}
                                  {overview.influMonetization?.rates.perViewHtg || 0.5} HTG/vi konte dirèkteman
                                </div>
                              </div>
                              <div className="space-y-0.5">
                                <div className="font-semibold text-white">3. Piblisite &amp; Klik Aktif</div>
                                <div className="text-slate-400 font-mono tabular-nums">
                                  {(overview.influMonetization?.totalAdImpressions || 0).toLocaleString()} vi ads ·{' '}
                                  {(overview.influMonetization?.totalAdClicks || 0).toLocaleString()} klik
                                </div>
                              </div>
                              <div className="space-y-0.5">
                                <div className="font-semibold text-white">4. Prèv nan Bous Kryptinflu</div>
                                <div className="text-slate-400 font-mono tabular-nums">
                                  {wallet?.ledger.length || 0} tranzaksyon sove nan bazdone a
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Kryptinflu Wallet Ledger */}
                          <div className="border border-slate-800 rounded-xl overflow-hidden">
                            <div className="px-4 py-3 bg-[#0B0F17] border-b border-slate-800 flex items-center justify-between">
                              <span className="text-xs font-semibold text-white">
                                Istwa Bous Kryptinflu ({wallet?.ledger.length || 0})
                              </span>
                              <span className="text-[11px] font-mono text-slate-400">
                                1 KRI = {KRYPTINFLU_HTG_RATE} HTG
                              </span>
                            </div>
                            {!wallet || wallet.ledger.length === 0 ? (
                              <div className="p-6 text-center text-xs text-slate-400">
                                Poko gen tranzaksyon nan Bous Kryptinflu la. Klike sou &quot;Ankese nan Bous Kryptinflu&quot; anlè a pou transfòme premye revni HTG ou yo an Kryptinflu.
                              </div>
                            ) : (
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                                    <tr>
                                      <th className="py-2.5 px-4 font-medium">Dat</th>
                                      <th className="py-2.5 px-4 font-medium">Tip &amp; Nòt</th>
                                      <th className="py-2.5 px-4 font-medium">Mwayen / Kont</th>
                                      <th className="py-2.5 px-4 font-medium text-right">Montan HTG</th>
                                      <th className="py-2.5 px-4 font-medium text-right">Kryptinflu (KRI)</th>
                                      <th className="py-2.5 px-4 font-medium text-right">Estati / Aksyon</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-800">
                                    {wallet.ledger.map((tx) => (
                                      <tr key={tx.id} className="hover:bg-slate-900/40">
                                        <td className="py-2.5 px-4 font-mono tabular-nums text-[11px] text-slate-400 whitespace-nowrap">
                                          {new Date(tx.createdAt).toLocaleString()}
                                        </td>
                                        <td className="py-2.5 px-4 text-slate-200">
                                          <div className="font-medium">
                                            {tx.txType === 'claim_deposit'
                                              ? 'Ankesman HTG → Kryptinflu'
                                              : 'Retrè Kryptinflu'}
                                          </div>
                                          <div className="text-[11px] text-slate-400 truncate max-w-[260px]">
                                            {tx.note}
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-4 text-[11px] text-slate-300">
                                          <div>{tx.payoutMethod}</div>
                                          <div className="font-mono text-slate-400">{tx.payoutAccount}</div>
                                        </td>
                                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                                          {tx.amountHtg.toLocaleString()} HTG
                                        </td>
                                        <td
                                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                                            tx.txType === 'claim_deposit'
                                              ? 'text-emerald-400'
                                              : 'text-amber-300'
                                          }`}
                                        >
                                          {tx.txType === 'claim_deposit' ? '+' : '-'}
                                          {tx.amountKri.toFixed(4)} KRI
                                        </td>
                                        <td className="py-2.5 px-4 text-right text-[11px] font-medium whitespace-nowrap">
                                          {tx.status === 'completed' || tx.status === 'settled' ? (
                                            <span className="text-emerald-400">Konfime</span>
                                          ) : tx.status === 'cancelled' ? (
                                            <span className="text-rose-400">Anile &amp; Ranbouse</span>
                                          ) : (
                                            <div className="inline-flex items-center gap-1.5 justify-end">
                                              <span className="text-amber-300 mr-1">Annatant</span>
                                              <button
                                                type="button"
                                                disabled={resolvingLedgerId === tx.id}
                                                onClick={() => handleResolveKryptinfluWithdrawal(tx.id, 'settle')}
                                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold disabled:opacity-50"
                                              >
                                                Konfime Retrè
                                              </button>
                                              <button
                                                type="button"
                                                disabled={resolvingLedgerId === tx.id}
                                                onClick={() => handleResolveKryptinfluWithdrawal(tx.id, 'cancel')}
                                                className="px-2 py-0.5 rounded bg-rose-600/80 hover:bg-rose-500 text-white text-[10px] font-semibold disabled:opacity-50"
                                              >
                                                Anile &amp; Ranbouse
                                              </button>
                                            </div>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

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

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
                          <div>
                            <label className="block text-[11px] text-amber-300 mb-1">
                              Pri Peye (0 = Gratis)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={50000}
                              value={influPriceHtg}
                              onChange={(e) => setInfluPriceHtg(e.target.value)}
                              placeholder="0 HTG"
                              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-amber-500/40 text-white"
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
                            <label className="block text-[11px] text-emerald-400 font-semibold mb-1">
                              HTG pa Piblikasyon (Admin)
                            </label>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              value={ratePerPost}
                              onChange={(e) => setRatePerPost(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-emerald-500/40 text-white"
                            />
                          </div>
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
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              HTG pou $1 USD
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

                    {/* Creator Share %, Google AdSense, Pending Content Transactions & Creator Withdrawals */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <form
                        onSubmit={handleSaveRealMonetizationSettings}
                        className="lg:col-span-5 bg-[#111724] border border-emerald-500/30 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-center gap-2">
                          <Coins className="w-4 h-4 text-emerald-400" />
                          <div>
                            <h2 className="text-sm font-semibold text-white">
                              Paramèt Pataj Kreyatè &amp; Google AdSense
                            </h2>
                            <p className="text-[11px] text-slate-400">
                              Kontwole pousantaj kreyatè yo touche (50%–95%) ak ID Google AdSense ou pou paj piblik yo (/feed ak /p/:id).
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Pousantaj Kreyatè (%) — Platfòm kenbe{' '}
                              {Math.max(5, 100 - (Number(creatorShareInput) || 80))}%
                            </label>
                            <input
                              type="number"
                              min={50}
                              max={95}
                              value={creatorShareInput}
                              onChange={(e) => setCreatorShareInput(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Google AdSense Publisher ID (opsyonèl, egz: ca-pub-1234567890123456)
                            </label>
                            <input
                              type="text"
                              value={adsensePublisherInput}
                              onChange={(e) => setAdsensePublisherInput(e.target.value)}
                              placeholder="ca-pub-..."
                              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={savingRealSettings}
                          className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          {savingRealSettings
                            ? 'Ap Anrejistre...'
                            : 'Anrejistre Pataj Kreyatè & AdSense'}
                        </button>
                      </form>

                      <div className="lg:col-span-7 bg-[#111724] border border-slate-800 rounded-xl p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-sm font-semibold text-white">
                            Peman Konteni Reyèl ({(overview.contentTransactions || []).length})
                          </h2>
                          <span className="text-[11px] font-mono text-amber-300">
                            {(overview.contentTransactions || []).filter((t) => t.status === 'pending').length} annatant
                          </span>
                        </div>
                        {(overview.contentTransactions || []).length === 0 ? (
                          <div className="p-4 text-xs text-slate-400">
                            Poko gen tranzaksyon Tips, Deblokaj Konteni oswa Boust anrejistre.
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {(overview.contentTransactions || []).map((tx) => (
                              <div
                                key={tx.id}
                                className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="font-semibold text-white truncate">
                                    [{tx.txType.toUpperCase()}] {tx.grossAmountHtg.toLocaleString()} HTG ·{' '}
                                    {tx.paymentMethod}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {tx.buyerName} → {tx.creatorName || tx.creatorUserId} · Ref:{' '}
                                    <span className="font-mono">{tx.referenceCode || tx.orderId || tx.id}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {tx.status === 'pending' ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={busyContentTxId === tx.id}
                                        onClick={() => handleReviewContentTx(tx.id, 'approve')}
                                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                                      >
                                        Apwouve
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyContentTxId === tx.id}
                                        onClick={() => handleReviewContentTx(tx.id, 'reject')}
                                        className="px-2.5 py-1 rounded border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 text-[11px] font-semibold"
                                      >
                                        Refize
                                      </button>
                                    </>
                                  ) : (
                                    <span
                                      className={`text-[11px] font-mono ${
                                        tx.status === 'completed' ? 'text-emerald-400' : 'text-rose-400'
                                      }`}
                                    >
                                      {tx.status === 'completed' ? 'Konfime' : 'Refize'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Creator Real Cash Withdrawals Queue */}
                    <div className="bg-[#111724] border border-indigo-500/30 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-semibold text-white">
                            Demand Retrè Lajan Reyèl Kreyatè Yo ({(overview.creatorWithdrawals || []).length})
                          </h2>
                          <p className="text-[11px] text-slate-400">
                            Voye peman MonCash / NatCash / Tranzak ba kreyatè a epi antre kòd referans lan pou konfime.
                          </p>
                        </div>
                        <span className="text-xs font-mono text-amber-300">
                          {(overview.creatorWithdrawals || []).filter((w) => w.status === 'pending').length} annatant
                        </span>
                      </div>
                      {(overview.creatorWithdrawals || []).length === 0 ? (
                        <div className="p-5 text-xs text-slate-400">
                          Poko gen okenn demand retrè kreyatè pou trete.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-800">
                          {(overview.creatorWithdrawals || []).map((wd) => (
                            <div
                              key={wd.id}
                              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="font-bold text-white">
                                  {wd.userName || wd.userEmail || wd.userId} ·{' '}
                                  <span className="font-mono text-emerald-400">
                                    {wd.amountHtg.toLocaleString()} HTG
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  {wd.payoutMethod} · {wd.payoutAccount} ·{' '}
                                  {new Date(wd.createdAt).toLocaleString()}
                                </div>
                              </div>

                              {wd.status === 'pending' ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    value={withdrawalRefDrafts[wd.id] || ''}
                                    onChange={(e) =>
                                      setWithdrawalRefDrafts((prev) => ({
                                        ...prev,
                                        [wd.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Kòd Referans Peman SMS..."
                                    className="px-3 py-1.5 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                                  />
                                  <button
                                    type="button"
                                    disabled={busyWithdrawalId === wd.id}
                                    onClick={() => handleResolveCreatorWithdrawal(wd.id, 'paid')}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                                  >
                                    Konfime Peye
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyWithdrawalId === wd.id}
                                    onClick={() => handleResolveCreatorWithdrawal(wd.id, 'reject')}
                                    className="px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 text-xs font-semibold"
                                  >
                                    Refize
                                  </button>
                                </div>
                              ) : (
                                <span
                                  className={`font-mono text-xs ${
                                    wd.status === 'paid' ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {wd.status === 'paid'
                                    ? `Peye (${wd.payoutReference})`
                                    : 'Refize'}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Plan Nwèl APK Config + Jesyon Piblisite (Ads) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <form
                        onSubmit={handleSaveChristmasConfig}
                        className="lg:col-span-5 bg-[#111724] border border-emerald-500/30 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Gift className="w-4 h-4 text-emerald-400" />
                            <div>
                              <h2 className="text-sm font-semibold text-white">
                                Plan Nwèl Gratis & Pataj APK (/apk)
                              </h2>
                              <p className="text-[11px] text-slate-400">
                                Desanm sèlman: debloke ak pataj APK, pwomouvwa sou fil aktyalite & aktive API / Ayrshare pita.
                              </p>
                            </div>
                          </div>
                          <a
                            href="/apk"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold"
                          >
                            <span>/apk</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>

                        <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0B0F17] border border-slate-800 cursor-pointer">
                          <div>
                            <div className="text-xs font-semibold text-white">
                              Aktive Plan Nwèl Gratis (Desanm)
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Kreyatè ki pataje APK a jwenn aksè Rezo INFLU, Google, ak fil aktyalite gratis.
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={christmasPromoEnabled}
                            onChange={(e) => setChristmasPromoEnabled(e.target.checked)}
                          />
                        </label>

                        <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0B0F17] border border-slate-800 cursor-pointer">
                          <div>
                            <div className="text-xs font-semibold text-white">
                              Mòd Apre Nwèl: Ayrshare & API Pwofil yo
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Kenbe API pwofil itilizatè yo an rezèv jiskaske plan Desanm lan fini.
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={ayrshareFutureMode}
                            onChange={(e) => setAyrshareFutureMode(e.target.checked)}
                          />
                        </label>

                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Lyen Telechajman APK Dirèk (Opsyonèl — sinon li ouvri /apk)
                          </label>
                          <input
                            type="text"
                            value={apkDownloadUrl}
                            onChange={(e) => setApkDownloadUrl(e.target.value)}
                            placeholder="https://.../influ-app.apk oswa kite vid pou /apk"
                            className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={savingChristmasConfig}
                          className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          {savingChristmasConfig ? 'Ap Anrejistre...' : 'Sove Konfigirasyon Plan Nwèl'}
                        </button>
                      </form>

                      {/* Piblisite (Ads Manager) */}
                      <div className="lg:col-span-7 bg-[#111724] border border-amber-500/30 rounded-xl p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Megaphone className="w-4 h-4 text-amber-400" />
                            <div>
                              <h2 className="text-sm font-semibold text-white">
                                Jesyon Piblisite (Ads) — Rezo INFLU & Google Feed
                              </h2>
                              <p className="text-[11px] text-slate-400">
                                Kreye banyè piblisite k ap parèt nan Dashboard, Rezo INFLU, ak /feed Google pou jenere kòb.
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-amber-300">
                            {(overview.ads || []).length} piblisite · {(overview.stats.adClicksCount || 0)} klik
                          </span>
                        </div>

                        <form onSubmit={handleCreateAd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <input
                            type="text"
                            value={adTitle}
                            onChange={(e) => setAdTitle(e.target.value)}
                            placeholder="Referans entèn (opsyonèl si videyo/imaj bay)"
                            className="sm:col-span-5 px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          />
                          <input
                            type="text"
                            value={adSponsorName}
                            onChange={(e) => setAdSponsorName(e.target.value)}
                            placeholder="Non Sponsor"
                            className="sm:col-span-4 px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          />
                          <select
                            value={adPlacement}
                            onChange={(e) => setAdPlacement(e.target.value as AdPlacement['placement'])}
                            className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          >
                            <option value="all">Tout Kote</option>
                            <option value="dashboard">Dashboard</option>
                            <option value="feed">Rezo INFLU</option>
                            <option value="public_feed">Google /feed</option>
                          </select>
                          <input
                            type="text"
                            value={adTargetUrl}
                            onChange={(e) => setAdTargetUrl(e.target.value)}
                            placeholder="Lyen destinasyon (/apk oswa https://...)"
                            className="sm:col-span-6 px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          />
                          <input
                            type="text"
                            value={adCtaLabel}
                            onChange={(e) => setAdCtaLabel(e.target.value)}
                            placeholder="Bouton (opsyonèl)"
                            className="sm:col-span-3 px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          />
                          <button
                            type="submit"
                            disabled={creatingAd || (!adTitle.trim() && !adVideoUrl.trim() && !adImageUrl.trim())}
                            className="sm:col-span-3 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold"
                          >
                            {creatingAd ? 'Ap ajoute...' : '+ Pibliye Ad'}
                          </button>
                          <input
                            type="text"
                            value={adDescription}
                            onChange={(e) => setAdDescription(e.target.value)}
                            placeholder="Deskripsyon kout piblisite a..."
                            className="sm:col-span-12 px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                          />

                          {/* Espas Videyo / Foto Piblisite Admin */}
                          <div className="sm:col-span-12 p-3 rounded-lg bg-[#0B0F17] border border-slate-800 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                                <Film className="w-3.5 h-3.5" />
                                <span>Espas Videyo &amp; Medya Piblisite (Admin)</span>
                              </div>
                              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-semibold cursor-pointer">
                                <Film className="w-3.5 h-3.5" />
                                <span>
                                  {uploadingAdMedia
                                    ? 'Ap chaje videyo/imaj...'
                                    : 'Chwazi Videyo oswa Imaj Piblisite'}
                                </span>
                                <input
                                  type="file"
                                  accept="video/*,image/*"
                                  disabled={uploadingAdMedia}
                                  onChange={(e) => {
                                    handleUploadAdMedia(e.target.files);
                                    e.target.value = '';
                                  }}
                                  className="hidden"
                                />
                              </label>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={adVideoUrl}
                                onChange={(e) => setAdVideoUrl(e.target.value)}
                                placeholder="Lyen videyo piblisite (/uploads/... oswa https://...mp4)"
                                className="px-3 py-2 text-xs rounded-lg bg-[#111724] border border-slate-800 text-white"
                              />
                              <input
                                type="text"
                                value={adImageUrl}
                                onChange={(e) => setAdImageUrl(e.target.value)}
                                placeholder="Lyen imaj oswa kouvèti videyo (opsyonèl)"
                                className="px-3 py-2 text-xs rounded-lg bg-[#111724] border border-slate-800 text-white"
                              />
                            </div>
                            {adVideoUrl && (
                              <div className="relative rounded-lg overflow-hidden border border-amber-500/30 bg-black">
                                <video
                                  src={adVideoUrl}
                                  poster={adImageUrl || undefined}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  className="w-full max-h-44 object-contain"
                                />
                                <button
                                  type="button"
                                  onClick={() => setAdVideoUrl('')}
                                  className="absolute top-2 right-2 px-2 py-1 rounded bg-slate-900/85 border border-slate-700 text-[10px] text-white hover:text-red-400"
                                >
                                  Retire Videyo
                                </button>
                              </div>
                            )}
                          </div>
                        </form>

                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                          {(overview.ads || []).map((ad) => (
                            <div
                              key={ad.id}
                              className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-white truncate flex items-center gap-1.5">
                                  <span className="truncate">{ad.title}</span>
                                  <span className="text-[10px] font-mono text-amber-300 shrink-0">
                                    [{ad.placement}]
                                  </span>
                                  {ad.videoUrl && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-semibold shrink-0">
                                      <Film className="w-3 h-3" />
                                      Videyo
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {ad.sponsorName} · {ad.impressions} vi · {ad.clicks} klik · {ad.targetUrl}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={busyAdId === ad.id}
                                  onClick={() => handleToggleAd(ad)}
                                  className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                                    ad.active
                                      ? 'border-emerald-500/40 text-emerald-400'
                                      : 'border-slate-700 text-slate-400'
                                  }`}
                                >
                                  {ad.active ? 'Aktif' : 'Pòz'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAdId === ad.id}
                                  onClick={() => handleDeleteAd(ad.id)}
                                  className="p-1.5 rounded border border-slate-700 text-slate-400 hover:text-red-400"
                                  title="Efase piblisite"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Demand Piblisite Kliyan Yo (Ad Campaign Requests Review) */}
                    <div className="bg-[#111724] border border-amber-500/30 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Megaphone className="w-4 h-4 text-amber-400" />
                          <div>
                            <h2 className="text-sm font-semibold text-white">
                              Demand Piblisite Kliyan yo (Ak Kondisyon Pwofesyonèl Siyen)
                            </h2>
                            <p className="text-[11px] text-slate-400">
                              Egzamine demand kliyan ki vle fè piblisite sou ti ekran INFLU yo, verifye bidjè ak medya yo, epi apwouve oswa refize.
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-amber-300">
                          {(overview.stats.pendingAdRequestsCount || 0)} annatant · {(overview.adRequests || []).length} total
                        </span>
                      </div>

                      {(overview.adRequests || []).length === 0 ? (
                        <div className="p-5 text-xs text-slate-400">
                          Poko gen okenn demand piblisite soumèt pou kounye a.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-800">
                          {(overview.adRequests || []).map((reqItem) => {
                            const noteValue = adRequestNotes[reqItem.id] ?? reqItem.adminNote ?? '';
                            const isBusy = busyAdRequestId === reqItem.id;
                            return (
                              <div key={reqItem.id} className="p-4 space-y-3 text-xs">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="space-y-1 min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-bold text-white">{reqItem.advertiserName}</span>
                                      <span className="text-slate-400 font-mono">· {reqItem.contactEmail}</span>
                                      <span className="text-slate-400 font-mono">· {reqItem.contactPhone}</span>
                                    </div>
                                    <p className="text-slate-300 leading-relaxed">{reqItem.campaignSummary}</p>
                                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-slate-400">
                                      <span>Fòma: {reqItem.mediaType}</span>
                                      <span>Plasman: {reqItem.desiredPlacement}</span>
                                      <span>Dire: {reqItem.durationDays} jou</span>
                                      <span className="text-amber-300 font-semibold">
                                        Bidjè: {reqItem.proposedBudgetHtg.toLocaleString()} HTG
                                      </span>
                                      <span className="text-emerald-400">
                                        Kondisyon: {reqItem.acceptedTermsCount}/3 · Siyen: {reqItem.signatureName}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-sky-400">
                                      {reqItem.mediaUrl && (
                                        <a href={reqItem.mediaUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                          Wè Medya Piblisite ↗
                                        </a>
                                      )}
                                      {reqItem.targetUrl && (
                                        <a href={reqItem.targetUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                          Lyen Destinasyon ↗
                                        </a>
                                      )}
                                      {reqItem.companyWebsite && (
                                        <a href={reqItem.companyWebsite} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                          Sitwèb Mak la ↗
                                        </a>
                                      )}
                                    </div>
                                  </div>

                                  <div className="text-right shrink-0 space-y-1">
                                    <div
                                      className={`text-xs font-bold uppercase ${
                                        reqItem.status === 'approved'
                                          ? 'text-emerald-400'
                                          : reqItem.status === 'rejected'
                                            ? 'text-red-400'
                                            : reqItem.status === 'under_review'
                                              ? 'text-sky-400'
                                              : 'text-amber-400'
                                      }`}
                                    >
                                      {reqItem.status}
                                    </div>
                                    <div className="text-[10px] font-mono text-slate-500">
                                      {new Date(reqItem.createdAt).toLocaleDateString()}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                  <input
                                    type="text"
                                    value={noteValue}
                                    onChange={(e) =>
                                      setAdRequestNotes((prev) => ({
                                        ...prev,
                                        [reqItem.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Nòt Admin (egz: Pri konfime, voye peman MonCash oswa rezon refi...)"
                                    className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#0B0F17] border border-slate-800 text-white"
                                  />
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleReviewAdRequest(reqItem, 'under_review')}
                                      className="px-2.5 py-1.5 rounded-lg border border-sky-500/40 text-sky-300 hover:bg-sky-500/10 text-[11px] font-semibold"
                                    >
                                      An Etid
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleReviewAdRequest(reqItem, 'approved')}
                                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                                    >
                                      Apwouve
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleReviewAdRequest(reqItem, 'rejected')}
                                      className="px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 text-[11px] font-semibold"
                                    >
                                      Refize
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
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

                    {/* Super Admin Safety & Anti-Abuse Moderation Center */}
                    <div className="bg-[#111724] border border-rose-500/30 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 text-rose-400" />
                          <div>
                            <h2 className="text-sm font-semibold text-white">
                              Sekirite &amp; Kontwòl Abi Rezo INFLU (Vyolans · Asèlman · Chantaj · Move Konteni)
                            </h2>
                            <p className="text-[11px] text-slate-400">
                              Sèl Super Admin ki wè idantite reyèl moun ki pran blòk oswa siyalman pou ka aji.
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-rose-300">
                          {(overview.influAbuseReports || []).filter((r) => r.status === 'open').length} Siyalman Louvri ·{' '}
                          {(overview.influSafetyIncidents || []).length} Alèt Filtre
                        </span>
                      </div>

                      <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
                        {/* Abuse Reports */}
                        <div className="space-y-3">
                          <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                            <Flag className="w-3.5 h-3.5 text-rose-400" />
                            <span>Siyalman Itilizatè yo ({(overview.influAbuseReports || []).length})</span>
                          </h3>
                          {!overview.influAbuseReports || overview.influAbuseReports.length === 0 ? (
                            <div className="p-4 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs text-slate-400">
                              Okenn siyalman poko fèt sou Rezo INFLU oswa DM yo.
                            </div>
                          ) : (
                            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                              {overview.influAbuseReports.map((rep) => (
                                <div
                                  key={rep.id}
                                  className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800 space-y-2 text-xs"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold text-rose-300">
                                      {rep.reason.toUpperCase()} · {rep.targetType}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                      {rep.status} · {new Date(rep.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-300 space-y-0.5">
                                    <div>
                                      Siyale pa: <span className="text-white">{rep.reporterEmail}</span>
                                    </div>
                                    {rep.targetUserEmail && (
                                      <div>
                                        Kont Sispèk: <span className="text-amber-300">{rep.targetUserEmail}</span>
                                      </div>
                                    )}
                                    {rep.details && <div className="text-slate-400">Detay: {rep.details}</div>}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    {rep.targetType === 'post' && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteInfluPost(rep.targetId)}
                                        className="px-2.5 py-1 rounded bg-red-600/20 border border-red-500/40 text-red-300 text-[11px] font-medium hover:bg-red-600/30"
                                      >
                                        Retire Pòs
                                      </button>
                                    )}
                                    {rep.targetUserId && (() => {
                                      const targetUser = overview.users.find((u) => u.id === rep.targetUserId);
                                      const currentStatus = targetUser?.accountStatus || 'active';
                                      const currentRole = targetUser?.role || 'creator';
                                      return (
                                        <button
                                          type="button"
                                          disabled={busyUserId === rep.targetUserId}
                                          onClick={() => handleToggleUserStatus(rep.targetUserId!, currentStatus, currentRole)}
                                          className="px-2.5 py-1 rounded bg-amber-600/20 border border-amber-500/40 text-amber-300 text-[11px] font-medium hover:bg-amber-600/30 disabled:opacity-50"
                                        >
                                          {currentStatus === 'suspended' ? 'Re-aktive Kont' : 'Sispann Kont'}
                                        </button>
                                      );
                                    })()}
                                    {rep.status === 'open' && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={busyReportId === rep.id}
                                          onClick={() => handleResolveInfluReport(rep.id, 'resolved')}
                                          className="px-2.5 py-1 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-medium hover:bg-emerald-600/30"
                                        >
                                          Rezolisyon
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busyReportId === rep.id}
                                          onClick={() => handleResolveInfluReport(rep.id, 'dismissed')}
                                          className="px-2.5 py-1 rounded border border-slate-700 text-slate-300 text-[11px] font-medium hover:bg-slate-800"
                                        >
                                          Inyore
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Automated Safety Filter Incidents */}
                        <div className="space-y-3">
                          <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Blokaj Otomatik Filtre Sekirite ({(overview.influSafetyIncidents || []).length})</span>
                          </h3>
                          {!overview.influSafetyIncidents || overview.influSafetyIncidents.length === 0 ? (
                            <div className="p-4 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs text-slate-400">
                              Okenn tantativ move konteni, vyolans, asèlman oswa chantaj poko anrejistre.
                            </div>
                          ) : (
                            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                              {overview.influSafetyIncidents.map((inc) => (
                                <div
                                  key={inc.id}
                                  className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800 space-y-1.5 text-xs"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold text-amber-300">
                                      {inc.category.toUpperCase()} · {inc.surface.toUpperCase()}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                      {inc.actionTaken === 'auto_restricted' ? 'Restriksyon 24h' : 'Bloke'} ·{' '}
                                      {new Date(inc.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-300">
                                    Kont: <span className="text-white">{inc.userName}</span> ({inc.userEmail})
                                  </div>
                                  {inc.excerpt && (
                                    <div className="text-[11px] text-slate-400 truncate">
                                      Konteni bloke: {inc.excerpt}
                                    </div>
                                  )}
                                  {inc.actionTaken === 'auto_restricted' && (
                                    <div className="pt-1">
                                      <button
                                        type="button"
                                        onClick={() => handleUnrestrictSafetyUser(inc.userId)}
                                        className="px-2.5 py-1 rounded border border-slate-700 text-slate-300 hover:text-white text-[11px]"
                                      >
                                        Retire Restriksyon 24h
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Super Admin Exclusive: All Visitors Live & Historical Table */}
                    <div className="bg-[#111724] border border-emerald-500/30 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Eye className="w-4 h-4 text-emerald-400" />
                          <div>
                            <h2 className="text-sm font-semibold text-white">
                              Tout Vizitè INFLU (An Dirèk &amp; Istorik)
                            </h2>
                            <p className="text-[11px] text-slate-400">
                              Sèl Super Admin ({currentUser?.email}) ki ka wè tout vizitè yo: ni moun ki konekte yo ni vizitè piblik yo.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                          <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                            {overview.visitorsOverview?.onlineLast15MinCount || 0} An Liy
                          </span>
                          <span className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-200">
                            {overview.visitorsOverview?.uniqueVisitorsCount || 0} Vizitè Inik
                          </span>
                          <span className="px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
                            {overview.visitorsOverview?.totalVisits || 0} Vizit Total
                          </span>
                        </div>
                      </div>

                      <div className="px-5 py-3 bg-[#0B0F17] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div className="relative flex-1 min-w-[200px] max-w-md">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={visitorSearch}
                            onChange={(e) => setVisitorSearch(e.target.value)}
                            placeholder="Chèche ID anonim, non, email oswa paj..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#111724] border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { id: 'all', label: 'Tout' },
                              { id: 'online', label: 'An Liy' },
                              { id: 'registered', label: 'Kont Enskri' },
                              { id: 'public', label: 'Vizitè Piblik' },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setVisitorTypeFilter(f.id)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                                visitorTypeFilter === f.id
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-[#111724] border border-slate-800 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {(() => {
                        const rawVisitors = overview.visitorsOverview?.visitors || [];
                        const q = visitorSearch.trim().toLowerCase();
                        const filteredVisitors = rawVisitors.filter((v) => {
                          if (visitorTypeFilter === 'online' && !v.isOnline) return false;
                          if (visitorTypeFilter === 'registered' && v.visitorType !== 'registered')
                            return false;
                          if (visitorTypeFilter === 'public' && v.visitorType !== 'public')
                            return false;
                          if (!q) return true;
                          return (
                            v.anonymousId.toLowerCase().includes(q) ||
                            (v.displayName || '').toLowerCase().includes(q) ||
                            (v.email || '').toLowerCase().includes(q) ||
                            (v.lastPostTitle || '').toLowerCase().includes(q) ||
                            v.visitorKey.toLowerCase().includes(q)
                          );
                        });

                        if (filteredVisitors.length === 0) {
                          return (
                            <div className="p-8 text-center text-xs text-slate-400">
                              Okenn vizitè pa koresponn ak rechèch la kounye a.
                            </div>
                          );
                        }

                        return (
                          <div className="overflow-x-auto max-h-[420px]">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800 sticky top-0">
                                <tr>
                                  <th className="py-2.5 px-5 font-medium">ID Anonim &amp; Estati</th>
                                  <th className="py-2.5 px-4 font-medium">Idantite (Super Admin)</th>
                                  <th className="py-2.5 px-4 font-medium text-right">Vizit / Pòs</th>
                                  <th className="py-2.5 px-4 font-medium">Dènye Aktivite / Paj</th>
                                  <th className="py-2.5 px-5 font-medium text-right">Dènye Fwa</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800">
                                {filteredVisitors.map((v) => (
                                  <tr key={v.visitorKey} className="hover:bg-slate-900/40">
                                    <td className="py-2.5 px-5 whitespace-nowrap">
                                      <div className="flex items-center gap-2">
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 ${
                                            v.isOnline ? 'bg-emerald-400' : 'bg-slate-600'
                                          }`}
                                          title={v.isOnline ? 'An liy kounye a' : 'Pa an liy'}
                                        />
                                        <span className="font-mono font-bold text-white">
                                          {v.anonymousId}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-slate-400 mt-0.5">
                                        {v.visitorType === 'registered' ? 'Kont Enskri' : 'Vizitè Piblik'}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-4">
                                      {v.visitorType === 'registered' ? (
                                        <div>
                                          <div className="font-medium text-slate-200">
                                            {v.displayName || 'Kreyatè INFLU'}
                                          </div>
                                          <div className="text-[11px] font-mono text-indigo-300">
                                            {v.email || v.visitorKey}
                                          </div>
                                        </div>
                                      ) : (
                                        <div>
                                          <div className="text-slate-300">Vizitè Piblik Anonim</div>
                                          <div className="text-[10px] font-mono text-slate-500">
                                            {v.visitorKey}
                                          </div>
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                                      {v.visitsCount} vizit · {v.postsViewedCount} pòs
                                    </td>
                                    <td className="py-2.5 px-4 max-w-[260px]">
                                      {v.lastPostTitle ? (
                                        <div className="text-slate-200 truncate">{v.lastPostTitle}</div>
                                      ) : (
                                        <div className="text-slate-400 truncate">Akèy / Fil INFLU</div>
                                      )}
                                      {v.lastReferrer && (
                                        <div className="text-[10px] text-slate-500 truncate">
                                          Sous: {v.lastReferrer}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-5 text-right font-mono tabular-nums text-[11px] text-slate-400 whitespace-nowrap">
                                      {new Date(v.lastSeenAt).toLocaleString()}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      })()}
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
                          <th className="py-3 px-4 font-medium text-right">Bous Kredi</th>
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
                                  <option value="none">Pa gen plan (0 Gdes / $0.00)</option>
                                  <option value="christmas_apk">Plan Nwèl Gratis ($0.00 · APK)</option>
                                  <option value="starter_500">1,000 Gdes ($1.43 USD)</option>
                                  <option value="pro_1000">2,000 Gdes ($2.86 USD · Full)</option>
                                </select>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {isPrimarySuper ? (
                                  <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                                    Ilimite
                                  </span>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5 justify-end">
                                    <span className="font-mono tabular-nums font-bold text-amber-400">
                                      {u.creditsBalance ?? 0} kr
                                    </span>
                                    {isStrictSuperAdmin && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleQuickGrantCredits(u.id, 10, 'add', 'Kado +10 Kredi Super Admin')}
                                          className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 text-[10px] font-mono font-bold"
                                          title="Ajoute 10 Kredi (50 Gdes)"
                                        >
                                          +10
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => {
                                            setCreditAdjustTarget({
                                              userId: u.id,
                                              displayName: u.displayName,
                                              currentBalance: u.creditsBalance ?? 0,
                                            });
                                            setCreditAdjustOp('add');
                                            setCreditAdjustAmount('10');
                                            setCreditAdjustNote('');
                                          }}
                                          className="px-1.5 py-0.5 rounded border border-slate-700 text-slate-300 hover:border-indigo-500 text-[10px]"
                                        >
                                          Ajiste
                                        </button>
                                      </>
                                    )}
                                  </div>
                                )}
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

                {creditAdjustTarget && isStrictSuperAdmin && (
                  <form
                    onSubmit={handleSubmitCreditAdjust}
                    className="bg-[#111724] border border-amber-500/40 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <Coins className="w-4 h-4 text-amber-400" />
                        <span>
                          Ajiste Bous Kredi: {creditAdjustTarget.displayName} (Balans aktyèl: {creditAdjustTarget.currentBalance} Kredi)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCreditAdjustTarget(null)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Operasyon</label>
                        <select
                          value={creditAdjustOp}
                          onChange={(e) => setCreditAdjustOp(e.target.value as 'add' | 'deduct' | 'set')}
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                        >
                          <option value="add">Ajoute (+)</option>
                          <option value="deduct">Retire (-)</option>
                          <option value="set">Fikse Balans Egzak (=)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Kantite Kredi</label>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          required
                          value={creditAdjustAmount}
                          onChange={(e) => setCreditAdjustAmount(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Rezon / Nòt</label>
                        <input
                          type="text"
                          value={creditAdjustNote}
                          onChange={(e) => setCreditAdjustNote(e.target.value)}
                          placeholder="Egz: Bonis oswa rechaj MonCash"
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingCreditAdjust}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold"
                      >
                        {savingCreditAdjust ? 'Ap aplike...' : 'Konfime Ajisteman'}
                      </button>
                    </div>
                  </form>
                )}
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
                    <div className="text-xs text-slate-400 mb-1">Abòne Nwèl / 1,000 / 2,000 Gdes</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-white">
                      {overview.stats.activeChristmasCount || 0} / {overview.stats.activeStarterCount} / {overview.stats.activeProCount}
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-400">MonCash Callback URL:</span>
                      <span className="font-mono text-indigo-300 select-all break-all">
                        {(overview.appUrl || window.location.origin).replace(/\/$/, '')}/api/payments/moncash/callback
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-400">MonCash Alert URL:</span>
                      <span className="font-mono text-indigo-300 select-all break-all">
                        {(overview.appUrl || window.location.origin).replace(/\/$/, '')}/api/payments/moncash/alert
                      </span>
                    </div>
                    <div className="text-slate-400 pt-1">
                      <strong>Kijan pou w konfime peman nimewo dirèk yo:</strong> Lè yon kliyan voye lajan sou nimewo MonCash/NatCash ou, li antre <strong>ID/Referans SMS</strong> la. Peman an parèt anba a ak estati <strong>pending</strong>; ou verifye SMS la sou telefòn ou epi klike <strong>Approve</strong> (oswa <strong>Verifye API</strong> pou MonCash Business).
                    </div>
                  </div>

                  {(() => {
                    const basePaymentUrl = (overview.appUrl || window.location.origin).replace(/\/$/, '');
                    const paymentEndpoints = [
                      {
                        key: 'domain',
                        label: 'Domaine / App URL',
                        value: basePaymentUrl,
                      },
                      {
                        key: 'callback',
                        label: 'Callback / Webhook URL (POST)',
                        value: `${basePaymentUrl}/api/payments/tranzak/webhook`,
                      },
                      {
                        key: 'return',
                        label: 'Return URL',
                        value: `${basePaymentUrl}/api/payments/tranzak/return`,
                      },
                      {
                        key: 'cancel',
                        label: 'Cancel URL',
                        value: `${basePaymentUrl}/api/payments/tranzak/cancel`,
                      },
                      {
                        key: 'privacy',
                        label: 'Politik Konfidansyalite URL',
                        value: `${basePaymentUrl}/privacy`,
                      },
                    ];

                    return (
                      <div className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                              <CreditCard className="w-4 h-4 text-indigo-400" />
                              <span>Tranzak Developer API &amp; Checkout (MonCash, NatCash, Kat Bankè)</span>
                            </h3>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Kopye lyen sa yo nan{' '}
                              <a
                                href="https://dashboard.tranzak.co/customer/developer"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-indigo-400 hover:underline font-medium inline-flex items-center gap-1"
                              >
                                <span>Tranzak Developer Portal</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>{' '}
                              epi jere metòd resepsyon lajan ou nan{' '}
                              <a
                                href="https://dashboard.tranzak.co/customer/payment-methods"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-indigo-400 hover:underline font-medium"
                              >
                                Metòd Peman Tranzak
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
                                ? `Tranzak API Aktif (${overview.paymentConfig.tranzakWebhookConfigured ? 'Webhook Siyen' : 'San Sekrè Webhook'})`
                                : 'Prè pou Konekte — Mete kle Tranzak yo nan Settings → Secrets'}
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
                              <option value="live">Live (Pwodiksyon)</option>
                              <option value="sandbox">Sandbox (Tès)</option>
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
                              <option value="HTG">HTG (1,000 / 2,000 Gdes · MonCash/NatCash)</option>
                              <option value="USD">USD ($1.43 / $2.86 · Kat Visa/Mastercard)</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {paymentEndpoints.map((item) => (
                            <div
                              key={item.key}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-[#111724] border border-slate-800"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                  {item.label}
                                </div>
                                <div className="text-xs font-mono text-indigo-300 truncate select-all">
                                  {item.value}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyPaymentValue(item.key, item.value)}
                                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-[11px] font-medium text-slate-200 shrink-0"
                              >
                                {copiedPaymentField === item.key ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Kopye</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Kopye</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="text-[11px] text-slate-400 leading-relaxed">
                          <strong>Etap final pou aktive API a:</strong> Kopiye App ID, App Key ak Webhook Secret ou jwenn nan Tranzak Developer Portal la, epi ajoute yo nan <strong>Settings → Secrets</strong> sou platfòm nan pou tout peman yo konfime otomatikman.
                        </div>
                      </div>
                    );
                  })()}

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

                {/* Super Admin Configurable Credit Pricing (Creators & Other Admins) */}
                {isStrictSuperAdmin && (
                  <form
                    onSubmit={handleSaveCreditPricing}
                    className="bg-[#111724] border border-amber-500/35 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                      <div>
                        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                          <Coins className="w-4 h-4 text-amber-400" />
                          <span>Konfigirasyon Pri Kredi &amp; Aksyon (Itilizatè ak Lòt Admin Yo)</span>
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Chanje pri pak kredi a ak pri chak aksyon separeman pou Itilizatè / Kreyatè ak pou Lòt Admin Delege yo.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-mono font-semibold">
                        {creditPricingDraft.packPriceHtg} Gdes = {creditPricingDraft.packCredits} Kredi ·{' '}
                        {creditPricingDraft.creatorCosts.publishPost > 0
                          ? Math.floor(
                              creditPricingDraft.packCredits / creditPricingDraft.creatorCosts.publishPost
                            )
                          : 0}{' '}
                        piblikasyon (Kreyatè)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Pri Pak Kredi (Gourdes HTG)
                        </label>
                        <input
                          type="number"
                          min={1}
                          step="1"
                          value={creditPricingDraft.packPriceHtg}
                          onChange={(e) =>
                            setCreditPricingDraft((prev) => ({
                              ...prev,
                              packPriceHtg: Math.max(1, Number(e.target.value) || 50),
                            }))
                          }
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Kantite Kredi nan Pak la
                        </label>
                        <input
                          type="number"
                          min={1}
                          step="1"
                          value={creditPricingDraft.packCredits}
                          onChange={(e) =>
                            setCreditPricingDraft((prev) => ({
                              ...prev,
                              packCredits: Math.max(1, Number(e.target.value) || 10),
                            }))
                          }
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-700 text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {(
                        [
                          {
                            group: 'creatorCosts' as const,
                            title: 'Pri Aksyon: Itilizatè / Kreyatè',
                            border: 'border-emerald-500/30',
                          },
                          {
                            group: 'otherAdminCosts' as const,
                            title: 'Pri Aksyon: Lòt Admin Yo (Admin Delege)',
                            border: 'border-indigo-500/30',
                          },
                        ] as const
                      ).map(({ group, title, border }) => {
                        const groupCosts = creditPricingDraft[group];
                        const fields: Array<{ key: keyof CreditActionCosts; label: string }> = [
                          { key: 'publishPost', label: 'Pibliye / Pwograme Pòs' },
                          { key: 'publishInflu', label: 'Pibliye sou Rezo INFLU' },
                          { key: 'startLive', label: 'Kòmanse Live Studio' },
                          { key: 'autoPromote', label: 'Motè Pwomosyon Turbo' },
                          { key: 'adRequest', label: 'Soumèt Demand Piblisite' },
                        ];
                        return (
                          <div
                            key={group}
                            className={`p-4 rounded-xl bg-[#0B0F17] border ${border} space-y-3`}
                          >
                            <div className="text-xs font-bold text-white">{title}</div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {fields.map(({ key, label }) => (
                                <div key={key}>
                                  <label className="block text-[11px] text-slate-400 mb-1">
                                    {label} (Kredi)
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step="1"
                                    value={groupCosts[key]}
                                    onChange={(e) => {
                                      const val = Math.max(0, Number(e.target.value) || 0);
                                      setCreditPricingDraft((prev) => ({
                                        ...prev,
                                        [group]: {
                                          ...prev[group],
                                          [key]: val,
                                        },
                                      }));
                                    }}
                                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-[#111724] border border-slate-700 text-white"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingCreditPricing}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold"
                      >
                        {savingCreditPricing ? 'Anrejistreman...' : 'Anrejistre Pri Kredi & Aksyon Yo'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Credit Wallet Transactions & Pending Manual Top-ups */}
                <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-amber-400" />
                      <span>Rechaj Bous Kredi &amp; Mouvman Kredi (Creator &amp; Lòt Admin)</span>
                    </h2>
                    <span className="text-xs font-mono text-slate-400">
                      {(overview.creditTransactions || []).length} mouvman
                    </span>
                  </div>

                  {(overview.creditTransactions || []).length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Poko gen mouvman bous kredi ki anrejistre.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800">
                          <tr>
                            <th className="py-3 px-5 font-medium">Itilizatè</th>
                            <th className="py-3 px-4 font-medium">Detay / Aksyon</th>
                            <th className="py-3 px-4 font-medium">Kredi</th>
                            <th className="py-3 px-4 font-medium">Montan / Metòd</th>
                            <th className="py-3 px-4 font-medium">Estati</th>
                            <th className="py-3 px-5 font-medium text-right">Aksyon</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {(overview.creditTransactions || []).slice(0, 40).map((ctx) => {
                            const isBusyTx = busyCreditTxId === ctx.id;
                            return (
                              <tr key={ctx.id} className="hover:bg-slate-900/40">
                                <td className="py-3 px-5">
                                  <div className="font-semibold text-white">
                                    {ctx.userName || ctx.userId}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {ctx.userEmail} {ctx.userRole ? `· ${ctx.userRole}` : ''}
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-slate-300">
                                  <div className="font-medium">{ctx.note || ctx.actionKey}</div>
                                  {ctx.referenceCode && (
                                    <div className="text-[11px] font-mono text-slate-400">
                                      Ref: {ctx.referenceCode}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 font-mono tabular-nums font-bold">
                                  <span className={ctx.creditsDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                    {ctx.creditsDelta >= 0 ? `+${ctx.creditsDelta}` : ctx.creditsDelta} kr
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-300">
                                  {ctx.amountHtg > 0 ? `${ctx.amountHtg.toLocaleString()} HTG` : '—'}{' '}
                                  {ctx.paymentMethod ? `(${ctx.paymentMethod})` : ''}
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                      ctx.status === 'completed'
                                        ? 'bg-emerald-500/15 text-emerald-400'
                                        : ctx.status === 'pending'
                                          ? 'bg-amber-500/15 text-amber-400'
                                          : 'bg-red-500/15 text-red-400'
                                    }`}
                                  >
                                    {ctx.status}
                                  </span>
                                </td>
                                <td className="py-3 px-5 text-right">
                                  {ctx.status === 'pending' && ctx.actionKey === 'pack_topup' && isStrictSuperAdmin ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isBusyTx}
                                        onClick={() => handleReviewCreditTransaction(ctx.id, 'approve')}
                                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                                      >
                                        Apwouve
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusyTx}
                                        onClick={() => handleReviewCreditTransaction(ctx.id, 'reject')}
                                        className="px-2.5 py-1 rounded border border-red-500/40 text-red-400 hover:bg-red-500/10 text-[11px] font-semibold"
                                      >
                                        Refize
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-slate-500 font-mono">
                                      {new Date(ctx.createdAt).toLocaleDateString()}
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
                      <span>Kanpay Pwomosyon Otomatik (Plan Nwèl / 2,000 Gdes / VIP)</span>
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
                {/* Custom Domain (https://influ.com) & HTTPS SSL Enforcement */}
                <div className="bg-[#111724] border border-emerald-500/35 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold text-white">
                          Domèn Ofisyèl ({overview.domainConfig?.canonicalUrl || 'https://influ.com'}) &amp; Sekirite HTTPS
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          Konfigirasyon domèn prensipal, redireksyon 301 HTTP → HTTPS, HSTS, sitemap.xml ak lyen pataj kanonik.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono font-semibold text-emerald-400">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{domainHttpsInput ? 'HTTPS / TLS Aktif' : 'HTTP'}</span>
                    </span>
                  </div>

                  <form onSubmit={handleSaveDomainConfig} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                    <div className="lg:col-span-4 space-y-1">
                      <label className="block text-xs font-medium text-slate-300">
                        Non Domèn Prensipal
                      </label>
                      <input
                        type="text"
                        required
                        value={domainHostInput}
                        onChange={(e) => setDomainHostInput(e.target.value)}
                        placeholder="influ.com"
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#0B0F17] border border-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="lg:col-span-3 flex items-center gap-2 py-2">
                      <input
                        id="domain-https-toggle"
                        type="checkbox"
                        checked={domainHttpsInput}
                        onChange={(e) => setDomainHttpsInput(e.target.checked)}
                        className="rounded border-slate-700 bg-[#0B0F17] text-emerald-500 focus:ring-emerald-500"
                      />
                      <label htmlFor="domain-https-toggle" className="text-xs text-slate-200 cursor-pointer">
                        Fòse HTTPS (301 + HSTS)
                      </label>
                    </div>

                    <div className="lg:col-span-3 flex items-center gap-2 py-2">
                      <input
                        id="domain-share-toggle"
                        type="checkbox"
                        checked={forceCanonicalSharesInput}
                        onChange={(e) => setForceCanonicalSharesInput(e.target.checked)}
                        className="rounded border-slate-700 bg-[#0B0F17] text-emerald-500 focus:ring-emerald-500"
                      />
                      <label htmlFor="domain-share-toggle" className="text-xs text-slate-200 cursor-pointer">
                        Lyen pataj sou {domainHostInput || 'influ.com'}
                      </label>
                    </div>

                    <div className="lg:col-span-2 flex justify-end">
                      <button
                        type="submit"
                        disabled={savingDomainConfig}
                        className="w-full px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                      >
                        {savingDomainConfig ? 'Ap Sove...' : 'Sove Domèn'}
                      </button>
                    </div>
                  </form>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] bg-[#0B0F17] border border-slate-800 rounded-lg p-3">
                    <div>
                      <div className="font-semibold text-slate-300 mb-1">Adrès Kanonik Aktif</div>
                      <div className="font-mono text-emerald-400">
                        {domainHttpsInput ? 'https://' : 'http://'}{domainHostInput || 'influ.com'}
                      </div>
                      <div className="text-slate-400 mt-1">
                        Sitemap, RSS, Robots.txt, Manifest &amp; JSON-LD pwen sou domèn sa a otomatikman.
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-300 mb-1">DNS Pou Konekte Domèn Nan</div>
                      <div className="font-mono text-slate-400 space-y-0.5">
                        <div>Type A / ALIAS (@) → Cloud Run Load Balancer / Custom Domain Mapping</div>
                        <div>Type CNAME (www) → {domainHostInput || 'influ.com'} (Auto-redirect 301 HTTPS)</div>
                      </div>
                    </div>
                  </div>
                </div>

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
                          Kole sèlman valè verifikasyon an pou w verifye domèn nan nan Google Search Console, Pinterest Claim, Meta Domain, ak Bing Webmaster.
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
                      Tout rezo ou ajoute isit la vin disponib pou itilizatè Full Access (2,000 Gdes / VIP) nan Konpozè, Kont, ak Analiz.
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
                          <option value="christmas_apk">Plan Nwèl Gratis ($0.00 · APK)</option>
                          <option value="pro_1000">Plan Pro (2,000 Gdes / VIP)</option>
                          <option value="starter_500">Plan Essentiel (1,000 Gdes)</option>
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

            {/* TAB 8: DATA RECOVERY & COMPLETE ACTIVITY LOG */}
            {activeTab === 'audit' && (
              <div className="space-y-5">
                {isStrictSuperAdmin && overview.recoverySummary && (
                  <div className="bg-[#111724] border border-emerald-500/30 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <h2 className="text-sm font-semibold text-white">
                            Sant Rekiperasyon Done &amp; Istorik Konplè Platfòm Nan
                          </h2>
                        </div>
                        <p className="text-xs text-slate-400">
                          Baz done SQLite: <span className="font-mono text-slate-200">{formatFileSize(overview.recoverySummary.dbSizeBytes)}</span>
                          {' · '}WAL: <span className="font-mono text-slate-200">{formatFileSize(overview.recoverySummary.walSizeBytes)}</span>
                          {overview.recoverySummary.latestSnapshotAt && (
                            <>
                              {' · '}Dènye Backup:{' '}
                              <span className="font-mono text-emerald-300">
                                {new Date(overview.recoverySummary.latestSnapshotAt).toLocaleString()}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={creatingSnapshot}
                          onClick={handleCreateRecoverySnapshot}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${creatingSnapshot ? 'animate-spin' : ''}`} />
                          <span>{creatingSnapshot ? 'Ap sove...' : 'Checkpoint WAL & Sove Backup'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={exportingDump}
                          onClick={handleDownloadRecoveryExport}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-500/40 bg-indigo-500/15 hover:bg-indigo-500/25 disabled:opacity-50 text-indigo-200 text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5" />
                          <span>{exportingDump ? 'Ap prepare...' : 'Telechaje Tout Done (JSON)'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
                      <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <div className="text-[11px] text-slate-400">Itilizatè</div>
                        <div className="text-lg font-bold font-mono text-white">
                          {overview.recoverySummary.tableCounts.users}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <div className="text-[11px] text-slate-400">Piblikasyon Rezo &amp; Sosyal</div>
                        <div className="text-lg font-bold font-mono text-indigo-300">
                          {overview.recoverySummary.tableCounts.influPosts + overview.recoverySummary.tableCounts.socialPosts}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <div className="text-[11px] text-slate-400">Vizit Anrejistre</div>
                        <div className="text-lg font-bold font-mono text-emerald-400">
                          {overview.recoverySummary.tableCounts.visits}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <div className="text-[11px] text-slate-400">Abòne / Liké / Pataj</div>
                        <div className="text-lg font-bold font-mono text-white">
                          {overview.recoverySummary.tableCounts.followers +
                            overview.recoverySummary.tableCounts.reactions +
                            overview.recoverySummary.tableCounts.shareChallenges}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <div className="text-[11px] text-slate-400">Notifikasyon &amp; Audit</div>
                        <div className="text-lg font-bold font-mono text-amber-300">
                          {overview.recoverySummary.tableCounts.notifications +
                            overview.recoverySummary.tableCounts.auditLogs}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                        <div className="text-[11px] text-slate-400">Piblisite &amp; Demand</div>
                        <div className="text-lg font-bold font-mono text-white">
                          {overview.recoverySummary.tableCounts.ads +
                            overview.recoverySummary.tableCounts.adRequests}
                        </div>
                      </div>
                    </div>

                    {overview.recoverySummary.missingMediaFiles.length > 0 && (
                      <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-2 text-xs">
                        <div className="flex items-center gap-2 font-semibold text-amber-300">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>
                            Avi Medya Lokal ({overview.recoverySummary.missingMediaFiles.length} fichye pa sou disk la ankò apre redemarraj la)
                          </span>
                        </div>
                        <p className="text-[11px] text-amber-200/80">
                          Tout done ak estatistik piblikasyon sa yo sove nan baz done a, men fichye binè lokal yo te efase anvan sesyon sa a:
                        </p>
                        <div className="space-y-1">
                          {overview.recoverySummary.missingMediaFiles.map((mf, i) => (
                            <div
                              key={`${mf.recordId}-${i}`}
                              className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-[#0B0F17]/70 px-2.5 py-1.5 rounded border border-amber-500/20 text-amber-100"
                            >
                              <span>
                                {mf.recordId} ({mf.ownerName}) · {mf.originalName}
                              </span>
                              <span className="text-amber-300/80">{mf.mediaPath}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Unified Complete Platform Activity Timeline */}
                {overview.platformActivity && (
                  <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-400" />
                        <span>Istorik Konplè Tout Aktivite sou App la</span>
                      </h2>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: 'Tout' },
                            { id: 'user', label: 'Itilizatè' },
                            { id: 'influ_post', label: 'Rezo INFLU' },
                            { id: 'social_post', label: 'Pòs Sosyal' },
                            { id: 'visit', label: 'Vizit' },
                            { id: 'engagement', label: 'Abòne & Liké' },
                            { id: 'share', label: 'Pataj APK' },
                            { id: 'safety', label: 'Sekirite' },
                            { id: 'notification', label: 'Notifikasyon' },
                            { id: 'ad', label: 'Piblisite' },
                            { id: 'admin', label: 'Admin' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setActivityFilter(f.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                              activityFilter === f.id
                                ? 'bg-indigo-600 text-white'
                                : 'bg-[#0B0F17] border border-slate-800 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {(() => {
                      const items = overview.platformActivity.filter(
                        (item) => activityFilter === 'all' || item.category === activityFilter
                      );
                      if (items.length === 0) {
                        return (
                          <div className="p-8 text-center text-xs text-slate-400">
                            Pa gen aktivite nan kategori sa a.
                          </div>
                        );
                      }
                      return (
                        <div className="overflow-x-auto max-h-[460px]">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#0B0F17] text-slate-400 border-b border-slate-800 sticky top-0">
                              <tr>
                                <th className="py-3 px-5 font-medium">Dat / Lè</th>
                                <th className="py-3 px-4 font-medium">Kategori</th>
                                <th className="py-3 px-4 font-medium">Aktè</th>
                                <th className="py-3 px-4 font-medium">Aktivite</th>
                                <th className="py-3 px-5 font-medium">Detay</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {items.map((item) => (
                                <tr key={item.id} className="hover:bg-slate-900/40">
                                  <td className="py-2.5 px-5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                                    {new Date(item.createdAt).toLocaleString()}
                                  </td>
                                  <td className="py-2.5 px-4 whitespace-nowrap">
                                    <span className="px-2 py-0.5 rounded bg-slate-800 text-indigo-300 font-mono text-[10px] uppercase">
                                      {item.category}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-4 font-mono text-[11px] text-emerald-300 max-w-[180px] truncate">
                                    {item.actor}
                                  </td>
                                  <td className="py-2.5 px-4 font-semibold text-white whitespace-nowrap">
                                    {item.title}
                                  </td>
                                  <td className="py-2.5 px-5 text-slate-300 max-w-md truncate">
                                    {item.detail}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Original Admin Audit Log Table */}
                <div className="bg-[#111724] border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-indigo-400" />
                      <span>Jounal Sekirite &amp; Aksyon Super Admin</span>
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
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
};
