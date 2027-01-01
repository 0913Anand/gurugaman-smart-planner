export type Language = 'en' | 'hi';

export interface Translations {
  brandTitle: string;
  brandSubtitle: string;
  tabPlanner: string;
  tabRoutes: string;
  tabMap: string;
  helpAndFares: string;
  offlineReady: string;
  offlineActive: string;
  from: string;
  to: string;
  fromPlaceholder: string;
  toPlaceholder: string;
  useNearestStop: string;
  locating: string;
  locationDenied: string;
  swapAria: string;
  live: string;
  customTime: string;
  quickTrips: string;
  myDailyCommutes: string;
  saveCurrentCommute: string;
  autoFlips4pm: string;
  flippedEvening: string;
  resultsFound: string;
  noResultsTitle: string;
  noResultsDesc: string;
  fastest: string;
  fewestTransfers: string;
  acOnly: string;
  direct: string;
  oneTransfer: string;
  bestRoute: string;
  acAvailable: string;
  stopsAndTimes: string;
  hideDetails: string;
  fullTimetable: string;
  expand: string;
  collapse: string;
  viewOnMap: string;
  googleMapsRoute: string;
  liveTraffic: string;
  officialPdf: string;
  shareWhatsapp: string;
  safeRideShare: string;
  remindMe: string;
  board: string;
  switchBus: string;
  getOff: string;
  alsoAt: string;
  lastBusToday: string;
  serviceEnded: string;
  longWaitAhead: string;
  fasterRightNow: string;
  viewMetroRoute: string;
  leaveIn: string;
  leaveNow: string;
  walkBuffer: string;
  smartCardLabel: string;
  cashFareLabel: string;
  searchAllPlaceholder: string;
  recentSearches: string;
  metroStations: string;
  majorHubs: string;
  sectorsAndStops: string;
  routesFilterAll: string;
  routesFilterVerified: string;
  routesFilterAc: string;
  routesFilterLocal: string;
  routesFilterNcr: string;
  routesFilterPdfOnly: string;
  planOnThisRoute: string;
  viewRouteOnMap: string;
  verified: string;
  pdfOnly: string;
  schematicView: string;
  liveMapView: string;
  fitToTrip: string;
  standOn: string;
  walkDirectionsMaps: string;
  swapOppositeSide: string;
  upcomingBusesHere: string;
  reportLandmark: string;
  faresAndSafetyTitle: string;
  officialFareSlabs: string;
  emergencyHelplines: string;
  fareRules: string;
  footerDisclaimer: string;
  pulseTitle: string;
  pulseOnThisBus: string;
  pulseSpotted: string;
  pulseDelayed: string;
  pulseSeats: string;
  pulseCrowded: string;
  pulseAcOk: string;
  pulseSetupNote: string;
  pulseEmptyRecent: string;
  pulseRateLimited: string;
  reminderTitle: string;
  setReminder: string;
  cancel: string;
  matchingStops: string;
  estLabel: string;
  totalLabel: string;
  intermediateStopsLabel: string;
  activeReminder: string;
  activeReminders: string;
  clearLabel: string;
  reminderSetFor: string;
  reminderToastDesc: string;
  voiceSearch: string;
  listening: string;
  voiceNotSupported: string;
  nearbyDirectTitle: string;
  nearbyDirectCta: string;
  returnLastBus: string;
  planReturn: string;
  copyTripLink: string;
  linkCopied: string;
  installAppTitle: string;
  installAppDesc: string;
  installNow: string;
  dismiss: string;
  largeTextToggle: string;
  communityLandmarks: string;
  noCommunityLandmarks: string;
  supabaseNotConnected: string;
  busProgressLabel: string;
  approachingLabel: string;
  darkLabel: string;
  lightLabel: string;
  arriveWaitCatch: string;
  speakRouteBtn: string;
  speakRouteHint: string;
  voiceMatched: string;
  gpsBlockedHelp: string;
  gpsUnavailableHelp: string;
  pickYourArea: string;
  retryGps: string;
  mapFilterAll: string;
  mapFilterBus: string;
  mapFilterMetro: string;
  mapFilterNcr: string;
  findStopOnMap: string;
  locateMeOnMap: string;
  directionBoth: string;
  directionUp: string;
  directionDown: string;
  zoomInLocalHint: string;
  nearestStopsLabel: string;
  iosInstallBtn: string;
  iosInstallModalTitle: string;
  iosInstallModalSubtitle: string;
  iosOpenInSafariWarning: string;
  iosCopySafariLink: string;
  iosLinkCopied: string;
  iosStep1Title: string;
  iosStep1Desc: string;
  iosStep2Title: string;
  iosStep2Desc: string;
  iosStep3Title: string;
  iosStep3Desc: string;
  iosGotIt: string;
  installSectionTitle: string;
  installSectionDesc: string;
  installedStandaloneLabel: string;
  iosBannerHint: string;
  backBtn: string;
  backToHome: string;
  closeBtn: string;
}

export const DICT: Record<Language, Translations> = {
  en: {
    brandTitle: 'GuruGo',
    brandSubtitle: 'Gurugram Bus & Metro • Official GMCBL',
    tabPlanner: 'Planner',
    tabRoutes: 'Routes',
    tabMap: 'Transit Map',
    helpAndFares: 'Help & Fares',
    offlineReady: 'Offline Ready ✓',
    offlineActive: 'Offline Mode Active',
    from: 'From',
    to: 'To',
    fromPlaceholder: 'Search starting stop, metro or sector',
    toPlaceholder: 'Search destination stop, metro or sector',
    useNearestStop: 'Nearest Stop',
    locating: 'Locating…',
    locationDenied: 'Location access denied — select stop manually',
    swapAria: 'Swap origin and destination',
    live: 'Live',
    customTime: 'Custom',
    quickTrips: 'Quick Trips',
    myDailyCommutes: 'My Daily Commutes',
    saveCurrentCommute: 'Save Route',
    autoFlips4pm: 'Auto-flips at 4 PM',
    flippedEvening: 'Evening return mode',
    resultsFound: 'Routes Found',
    noResultsTitle: 'No direct or 1-transfer bus found',
    noResultsDesc: 'Try the Metro fallback option below or pick a nearby major hub.',
    fastest: 'Fastest',
    fewestTransfers: 'Fewest Transfers',
    acOnly: 'AC Only',
    direct: 'Direct',
    oneTransfer: '1 Transfer',
    bestRoute: 'Best Route',
    acAvailable: 'AC',
    stopsAndTimes: 'Stops & times ▾',
    hideDetails: 'Hide details ▲',
    fullTimetable: 'Full Timetable',
    expand: 'Expand ▾',
    collapse: 'Collapse ▴',
    viewOnMap: 'View on Map',
    googleMapsRoute: 'Google Maps ↗',
    liveTraffic: 'Live Traffic ↗',
    officialPdf: 'Official PDF ↗',
    shareWhatsapp: 'WhatsApp Share',
    safeRideShare: 'Safe Ride',
    remindMe: 'Remind',
    board: 'Board',
    switchBus: 'Switch Bus',
    getOff: 'Get Off',
    alsoAt: 'Also at:',
    lastBusToday: 'Last bus today',
    serviceEnded: 'Service ended for today',
    longWaitAhead: 'Long wait ahead',
    fasterRightNow: 'Faster Right Now (Metro Fallback)',
    viewMetroRoute: 'Open in Google Maps ↗',
    leaveIn: 'Leave in',
    leaveNow: 'Leave now!',
    walkBuffer: 'walk buffer',
    smartCardLabel: 'Smart Card',
    cashFareLabel: 'Cash',
    searchAllPlaceholder: 'Stop, landmark (HUDA, Cyber Hub) or sector…',
    recentSearches: 'Recent Searches',
    metroStations: 'Metro Stations',
    majorHubs: 'Major Transfer Hubs',
    sectorsAndStops: 'Sectors & Bus Stops',
    routesFilterAll: 'All',
    routesFilterVerified: 'Verified',
    routesFilterAc: 'AC Buses',
    routesFilterLocal: 'Gurugram Local',
    routesFilterNcr: 'Delhi / NCR',
    routesFilterPdfOnly: 'PDF Only',
    planOnThisRoute: 'Plan on this Route',
    viewRouteOnMap: 'Route on Map',
    verified: 'Verified',
    pdfOnly: 'PDF Only',
    schematicView: 'Schematic Map',
    liveMapView: 'Live Map (OSM)',
    fitToTrip: 'Fit to Trip',
    standOn: 'Stand on:',
    walkDirectionsMaps: 'Walk to Exact Stop (Maps) ↗',
    swapOppositeSide: 'Swap Opposite Side ⇄',
    upcomingBusesHere: 'Upcoming Buses from This Stop',
    reportLandmark: 'Report Landmark / Timetable Change',
    faresAndSafetyTitle: 'GMCBL Fares & Commuter Safety',
    officialFareSlabs: 'Official Fare Slabs',
    emergencyHelplines: 'Emergency & Helplines',
    fareRules: 'Official Fare Rules',
    footerDisclaimer: 'Source: gmcbl.in official timetable PDFs. Schedules are estimated — arrive 5–7 min early and check official PDFs for revisions.',
    pulseTitle: 'Commuter Pulse',
    pulseOnThisBus: 'On this bus right now?',
    pulseSpotted: 'Spotted',
    pulseDelayed: 'Delayed',
    pulseSeats: 'Seats Available',
    pulseCrowded: 'Crowded',
    pulseAcOk: 'AC Working',
    pulseSetupNote: 'Connect Supabase keys in .env.local to enable live crowdsourced reports (no fake data shown).',
    pulseEmptyRecent: 'No rider reports in the last 45 minutes — be the first to share.',
    pulseRateLimited: 'You reported this route recently. Please wait before reporting again.',
    reminderTitle: 'Set Bus Reminder',
    setReminder: 'Set Reminder',
    cancel: 'Cancel',
    matchingStops: 'matching stops',
    estLabel: 'Est.',
    totalLabel: 'Total',
    intermediateStopsLabel: 'intermediate stops',
    activeReminder: 'active reminder',
    activeReminders: 'active reminders',
    clearLabel: 'Clear',
    reminderSetFor: 'Reminder set for Bus',
    reminderToastDesc: "We'll alert you before",
    voiceSearch: 'Voice search',
    listening: 'Listening…',
    voiceNotSupported: 'Voice search is not supported in this browser.',
    nearbyDirectTitle: 'Direct bus nearby!',
    nearbyDirectCta: 'Use this stop',
    returnLastBus: 'Last return bus:',
    planReturn: 'Plan Return',
    copyTripLink: 'Copy Link',
    linkCopied: 'Trip link copied!',
    installAppTitle: 'Install GuruGo App',
    installAppDesc: 'Save on home screen for instant offline access inside Metro & underpasses.',
    installNow: 'Install',
    dismiss: 'Dismiss',
    largeTextToggle: 'Large text mode',
    communityLandmarks: 'Community Stop Landmarks',
    noCommunityLandmarks: 'No commuter landmark notes yet — add one below.',
    supabaseNotConnected: 'Supabase Not Connected',
    busProgressLabel: 'Schedule progress',
    approachingLabel: 'Approaching',
    darkLabel: 'Dark',
    lightLabel: 'Light',
    arriveWaitCatch: 'Arrive',
    speakRouteBtn: 'Speak Route',
    speakRouteHint: 'Say e.g. "HUDA to Cyber Hub"',
    voiceMatched: 'Heard:',
    gpsBlockedHelp: 'Browser/OS blocked GPS. Allow Location in browser settings (or pick your nearest area below):',
    gpsUnavailableHelp: 'GPS signal unavailable right now — pick your nearest area below:',
    pickYourArea: 'Quick Pick Your Area',
    retryGps: 'Retry GPS',
    mapFilterAll: 'All',
    mapFilterBus: 'Buses',
    mapFilterMetro: 'Metro',
    mapFilterNcr: 'NCR',
    findStopOnMap: 'Find stop on map (e.g. Cyber Hub, Rajiv Chowk)…',
    locateMeOnMap: 'Locate Me',
    directionBoth: 'Both',
    directionUp: 'UP',
    directionDown: 'DOWN',
    zoomInLocalHint: 'Zoom in to reveal all local stops',
    nearestStopsLabel: 'Local stops visible',
    iosInstallBtn: 'Install on iPhone',
    iosInstallModalTitle: 'Install on iPhone / iPad',
    iosInstallModalSubtitle: 'Apple Safari requires adding apps via the Share menu — takes 10 seconds:',
    iosOpenInSafariWarning: 'You are viewing this inside another app/browser. Copy the link and open it in Apple Safari first:',
    iosCopySafariLink: 'Copy Link for Safari',
    iosLinkCopied: 'Link copied! Open Safari & paste',
    iosStep1Title: 'Tap the Share button',
    iosStep1Desc: 'Tap the square with upward arrow at the bottom center of Safari.',
    iosStep2Title: 'Tap "Add to Home Screen"',
    iosStep2Desc: 'Scroll down the menu and tap Add to Home Screen (+).',
    iosStep3Title: 'Tap "Add" at top right',
    iosStep3Desc: 'GuruGo will appear on your Home Screen and work full-screen & offline.',
    iosGotIt: 'Got it',
    installSectionTitle: 'Install App (Android & iPhone)',
    installSectionDesc: 'Add GuruGo to your home screen for full-screen & offline access inside Metro stations.',
    installedStandaloneLabel: 'Installed — running in full-screen app mode ✓',
    iosBannerHint: 'Tap to see 3 easy Safari steps',
    backBtn: 'Back',
    backToHome: 'Home',
    closeBtn: 'Close',
  },
  hi: {
    brandTitle: 'गुरुगो',
    brandSubtitle: 'गुरुग्राम बस व मेट्रो • आधिकारिक GMCBL',
    tabPlanner: 'प्लानर',
    tabRoutes: 'रूट',
    tabMap: 'ट्रांज़िट मैप',
    helpAndFares: 'सहायता व किराया',
    offlineReady: 'ऑफ़लाइन तैयार ✓',
    offlineActive: 'ऑफ़लाइन मोड सक्रिय',
    from: 'कहाँ से',
    to: 'कहाँ तक',
    fromPlaceholder: 'शुरुआती स्टॉप, मेट्रो या सेक्टर खोजें',
    toPlaceholder: 'गंतव्य स्टॉप, मेट्रो या सेक्टर खोजें',
    useNearestStop: 'नज़दीकी स्टॉप',
    locating: 'खोज रहे हैं…',
    locationDenied: 'लोकेशन बंद है — स्टॉप चुनें',
    swapAria: 'स्थान बदलें',
    live: 'लाइव',
    customTime: 'समय चुनें',
    quickTrips: 'त्वरित यात्रा',
    myDailyCommutes: 'मेरी दैनिक यात्राएँ',
    saveCurrentCommute: 'रूट सेव करें',
    autoFlips4pm: 'शाम 4 बजे स्वतः उलटता है',
    flippedEvening: 'शाम की वापसी दिशा',
    resultsFound: 'रूट मिले',
    noResultsTitle: 'कोई सीधी या 1-ट्रांसफ़र बस नहीं मिली',
    noResultsDesc: 'नीचे दिए गए मेट्रो विकल्प या नज़दीकी प्रमुख हब को चुनें।',
    fastest: 'सबसे तेज़',
    fewestTransfers: 'कम बदलाव',
    acOnly: 'केवल AC',
    direct: 'सीधी बस',
    oneTransfer: '1 बदलाव',
    bestRoute: 'सबसे अच्छा रूट',
    acAvailable: 'AC',
    stopsAndTimes: 'स्टॉप और समय ▾',
    hideDetails: 'छुपाएँ ▲',
    fullTimetable: 'पूरी समय-सारिणी',
    expand: 'खोलें ▾',
    collapse: 'समेटें ▴',
    viewOnMap: 'मैप पर देखें',
    googleMapsRoute: 'गूगल मैप्स ↗',
    liveTraffic: 'लाइव ट्रैफ़िक ↗',
    officialPdf: 'आधिकारिक PDF ↗',
    shareWhatsapp: 'व्हाट्सएप शेयर',
    safeRideShare: 'सेफ़ राइड',
    remindMe: 'अलर्ट',
    board: 'चढ़ें',
    switchBus: 'बस बदलें',
    getOff: 'उतरें',
    alsoAt: 'अगली बसें:',
    lastBusToday: 'आज की आखिरी बस',
    serviceEnded: 'आज सेवा समाप्त',
    longWaitAhead: 'लंबा इंतज़ार',
    fasterRightNow: 'अभी तेज़ विकल्प (मेट्रो)',
    viewMetroRoute: 'गूगल मैप्स में खोलें ↗',
    leaveIn: 'निकलें',
    leaveNow: 'अभी निकलें!',
    walkBuffer: 'पैदल समय',
    smartCardLabel: 'स्मार्ट कार्ड',
    cashFareLabel: 'नकद',
    searchAllPlaceholder: 'स्टॉप, लैंडमार्क (HUDA, Cyber Hub) या सेक्टर…',
    recentSearches: 'हाल की खोजें',
    metroStations: 'मेट्रो स्टेशन',
    majorHubs: 'प्रमुख ट्रांसफ़र हब',
    sectorsAndStops: 'सेक्टर और बस स्टॉप',
    routesFilterAll: 'सभी',
    routesFilterVerified: 'सत्यापित',
    routesFilterAc: 'AC बसें',
    routesFilterLocal: 'गुरुग्राम लोकल',
    routesFilterNcr: 'दिल्ली / NCR',
    routesFilterPdfOnly: 'केवल PDF',
    planOnThisRoute: 'इस रूट पर प्लान करें',
    viewRouteOnMap: 'मैप पर रूट',
    verified: 'सत्यापित',
    pdfOnly: 'केवल PDF',
    schematicView: 'स्कीमैटिक मैप',
    liveMapView: 'लाइव मैप (OSM)',
    fitToTrip: 'यात्रा दिखाएँ',
    standOn: 'कहाँ खड़े हों:',
    walkDirectionsMaps: 'पैदल रास्ता (मैप्स) ↗',
    swapOppositeSide: 'दूसरी दिशा ⇄',
    upcomingBusesHere: 'इस स्टॉप से आने वाली बसें',
    reportLandmark: 'लैंडमार्क / समय बदलाव बताएं',
    faresAndSafetyTitle: 'GMCBL किराया और सुरक्षा',
    officialFareSlabs: 'आधिकारिक किराया स्लैब',
    emergencyHelplines: 'आपातकालीन और हेल्पलाइन',
    fareRules: 'आधिकारिक किराया नियम',
    footerDisclaimer: 'स्रोत: gmcbl.in की आधिकारिक समय-सारिणी PDF। समय अनुमानित है — कृपया 5–7 मिनट पहले पहुँचें।',
    pulseTitle: 'यात्री लाइव अपडेट',
    pulseOnThisBus: 'क्या आप अभी इस बस में हैं?',
    pulseSpotted: 'बस दिखी',
    pulseDelayed: 'देरी से',
    pulseSeats: 'सीट खाली',
    pulseCrowded: 'भीड़',
    pulseAcOk: 'AC चालू',
    pulseSetupNote: 'लाइव यात्री अपडेट के लिए .env.local में Supabase कुंजी जोड़ें (कोई नकली डेटा नहीं दिखाया जाता)।',
    pulseEmptyRecent: 'पिछले 45 मिनट में कोई रिपोर्ट नहीं — पहले यात्री बनें।',
    pulseRateLimited: 'आपने हाल ही में इस रूट की रिपोर्ट भेजी है। कृपया कुछ मिनट प्रतीक्षा करें।',
    reminderTitle: 'बस अलर्ट सेट करें',
    setReminder: 'अलर्ट सेट करें',
    cancel: 'रद्द करें',
    matchingStops: 'स्टॉप मिले',
    estLabel: 'अनुमानित',
    totalLabel: 'कुल',
    intermediateStopsLabel: 'बीच के स्टॉप',
    activeReminder: 'सक्रिय अलर्ट',
    activeReminders: 'सक्रिय अलर्ट',
    clearLabel: 'हटाएँ',
    reminderSetFor: 'अलर्ट सेट हुआ: बस',
    reminderToastDesc: 'आपको इससे पहले सूचित करेंगे:',
    voiceSearch: 'बोलकर खोजें',
    listening: 'सुन रहे हैं…',
    voiceNotSupported: 'यह ब्राउज़र वॉइस सर्च सपोर्ट नहीं करता।',
    nearbyDirectTitle: 'पास से सीधी बस उपलब्ध!',
    nearbyDirectCta: 'यह स्टॉप चुनें',
    returnLastBus: 'वापसी की आखिरी बस:',
    planReturn: 'वापसी प्लान करें',
    copyTripLink: 'लिंक कॉपी करें',
    linkCopied: 'यात्रा लिंक कॉपी हो गया!',
    installAppTitle: 'गुरुगो ऐप इंस्टॉल करें',
    installAppDesc: 'मेट्रो व अंडरपास में बिना इंटरनेट चलाने के लिए होम स्क्रीन पर जोड़ें।',
    installNow: 'इंस्टॉल करें',
    dismiss: 'बंद करें',
    largeTextToggle: 'बड़ा फ़ॉन्ट मोड',
    communityLandmarks: 'यात्रियों द्वारा बताए गए लैंडमार्क',
    noCommunityLandmarks: 'अभी कोई यात्री टिप्पणी नहीं है — नीचे से जोड़ें।',
    supabaseNotConnected: 'Supabase जुड़ा नहीं है',
    busProgressLabel: 'शेड्यूल स्थिति',
    approachingLabel: 'आने वाला स्टॉप',
    darkLabel: 'डार्क',
    lightLabel: 'लाइट',
    arriveWaitCatch: 'पहुँच',
    speakRouteBtn: 'बोलकर रूट खोजें',
    speakRouteHint: 'बोलें जैसे: "राजीव चौक से साइबर हब"',
    voiceMatched: 'सुना गया:',
    gpsBlockedHelp: 'ब्राउज़र/सिस्टम ने लोकेशन बंद रखी है। सेटिंग्स से Allow करें या नीचे अपना नज़दीकी क्षेत्र चुनें:',
    gpsUnavailableHelp: 'अभी GPS सिग्नल नहीं मिला — नीचे अपना नज़दीकी क्षेत्र चुनें:',
    pickYourArea: 'अपना नज़दीकी क्षेत्र चुनें',
    retryGps: 'GPS फिर से आज़माएँ',
    mapFilterAll: 'सभी',
    mapFilterBus: 'बसें',
    mapFilterMetro: 'मेट्रो',
    mapFilterNcr: 'NCR',
    findStopOnMap: 'मैप पर स्टॉप खोजें (Cyber Hub, राजीव चौक)…',
    locateMeOnMap: 'मेरी लोकेशन',
    directionBoth: 'दोनों',
    directionUp: 'UP',
    directionDown: 'DOWN',
    zoomInLocalHint: 'सभी लोकल स्टॉप देखने के लिए ज़ूम करें',
    nearestStopsLabel: 'लोकल स्टॉप दिख रहे हैं',
    iosInstallBtn: 'iPhone पर इंस्टॉल करें',
    iosInstallModalTitle: 'iPhone / iPad पर इंस्टॉल करें',
    iosInstallModalSubtitle: 'Apple Safari में सीधे इंस्टॉल पॉपअप नहीं आता — नीचे दिए 3 आसान स्टेप्स से 10 सेकंड में होम स्क्रीन पर जोड़ें:',
    iosOpenInSafariWarning: 'आप अभी Safari में नहीं हैं। पहले यह लिंक कॉपी करें और Apple Safari में खोलें:',
    iosCopySafariLink: 'Safari के लिए लिंक कॉपी करें',
    iosLinkCopied: 'लिंक कॉपी हो गया! Safari में पेस्ट करें',
    iosStep1Title: 'नीचे Share आइकन दबाएँ',
    iosStep1Desc: 'Safari में सबसे नीचे बीच में ऊपर की ओर तीर वाला Share आइकन दबाएँ।',
    iosStep2Title: '"Add to Home Screen" चुनें',
    iosStep2Desc: 'मेनू में थोड़ा नीचे स्क्रॉल करें और Add to Home Screen (+) पर टैप करें।',
    iosStep3Title: 'ऊपर दाएँ "Add" पर टैप करें',
    iosStep3Desc: 'गुरुगो आपकी होम स्क्रीन पर ऐप की तरह जुड़ जाएगा और बिना इंटरनेट भी चलेगा।',
    iosGotIt: 'समझ गया',
    installSectionTitle: 'ऐप इंस्टॉल करें (Android व iPhone)',
    installSectionDesc: 'मेट्रो और अंडरपास में बिना इंटरनेट व फुल-स्क्रीन उपयोग के लिए गुरुगो को होम स्क्रीन पर जोड़ें।',
    installedStandaloneLabel: 'ऐप इंस्टॉल है और फुल-स्क्रीन मोड में चल रहा है ✓',
    iosBannerHint: 'Safari में 3 आसान स्टेप्स देखें',
    backBtn: 'वापस',
    backToHome: 'होम',
    closeBtn: 'बंद करें',
  },
};
