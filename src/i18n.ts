export type LanguageCode =
  | 'en'
  | 'ht'
  | 'fr'
  | 'es'
  | 'pt'
  | 'de'
  | 'it'
  | 'nl'
  | 'pl'
  | 'tr'
  | 'ru'
  | 'ar'
  | 'hi'
  | 'bn'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'vi'
  | 'id'
  | 'sw';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  dir?: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'ht', name: 'Haitian Creole', nativeName: 'Kreyòl Ayisyen' },
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili' },
];

export type TranslationDict = {
  tagline: string;
  navCreatePost: string;
  navProfileNetworks: string;
  navConnectedAccounts: string;
  navScheduledHistory: string;
  navLiveStudio: string;
  navAnalytics: string;
  navSettings: string;
  newRelease: string;
  switchAccount: string;
  targetNetworks: string;
  targetNetworksDesc: string;
  selectAllConnected: string;
  clearSelection: string;
  connectMore: string;
  tabTextImage: string;
  tabVideo: string;
  tabGoLive: string;
  postCaption: string;
  videoCaption: string;
  videoTitleLabel: string;
  generateHashtags: string;
  emoji: string;
  saveDraft: string;
  schedulePost: string;
  publishNow: string;
  livePreviewTitle: string;
  influBridgeTitle: string;
  influBridgeActiveDesc: string;
  connectedAccountsTitle: string;
  connectedAccountsSub: string;
  connectAllNetworks: string;
  connectedLabel: string;
  notConnectedLabel: string;
  connectBtn: string;
  disconnectBtn: string;
  editNetworkBtn: string;
  profileHubTitle: string;
  profileHubSub: string;
  saveProfileBtn: string;
  networkIdentityTitle: string;
  networkIdentitySub: string;
  saveNetworkBridgeBtn: string;
  historyTitle: string;
  historySub: string;
  analyticsTitle: string;
  analyticsSub: string;
  settingsTitle: string;
  settingsSub: string;
  languageLabel: string;
  welcomeHeadline: string;
  welcomeSub: string;
  signInTab: string;
  createAccountTab: string;
  continueDemoBtn: string;
  stepConnectNetworksTitle: string;
  stepConnectNetworksSub: string;
  skipToDashboard: string;
  continueToDashboard: string;
  createOrConnectBtn: string;
  signOutBtn: string;
  encoderSettingsTitle: string;
  verifyEncoderBtn: string;
  fbLiveDeckTitle: string;
  fbLiveCreateBtn: string;
  fbLiveTargetPage: string;
  fbLiveTargetUser: string;
  fbLiveStatusLiveNow: string;
  fbLiveStatusPreview: string;
  fbLiveInbandToggle: string;
  fbLiveEndBroadcastBtn: string;
  fbLiveStreamHealthBtn: string;
  fbLiveErrorsBtn: string;
  fbLiveDeleteVodBtn: string;
  fbLiveConfirmDeleteVod: string;
};

const EN: TranslationDict = {
  tagline: 'Create once, publish everywhere.',
  navCreatePost: 'Create Post',
  navProfileNetworks: 'Creator Profile & Networks',
  navConnectedAccounts: 'Connected Accounts',
  navScheduledHistory: 'Scheduled & History',
  navLiveStudio: 'Live Studio',
  navAnalytics: 'Analytics',
  navSettings: 'Settings',
  newRelease: 'New Release',
  switchAccount: 'Switch Account / Sign In',
  targetNetworks: 'Target Networks',
  targetNetworksDesc: 'Choose where Influ distributes this release simultaneously',
  selectAllConnected: 'Select All Connected',
  clearSelection: 'Clear Selection',
  connectMore: '+ Connect More',
  tabTextImage: 'Text & Image',
  tabVideo: 'Short / Long Video',
  tabGoLive: 'Go Live (Multi-Stream)',
  postCaption: 'Post Caption',
  videoCaption: 'Video Description & Caption',
  videoTitleLabel: 'Video Title (YouTube / Facebook / TikTok)',
  generateHashtags: 'Generate Hashtags',
  emoji: 'Emoji',
  saveDraft: 'Save Draft',
  schedulePost: 'Schedule Post',
  publishNow: 'Publish Now',
  livePreviewTitle: 'Live Multi-Platform Preview',
  influBridgeTitle: 'Network Publishing Status',
  influBridgeActiveDesc: 'Direct social connections will open soon after Christmas Mode.',
  connectedAccountsTitle: 'Connected Social Accounts',
  connectedAccountsSub: 'Connect once to enable instant cross-posting and multi-streaming',
  connectAllNetworks: 'Connect All 8 Networks',
  connectedLabel: 'Connected',
  notConnectedLabel: 'Not Connected',
  connectBtn: 'Connect',
  disconnectBtn: 'Disconnect',
  editNetworkBtn: 'Control & Details',
  profileHubTitle: 'Creator Profile & Network Identities',
  profileHubSub: 'Create your profile and manage every connected social network directly inside Influ',
  saveProfileBtn: 'Save Creator Profile',
  networkIdentityTitle: 'Social Network Credentials & Control',
  networkIdentitySub: 'Register your handle, profile link, and publishing settings per network',
  saveNetworkBridgeBtn: 'Save Network Info',
  historyTitle: 'Scheduled & Post History',
  historySub: 'Track published releases, queued schedules, and saved drafts across every channel',
  analyticsTitle: 'Cross-Platform Analytics',
  analyticsSub: 'Aggregated reach, engagement, and audience distribution across connected networks',
  settingsTitle: 'Creator Profile & Settings',
  settingsSub: 'Manage display theme, interface language, and creator preferences',
  languageLabel: 'Interface Language',
  welcomeHeadline: 'Create once, publish everywhere.',
  welcomeSub: 'Sign in or create your Influ creator workspace to publish, schedule, and stream live across all social networks.',
  signInTab: 'Sign In',
  createAccountTab: 'Create Account',
  continueDemoBtn: 'Explore Guest Creator Workspace (Maya Lin)',
  stepConnectNetworksTitle: 'Connect or Create Your Social Network Accounts',
  stepConnectNetworksSub: 'During Christmas Mode direct network connections are paused; enter Influ to publish on INFLU Network, Google & public feeds.',
  skipToDashboard: 'Skip for now',
  continueToDashboard: 'Enter Influ Dashboard',
  createOrConnectBtn: 'Sign in / Create Account',
  signOutBtn: 'Sign Out',
  encoderSettingsTitle: 'Facebook Live Broadcast Quality',
  verifyEncoderBtn: 'Verify Stream Quality',
  fbLiveDeckTitle: 'Facebook Live Broadcasting',
  fbLiveCreateBtn: 'Create Facebook Live',
  fbLiveTargetPage: 'Facebook Page',
  fbLiveTargetUser: 'User Profile',
  fbLiveStatusLiveNow: 'Go Live Immediately',
  fbLiveStatusPreview: 'Preview Mode (Test Before Going Live)',
  fbLiveInbandToggle: 'Auto-Start Stream When Broadcast Begins',
  fbLiveEndBroadcastBtn: 'End Live & Save Replay',
  fbLiveStreamHealthBtn: 'Check Broadcast Health',
  fbLiveErrorsBtn: 'Check Alerts',
  fbLiveDeleteVodBtn: 'Delete Replay',
  fbLiveConfirmDeleteVod: 'Confirm Permanent Delete',
};

const HT: TranslationDict = {
  tagline: 'Kreye yon fwa, pibliye toupatou.',
  navCreatePost: 'Kreye Piblikasyon',
  navProfileNetworks: 'Pwofil & Rezo Mwen',
  navConnectedAccounts: 'Kont Konekte yo',
  navScheduledHistory: 'Pwograme & Istorik',
  navLiveStudio: 'Estidyo Live',
  navAnalytics: 'Estatistik',
  navSettings: 'Paramèt',
  newRelease: 'Nouvo Piblikasyon',
  switchAccount: 'Chanje Kont / Konekte',
  targetNetworks: 'Rezo Sible yo',
  targetNetworksDesc: 'Chwazi ki rezo Influ ap distribye kontni sa a an menm tan',
  selectAllConnected: 'Chwazi Tout Konekte',
  clearSelection: 'Efase Chwa yo',
  connectMore: '+ Konekte Plis',
  tabTextImage: 'Tèks & Imaj',
  tabVideo: 'Videyo Kout / Long',
  tabGoLive: 'Ale Live (Plizyè Rezo)',
  postCaption: 'Tèks Piblikasyon an',
  videoCaption: 'Deskripsyon & Tèks Videyo a',
  videoTitleLabel: 'Tit Videyo a (YouTube / Facebook / TikTok)',
  generateHashtags: 'Jenere Hashtag',
  emoji: 'Emoji',
  saveDraft: 'Sove Bouyon',
  schedulePost: 'Pwograme',
  publishNow: 'Pibliye Kounye a',
  livePreviewTitle: 'Apèsi an Dirèk sou Rezo yo',
  influBridgeTitle: 'Eta Piblikasyon Rezo',
  influBridgeActiveDesc: 'Koneksyon dirèk rezo yo fèmen nan Mòd Nwèl la epi y ap disponib biento.',
  connectedAccountsTitle: 'Kont Rezo Sosyal Konekte yo',
  connectedAccountsSub: 'Konekte yon fwa pou pibliye ak difize an dirèk sou tout rezo yo',
  connectAllNetworks: 'Konekte Tout 8 Rezo yo',
  connectedLabel: 'Konekte',
  notConnectedLabel: 'Pa Konekte',
  connectBtn: 'Konekte',
  disconnectBtn: 'Dekonekte',
  editNetworkBtn: 'Kontwole & Enfò',
  profileHubTitle: 'Pwofil Kreyatè & Enfòmasyon Rezo yo',
  profileHubSub: 'Kreye pwofil ou, mete tout enfòmasyon ou sou chak rezo epi kontwole yo depi sou Influ',
  saveProfileBtn: 'Anrejistre Pwofil la',
  networkIdentityTitle: 'Kontwòl & Koneksyon Chak Rezo',
  networkIdentitySub: 'Koneksyon dirèk rezo yo fèmen nan Mòd Nwèl la — tout sèvis yo ap disponib biento',
  saveNetworkBridgeBtn: 'Anrejistre Enfòmasyon',
  historyTitle: 'Piblikasyon Pwograme & Istorik',
  historySub: 'Swiv piblikasyon ki fèt, sa ki pwograme, ak bouyon yo sou tout rezo yo',
  analyticsTitle: 'Estatistik Tout Rezo yo',
  analyticsSub: 'Rezime vizit, reyaksyon, ak odyans atravè tout rezo ki konekte yo',
  settingsTitle: 'Paramèt Pwofil & Aplikasyon',
  settingsSub: 'Jere tèm koulè, lang aplikasyon an, ak preferans kreyatè ou yo',
  languageLabel: 'Lang Aplikasyon an',
  welcomeHeadline: 'Kreye yon fwa, pibliye toupatou.',
  welcomeSub: 'Konekte oswa kreye kont ou pou antre nan espas Influ la. Tout sèvis konplè yo ap disponib biento — nou nan Mòd Nwèl.',
  signInTab: 'Konekte',
  createAccountTab: 'Enskri / Kreye Kont',
  continueDemoBtn: 'Vizite Espas Envite (Maya Lin)',
  stepConnectNetworksTitle: 'Kreye oswa Konekte Kont ou pou Chak Rezo',
  stepConnectNetworksSub: 'Pandan Mòd Nwèl la, koneksyon dirèk rezo yo fèmen; antre nan Influ pou pibliye sou Rezo INFLU, Google ak fil aktyalite piblik yo.',
  skipToDashboard: 'Pase pou kounye a',
  continueToDashboard: 'Antre nan Paj Akèy Influ',
  createOrConnectBtn: 'Konekte / Kreye Kont',
  signOutBtn: 'Dekonekte',
  encoderSettingsTitle: 'Kalite Difizyon Facebook Live',
  verifyEncoderBtn: 'Verifye Kalite Difizyon an',
  fbLiveDeckTitle: 'Difize Facebook Live',
  fbLiveCreateBtn: 'Kreye yon Facebook Live',
  fbLiveTargetPage: 'Paj Facebook',
  fbLiveTargetUser: 'Pwofil Itilizatè',
  fbLiveStatusLiveNow: 'Ale Live Kounye a',
  fbLiveStatusPreview: 'Mòd Apèsi (Teste Anvan Ou Ale Live)',
  fbLiveInbandToggle: 'Demare Live Otomatikman lè Videyo a Kòmanse',
  fbLiveEndBroadcastBtn: 'Fini Live & Sove Redifizyon',
  fbLiveStreamHealthBtn: 'Verifye Sante Difizyon an',
  fbLiveErrorsBtn: 'Wè Alèt yo',
  fbLiveDeleteVodBtn: 'Efase Redifizyon',
  fbLiveConfirmDeleteVod: 'Konfime Sipresyon',
};

const FR: TranslationDict = {
  tagline: 'Créez une fois, publiez partout.',
  navCreatePost: 'Créer un post',
  navProfileNetworks: 'Profil & Réseaux',
  navConnectedAccounts: 'Comptes connectés',
  navScheduledHistory: 'Planifiés & Historique',
  navLiveStudio: 'Studio Live',
  navAnalytics: 'Analytique',
  navSettings: 'Paramètres',
  newRelease: 'Nouvelle publication',
  switchAccount: 'Changer de compte',
  targetNetworks: 'Réseaux cibles',
  targetNetworksDesc: 'Choisissez les réseaux où Influ diffuse simultanément',
  selectAllConnected: 'Tout sélectionner',
  clearSelection: 'Effacer',
  connectMore: '+ Connecter plus',
  tabTextImage: 'Texte & Image',
  tabVideo: 'Vidéo courte / longue',
  tabGoLive: 'Direct (Multi-stream)',
  postCaption: 'Légende du post',
  videoCaption: 'Description vidéo',
  videoTitleLabel: 'Titre de la vidéo',
  generateHashtags: 'Générer des hashtags',
  emoji: 'Émoji',
  saveDraft: 'Brouillon',
  schedulePost: 'Planifier',
  publishNow: 'Publier maintenant',
  livePreviewTitle: 'Aperçu multi-plateforme',
  influBridgeTitle: 'Statut des réseaux Influ',
  influBridgeActiveDesc: 'Les connexions directes aux réseaux ouvriront bientôt après le Mode Noël.',
  connectedAccountsTitle: 'Comptes sociaux connectés',
  connectedAccountsSub: 'Connectez une fois pour publier et diffuser en direct partout',
  connectAllNetworks: 'Connecter les 8 réseaux',
  connectedLabel: 'Connecté',
  notConnectedLabel: 'Non connecté',
  connectBtn: 'Connecter',
  disconnectBtn: 'Déconnecter',
  editNetworkBtn: 'Contrôler',
  profileHubTitle: 'Profil créateur & Identités réseaux',
  profileHubSub: 'Créez votre profil et gérez chaque réseau social depuis Influ',
  saveProfileBtn: 'Enregistrer le profil',
  networkIdentityTitle: 'Identifiants et contrôle réseau',
  networkIdentitySub: 'Les connexions directes sont en pause pendant le Mode Noël — tout sera bientôt disponible',
  saveNetworkBridgeBtn: 'Enregistrer les informations',
  historyTitle: 'File d’attente & Historique',
  historySub: 'Suivez les publications, planifications et brouillons',
  analyticsTitle: 'Analytique multi-réseaux',
  analyticsSub: 'Portée, engagement et audience sur vos réseaux actifs',
  settingsTitle: 'Paramètres du profil',
  settingsSub: 'Thème, langue et préférences de votre espace créateur',
  languageLabel: 'Langue de l’interface',
  welcomeHeadline: 'Créez une fois, publiez partout.',
  welcomeSub: 'Connectez-vous ou créez votre compte avant d’accéder à votre espace Influ.',
  signInTab: 'Connexion',
  createAccountTab: 'Créer un compte',
  continueDemoBtn: 'Explorer en compte invité (Maya Lin)',
  stepConnectNetworksTitle: 'Connecter ou créer un compte par réseau',
  stepConnectNetworksSub: 'En Mode Noël, les connexions directes sont fermées. Accédez à Influ pour publier sur le réseau INFLU, Google et les fils publics.',
  skipToDashboard: 'Passer pour le moment',
  continueToDashboard: 'Accéder à Influ',
  createOrConnectBtn: 'Connexion / Créer un compte',
  signOutBtn: 'Déconnexion',
  encoderSettingsTitle: 'Qualité de diffusion Facebook Live',
  verifyEncoderBtn: 'Vérifier la qualité',
  fbLiveDeckTitle: 'Diffusion Facebook Live',
  fbLiveCreateBtn: 'Créer un Facebook Live',
  fbLiveTargetPage: 'Page Facebook',
  fbLiveTargetUser: 'Profil utilisateur',
  fbLiveStatusLiveNow: 'Passer en direct immédiatement',
  fbLiveStatusPreview: 'Mode Aperçu (Tester avant le direct)',
  fbLiveInbandToggle: 'Démarrer automatiquement avec le flux vidéo',
  fbLiveEndBroadcastBtn: 'Terminer & Enregistrer le replay',
  fbLiveStreamHealthBtn: 'Santé du direct',
  fbLiveErrorsBtn: 'Alertes',
  fbLiveDeleteVodBtn: 'Supprimer le replay',
  fbLiveConfirmDeleteVod: 'Confirmer suppression',
};

const ES: TranslationDict = {
  ...EN,
  tagline: 'Crea una vez, publica en todas partes.',
  navCreatePost: 'Crear publicación',
  navProfileNetworks: 'Perfil y Redes',
  navConnectedAccounts: 'Cuentas conectadas',
  navScheduledHistory: 'Programadas e Historial',
  navLiveStudio: 'Estudio en vivo',
  navAnalytics: 'Analíticas',
  navSettings: 'Configuración',
  newRelease: 'Nueva publicación',
  switchAccount: 'Cambiar cuenta',
  targetNetworks: 'Redes de destino',
  selectAllConnected: 'Seleccionar todo',
  clearSelection: 'Limpiar',
  tabTextImage: 'Texto e Imagen',
  tabVideo: 'Video corto / largo',
  tabGoLive: 'En vivo (Multi-stream)',
  generateHashtags: 'Generar hashtags',
  saveDraft: 'Borrador',
  schedulePost: 'Programar',
  publishNow: 'Publicar ahora',
  livePreviewTitle: 'Vista previa multiplataforma',
  connectAllNetworks: 'Conectar las 8 redes',
  connectedLabel: 'Conectado',
  notConnectedLabel: 'Desconectado',
  connectBtn: 'Conectar',
  disconnectBtn: 'Desconectar',
  saveProfileBtn: 'Guardar perfil',
  saveNetworkBridgeBtn: 'Guardar información',
  languageLabel: 'Idioma de la interfaz',
};

const PT: TranslationDict = {
  ...EN,
  tagline: 'Crie uma vez, publique em todo lugar.',
  navCreatePost: 'Criar publicação',
  navProfileNetworks: 'Perfil e Redes',
  navConnectedAccounts: 'Contas conectadas',
  navScheduledHistory: 'Agendados e Histórico',
  navLiveStudio: 'Estúdio ao Vivo',
  navAnalytics: 'Análises',
  navSettings: 'Configurações',
  newRelease: 'Nova publicação',
  switchAccount: 'Trocar conta',
  targetNetworks: 'Redes de destino',
  selectAllConnected: 'Selecionar todas',
  publishNow: 'Publicar agora',
  schedulePost: 'Agendar',
  saveDraft: 'Rascunho',
  connectAllNetworks: 'Conectar todas as 8 redes',
  connectedLabel: 'Conectado',
  notConnectedLabel: 'Não conectado',
  connectBtn: 'Conectar',
  disconnectBtn: 'Desconectar',
  saveProfileBtn: 'Salvar perfil',
  saveNetworkBridgeBtn: 'Salvar informações',
  languageLabel: 'Idioma da interface',
};

const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  en: EN,
  ht: HT,
  fr: FR,
  es: ES,
  pt: PT,
  de: {
    ...EN,
    tagline: 'Einmal erstellen, überall veröffentlichen.',
    navCreatePost: 'Beitrag erstellen',
    navProfileNetworks: 'Profil & Netzwerke',
    navConnectedAccounts: 'Verbundene Konten',
    navScheduledHistory: 'Geplant & Verlauf',
    navLiveStudio: 'Live-Studio',
    navAnalytics: 'Analysen',
    navSettings: 'Einstellungen',
    publishNow: 'Jetzt veröffentlichen',
    schedulePost: 'Planen',
    saveDraft: 'Entwurf',
    connectAllNetworks: 'Alle 8 Netzwerke verbinden',
    connectedLabel: 'Verbunden',
    notConnectedLabel: 'Nicht verbunden',
    languageLabel: 'Sprache',
  },
  it: {
    ...EN,
    tagline: 'Crea una volta, pubblica ovunque.',
    navCreatePost: 'Crea post',
    navProfileNetworks: 'Profilo e Reti',
    navConnectedAccounts: 'Account collegati',
    navScheduledHistory: 'Programmati e Cronologia',
    navLiveStudio: 'Studio Live',
    navAnalytics: 'Analisi',
    navSettings: 'Impostazioni',
    publishNow: 'Pubblica ora',
    schedulePost: 'Programma',
    saveDraft: 'Bozza',
    connectAllNetworks: 'Collega tutte le 8 reti',
    connectedLabel: 'Collegato',
    notConnectedLabel: 'Non collegato',
    languageLabel: 'Lingua',
  },
  nl: {
    ...EN,
    tagline: 'Maak één keer, publiceer overal.',
    navCreatePost: 'Bericht maken',
    navProfileNetworks: 'Profiel & Netwerken',
    navConnectedAccounts: 'Gekoppelde accounts',
    navScheduledHistory: 'Gepland & Geschiedenis',
    navLiveStudio: 'Live Studio',
    navAnalytics: 'Statistieken',
    navSettings: 'Instellingen',
    publishNow: 'Nu publiceren',
    schedulePost: 'Inplannen',
    connectAllNetworks: 'Alle 8 netwerken koppelen',
    languageLabel: 'Taal',
  },
  pl: {
    ...EN,
    tagline: 'Twórz raz, publikuj wszędzie.',
    navCreatePost: 'Utwórz post',
    navProfileNetworks: 'Profil i Sieci',
    navConnectedAccounts: 'Połączone konta',
    navScheduledHistory: 'Zaplanowane i Historia',
    navLiveStudio: 'Studio na żywo',
    navAnalytics: 'Analityka',
    navSettings: 'Ustawienia',
    publishNow: 'Opublikuj teraz',
    schedulePost: 'Zaplanuj',
    connectAllNetworks: 'Połącz wszystkie 8 sieci',
    languageLabel: 'Język',
  },
  tr: {
    ...EN,
    tagline: 'Bir kez oluştur, her yerde yayınla.',
    navCreatePost: 'Gönderi Oluştur',
    navProfileNetworks: 'Profil ve Ağlar',
    navConnectedAccounts: 'Bağlı Hesaplar',
    navScheduledHistory: 'Planlanan ve Geçmiş',
    navLiveStudio: 'Canlı Stüdyo',
    navAnalytics: 'Analizler',
    navSettings: 'Ayarlar',
    publishNow: 'Şimdi Yayınla',
    schedulePost: 'Planla',
    connectAllNetworks: '8 Ağın Tümünü Bağla',
    languageLabel: 'Arayüz Dili',
  },
  ru: {
    ...EN,
    tagline: 'Создайте один раз — публикуйте везде.',
    navCreatePost: 'Создать пост',
    navProfileNetworks: 'Профиль и сети',
    navConnectedAccounts: 'Подключенные аккаунты',
    navScheduledHistory: 'Отложенные и история',
    navLiveStudio: 'Лайв-студия',
    navAnalytics: 'Аналитика',
    navSettings: 'Настройки',
    publishNow: 'Опубликовать',
    schedulePost: 'Запланировать',
    connectAllNetworks: 'Подключить все 8 сетей',
    languageLabel: 'Язык интерфейса',
  },
  ar: {
    ...EN,
    tagline: 'أنشئ مرة واحدة، وانشر في كل مكان.',
    navCreatePost: 'إنشاء منشور',
    navProfileNetworks: 'الملف والشبكات',
    navConnectedAccounts: 'الحسابات المتصلة',
    navScheduledHistory: 'المجدولة والسجل',
    navLiveStudio: 'استوديو البث المباشر',
    navAnalytics: 'التحليلات',
    navSettings: 'الإعدادات',
    publishNow: 'انشر الآن',
    schedulePost: 'جدولة',
    connectAllNetworks: 'ربط جميع الشبكات الثماني',
    languageLabel: 'لغة الواجهة',
  },
  hi: {
    ...EN,
    tagline: 'एक बार बनाएं, हर जगह प्रकाशित करें।',
    navCreatePost: 'पोस्ट बनाएं',
    navProfileNetworks: 'प्रोफ़ाइल और नेटवर्क',
    navConnectedAccounts: 'जुड़े हुए खाते',
    navScheduledHistory: 'शेड्यूल और इतिहास',
    navLiveStudio: 'लाइव स्टूडियो',
    navAnalytics: 'एनालिटिक्स',
    navSettings: 'सेटिंग्स',
    publishNow: 'अभी प्रकाशित करें',
    schedulePost: 'शेड्यूल करें',
    connectAllNetworks: 'सभी 8 नेटवर्क जोड़ें',
    languageLabel: 'भाषा',
  },
  bn: {
    ...EN,
    tagline: 'একবার তৈরি করুন, সর্বত্র প্রকাশ করুন।',
    navCreatePost: 'পোস্ট তৈরি করুন',
    navProfileNetworks: 'প্রোফাইল ও নেটওয়ার্ক',
    navConnectedAccounts: 'সংযুক্ত অ্যাকাউন্ট',
    navScheduledHistory: 'নির্ধারিত ও ইতিহাস',
    navLiveStudio: 'লাইভ স্টুডিও',
    navAnalytics: 'বিশ্লেষণ',
    navSettings: 'সেটিংস',
    publishNow: 'এখনই প্রকাশ করুন',
    connectAllNetworks: 'সব ৮টি নেটওয়ার্ক সংযুক্ত করুন',
    languageLabel: 'ভাষা',
  },
  zh: {
    ...EN,
    tagline: '一次创作，全网同步发布。',
    navCreatePost: '创建内容',
    navProfileNetworks: '个人资料与网络',
    navConnectedAccounts: '已连接账号',
    navScheduledHistory: '定时与历史',
    navLiveStudio: '直播工作室',
    navAnalytics: '数据分析',
    navSettings: '设置',
    publishNow: '立即发布',
    schedulePost: '定时发布',
    saveDraft: '存为草稿',
    connectAllNetworks: '一键连接全部 8 个平台',
    languageLabel: '界面语言',
  },
  ja: {
    ...EN,
    tagline: '一度作成して、すべてのSNSへ同時に公開。',
    navCreatePost: '投稿を作成',
    navProfileNetworks: 'プロフィール・連携',
    navConnectedAccounts: '連携アカウント',
    navScheduledHistory: '予約・履歴',
    navLiveStudio: 'ライブスタジオ',
    navAnalytics: 'アナリティクス',
    navSettings: '設定',
    publishNow: '今すぐ公開',
    schedulePost: '予約投稿',
    connectAllNetworks: '全8ネットワークを連携',
    languageLabel: '表示言語',
  },
  ko: {
    ...EN,
    tagline: '한 번 제작하고, 모든 곳에 동시에 게시하세요.',
    navCreatePost: '게시물 작성',
    navProfileNetworks: '프로필 및 네트워크',
    navConnectedAccounts: '연결된 계정',
    navScheduledHistory: '예약 및 기록',
    navLiveStudio: '라이브 스튜디오',
    navAnalytics: '분석',
    navSettings: '설정',
    publishNow: '지금 게시',
    schedulePost: '예약하기',
    connectAllNetworks: '8개 네트워크 모두 연결',
    languageLabel: '언어',
  },
  vi: {
    ...EN,
    tagline: 'Tạo một lần, đăng tải mọi nơi.',
    navCreatePost: 'Tạo bài viết',
    navProfileNetworks: 'Hồ sơ & Mạng xã hội',
    navConnectedAccounts: 'Tài khoản đã kết nối',
    navScheduledHistory: 'Lịch đăng & Lịch sử',
    navLiveStudio: 'Phòng Live',
    navAnalytics: 'Thống kê',
    navSettings: 'Cài đặt',
    publishNow: 'Đăng ngay',
    schedulePost: 'Hẹn giờ',
    connectAllNetworks: 'Kết nối cả 8 mạng xã hội',
    languageLabel: 'Ngôn ngữ',
  },
  id: {
    ...EN,
    tagline: 'Buat sekali, publikasikan di mana saja.',
    navCreatePost: 'Buat Postingan',
    navProfileNetworks: 'Profil & Jejaring',
    navConnectedAccounts: 'Akun Terhubung',
    navScheduledHistory: 'Terjadwal & Riwayat',
    navLiveStudio: 'Studio Live',
    navAnalytics: 'Analitik',
    navSettings: 'Pengaturan',
    publishNow: 'Publikasikan Sekarang',
    schedulePost: 'Jadwalkan',
    connectAllNetworks: 'Hubungkan Semua 8 Jejaring',
    languageLabel: 'Bahasa',
  },
  sw: {
    ...EN,
    tagline: 'Unda mara moja, chapisha kila mahali.',
    navCreatePost: 'Unda Chapisho',
    navProfileNetworks: 'Wasifu na Mitandao',
    navConnectedAccounts: 'Akaunti Zilizounganishwa',
    navScheduledHistory: 'Zilizopangwa na Historia',
    navLiveStudio: 'Studio ya Moja kwa Moja',
    navAnalytics: 'Takwimu',
    navSettings: 'Mipangilio',
    publishNow: 'Chapisha Sasa',
    schedulePost: 'Panga Muda',
    connectAllNetworks: 'Unganisha Mitandao Yote 8',
    languageLabel: 'Lugha ya Kiolesura',
  },
};

export function getTranslations(lang: string | undefined): TranslationDict {
  if (lang && lang in TRANSLATIONS) {
    return TRANSLATIONS[lang as LanguageCode];
  }
  return EN;
}
