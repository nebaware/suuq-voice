// i18n - EVERY user-facing string in four languages: Amharic (Ge'ez script),
// Afaan Oromo, Somali, English. The language switcher is a first-class citizen:
// ?lang= in the URL wins, then the saved choice, then the user profile, then 'en'.
// Product/category/market names come localized from the API (?lang=...); these are
// the UI chrome strings. Pilot translations - native-speaker review pending
// (same note as src/i18n/products.js on the backend).

export const LANGS = [
  { code: "am", native: "አማርኛ" },
  { code: "orm", native: "Afaan Oromoo" },
  { code: "som", native: "Soomaali" },
  { code: "en", native: "English" },
];

export const DEFAULT_LANG = "en";

const dict = {
  // ── brand / nav ──────────────────────────────────────────────────────
  tagline: {
    en: "Speak it, sell it.",
    am: "ተናገር፣ ሻጠ።",
    orm: "Dubbadhi, gurgudhi.",
    som: "Ku hadal, iibi.",
  },
  navHome: { en: "Home", am: "መነሻ", orm: "Fuula duraa", som: "Guriga" },
  navBrowse: { en: "Market", am: "ገበያ", orm: "Dirree", som: "Suuqa" },
  navOrders: { en: "My orders", am: "ትዕዛዞቼ", orm: "Ajjajota koo", som: "Dalabyadadayda" },
  navCart: { en: "Cart", am: "ጋሪ", orm: "Gaarii", som: "Baska" },
  navLogin: { en: "Log in", am: "ግባ", orm: "Seeni", som: "Gal" },
  navLogout: { en: "Log out", am: "ውጣ", orm: "Bahi", som: "Bax" },
  navProfile: { en: "Profile", am: "መገለጫ", orm: "Fuula koo", som: "Xogtayda" },

  // ── hero / home ──────────────────────────────────────────────────────
  heroTitle: {
    en: "Speak it, sell it.",
    am: "ተናገር፣ ሻጠ።",
    orm: "Dubbadhi, gurgudhi.",
    som: "Ku hadal, iibi.",
  },
  heroSub: {
    en: "One voice note becomes a real listing in Dire Dawa's markets. Reserve, pay with telebirr or Chapa, and get a digital receipt - on any phone.",
    am: "አንድ የድምጽ መልእክት በድሬዳዋ ገበያዎች እውነተኛ የሽያጭ ዝርዝር ይሆናል። ያስይዙ፣ በቴሌብር ወይም ቻፓ ይክፈሉ፣ ዲጂታል ማረጋገጫ ያግኙ - በማንኛውም ስልክ።",
    orm: "Ballee tokko dirree dawaa keessatti beekamaa dhugaadhaa ta'a. Qabadhu, telebirr ykn Chaapaan kaffaalaa, ragaan dijitaalaa argadhu - bilbilaa kam irrutti oolle.",
    som: "Fariin cod hal ah ayay noqotaa liiska dhabta ah ee suuqyada Dire Dawa. Keydi, telebirr ama Chapa ku bixi, rasid dijitaal ah hel - telefoon kasta.",
  },
  browseMarket: {
    en: "Browse the market",
    am: "ገበያውን ይቃኙ",
    orm: "Dirree ilaali",
    som: "Suuqa baadh",
  },
  categoriesTitle: { en: "Shop by category", am: "በምድብ ይግዙ", orm: "Gosaan bitaa", som: "Qayb ahaan iibsado" },
  trendingTitle: { en: "Trending now", am: "አሁን ታዋቂ", orm: "Ammaa beekamaa", som: "Hadda caan ah" },
  dealsTitle: { en: "Good prices today", am: "ዛሬ ጥሩ ዋጋ", orm: "Har'a gatii qooda", som: "Maanta qiimo fiican" },
  views: { en: "views", am: "ትብብር", orm: "ilaalcha", som: "daawo" },
  ordersWord: { en: "orders", am: "ትዕዛዞች", orm: "ajajaja", som: "dalabyo" },
  trustVerified: { en: "Verified vendors", am: "የተረጋገጡ ነጋዴዎች", orm: "Gurgessoota dhugoomaman", som: "Iibiyayaal la xaqiijiyay" },
  trustReceipts: { en: "Digital receipts", am: "ዲጂታል ማረጋገጫዎች", orm: "Ragaalee dijitaalaa", som: "Rasidyada dijitaalka ah" },
  trustPay: { en: "telebirr & Chapa", am: "ቴሌብር እና ቻፓ", orm: "telebirr fi Chaapaa", som: "telebirr iyo Chapa" },
  trustCash: { en: "Cash on pickup", am: "ስጦታ ላይ ጥሬ ገንዘብ", orm: "Fuudhinsa irratti maallaqa", som: "Lacag marka la qaadiyo" },

  // ── search / voice ───────────────────────────────────────────────────
  searchPlaceholder: {
    en: "Search mango, ashewa, under 100 birr…",
    am: "ማንጎ፣ አሸዋ፣ ከ100 ብር በታች ይፈልጉ…",
    orm: "Mangoo, ashewaa, birr 100 gadii barbaadi…",
    som: "Maango, ashewa, ka yar 100 birr raadi…",
  },
  voiceButton: { en: "Voice search", am: "የድምጽ ፍለጋ", orm: "Barbaacha sagalee", som: "Raadinta codka" },
  voiceTitle: { en: "Voice search (beta)", am: "የድምጽ ፍለጋ (ቤታ)", orm: "Barbaacha sagalee (beta)", som: "Raadinta codka (beta)" },
  voiceBetaNote: {
    en: "On Telegram this is a real voice note. In the browser, type what you would SAY and the same AI answers.",
    am: "በቴሌግራም እውነተኛ የድምጽ መልእክት ነው። በብራውዘር የሚሉትን ይጻፉ - ተመሳሳይ AI ይመልሳል።",
    orm: "Tiligraam irratti ballee dhugaa dha. Braawzaritti akkasitti jedhu jettiitti barreessi - AI tokkoon deebi'a.",
    som: "Telegram-ka waa fariin cod dhab ah. Browser-ka waxaad qoraa waxaad dhahaysay - AI isla ah ayaa jawaabaya.",
  },
  voicePlaceholder: {
    en: "e.g. \"cheapest mango in ashewa\" or \"what can I get under 100 birr?\"",
    am: "ለምሳሌ \"በአሸዋ ርካሽ ማንጎ\" ወይም \"ከ100 ብር በታች ምን አለ?\"",
    orm: "fkn \"ashewaa mangoo gatii xiqqaa\" ykn \"birr 100 gadii maali jira?\"",
    som: "tus \"maango qiimo jaban ashewa\" ama \"wax ka yar 100 birr maxaan helaa?\"",
  },
  voiceSend: { en: "Ask", am: "ጠይቅ", orm: "Gaafadhu", som: "Weydii" },
  voiceSeeListings: { en: "See matching listings", am: "ተዛማጅ ዝርዝሮችን ይመልከቱ", orm: "Wal fakkaatu ilaali", som: "Liiska la mid ah eeg" },

  // ── product card / detail ────────────────────────────────────────────
  per: { en: "per", am: "ለ", orm: "odoo", som: "haligii" },
  kgLeft: { en: "left", am: "ቀርቷል", orm: "hafan", som: "harsan" },
  soldBy: { en: "Sold by", am: "ሻጭ", orm: "Gurgessaa", som: "Iibiye" },
  verified: { en: "Verified", am: "የተረጋገጠ", orm: "Dhugoomame", som: "La xaqiijiyay" },
  reserve: { en: "Reserve", am: "ያስይዙ", orm: "Qabadhu", som: "Keydi" },
  addedToCart: {
    en: "Added to your cart",
    am: "ወደ ጋሪዎ ታክሏል",
    orm: "Gaarii keetti dabalame",
    som: "Baskaada lagu daray",
  },
  viewCart: { en: "View cart", am: "ጋሪውን ይመልከቱ", orm: "Gaarii ilaali", som: "Baska eeg" },
  outOfStock: { en: "Out of stock", am: "አልቋል", orm: "Dhumera", som: "Dhamaaday" },
  aiGenerated: { en: "From a voice note", am: "ከድምጽ መልእክት", orm: "Ballee irraa", som: "Fariin cod ka imid" },
  qty: { en: "Quantity", am: "መጠን", orm: "Hedduu", som: "Tiro" },
  similar: { en: "Similar in this market", am: "በዚህ ገበያ ተመሳሳይ", orm: "Dirree kanaa wal fakkaatu", som: "Kuwa la mid ah suuqa" },
  price: { en: "Price", am: "ዋጋ", orm: "Gatii", som: "Qiimo" },
  priceHistory: { en: "Recent price in this market", am: "በዚህ ገበያ የቅርብ ዋጋ", orm: "Gatii dhuma dirree kanaa", som: "Qiimaha dhawaan ee suuqa" },
  trendUp: { en: "rising", am: "እያስፋበት ነው", orm: "dabalaa jira", som: "kordhaya" },
  trendDown: { en: "falling", am: "እያስተካከለ ነው", orm: "guddaa jira", som: "hoos uaysa" },
  trendFlat: { en: "stable", am: "ተረጋግጧል", orm: "tajaajila" , som: "degan" },
  minLabel: { en: "min", am: "አነስተኛ", orm: "guddina" , som: "ugu yar" },
  medianLabel: { en: "typical", am: "መጠነኛ", orm: "iddo", som: "caadi" },
  maxLabel: { en: "max", am: "ከፍተኛ", orm: "olaanaa", som: "ugu badan" },
  noPriceData: { en: "Not enough price data yet", am: "የዋጋ መረጃ ገና አልበቃም", orm: "Deetaa gatii guutuu miti", som: "Xog qiimo ku filan maha" },
  sellerCardTitle: { en: "About the seller", am: "ስለ ሻጩ", orm: "Waa'ee gurgessaa", som: "Ku saabsan iibiyaha" },
  trustScore: { en: "Trust score", am: "የመተማመኛ ውጤት", orm: "Qabxii amanti", som: "Dhibcaha kalsoonida" },
  trades: { en: "trades", am: "ግብይቶች", orm: "gurgurta", som: "ganacsiyo" },
  reviewsTitle: { en: "Buyer reviews", am: "የገዢዎች ግምገማዎች", orm: "Maddileewwan bitaataa", som: "Faallooyinka iibsanayaasha" },
  noReviews: { en: "No reviews yet", am: "ገና ግምገማ የለም", orm: "Maddileewwan hin jiran", som: "Weli faallo ma jiraan" },
  listedOn: { en: "Listed", am: "ተመዝግቧል", orm: "Galmeesse", som: "Laga diiwaan geliyay" },
  alertMe: { en: "Alert me when back", am: "ሲመለስ ያሳውቁኝ", orm: "Yommuu deebi'u na beeksiisi", som: "Iigu waran marka la keeno" },
  alertOk: { en: "Restock alert saved - we will message you.", am: "ማሳወቂያ ተቀምጧል - እናሳውቅዎታለን።", orm: "Yaadachiisa kayyeeffame - isin beeksifna.", som: "Ogeysiis kaydsan - waan kugu sheegeyna." },
  priceFlagHigh: { en: "Above the usual market range", am: "ከተለመደው የገበያ ክልል በላይ", orm: "Hedduu olaanaa", som: "Ka sarreeya qiimaha caadiga" },
  priceFlagLow: { en: "Below the usual market range", am: "ከተለመደው የገበያ ክልል በታች", orm: "Gatii xiqqaa", som: "Ka yar qiimaha caadiga" },

  // ── badges ───────────────────────────────────────────────────────────
  badge_verified: { en: "Verified vendor", am: "የተረጋገጠ ነጋዴ", orm: "Gurgessaa dhugoomame", som: "Iibiye la xaqiijiyay" },
  badge_top_rated: { en: "Top rated", am: "ከፍተኛ ደረጃ", orm: "Sadarkaa olaanaa", som: "Darajo sarre" },
  badge_super_seller: { en: "Super seller", am: "ሊቅ ሻጭ", orm: "Gurgessaa jabaa", som: "Iibiye xeeladeysan" },
  badge_clean_record: { en: "Clean record", am: "ንጹህ ክፍያ", orm: "Kuttaa qulqullina", som: "Diiwaan nadiif" },
  badge_boosted: { en: "Boosted", am: "የተበረተበረ", orm: "Ol ka'a", som: "La soo saaray" },

  // ── browse / filters ─────────────────────────────────────────────────
  filters: { en: "Filters", am: "ማጣሪያዎች", orm: "Filannoo", som: "Shaandhooyin" },
  market: { en: "Market", am: "ገበያ", orm: "Dirree", som: "Suuq" },
  allMarkets: { en: "All markets", am: "ሁሉም ገበያዎች", orm: "Dirree hunda", som: "Dhammaan suuqyada" },
  category: { en: "Category", am: "ምድብ", orm: "Gosa", som: "Qayb" },
  allCategories: { en: "All categories", am: "ሁሉም ምድቦች", orm: "Gosa hunda", som: "Dhammaan qaybaha" },
  maxPrice: { en: "Max price (ETB)", am: "ከፍተኛ ዋጋ (ብር)", orm: "Gatii olaanaa (ETB)", som: "Qiimaha ugu badan (ETB)" },
  sort: { en: "Sort", am: "ማሰላለፍ", orm: "Tartiiba", som: "Kala soo bax" },
  sortRecommended: { en: "Recommended", am: "የተመከረ", orm: "Gorfame", som: "La taliyay" },
  sortPriceAsc: { en: "Cheapest first", am: "ርካሽ በመጀመሪያ", orm: "Gatii xiqqaa duraa", som: "Qiimo jaban hore" },
  sortNewest: { en: "Newest", am: "አዲስ በመጀመሪያ", orm: "Haaraa duraa", som: "Kusugubeyn" },
  clearFilters: { en: "Clear", am: "አጽዳ", orm: "Haqi", som: "Nadiifi" },
  resultsCount: { en: "{n} listings", am: "{n} ዝርዝሮች", orm: "beekamaa {n}", som: "{n} liis" },
  noResults: { en: "Nothing matches. Try another market, word or price.", am: "ተዛማጅ የለም። ሌላ ገበያ ወይም ቃል ይሞክሩ።", orm: "Wal hin argamne. Dirree ykn jecha bira yaali.", som: "Wax lama helin. Suuq ama kelmad kale isku day." },
  prev: { en: "Previous", am: "ወደ ኋላ", orm: "Duubatti", som: "Gadaab" },
  next: { en: "Next", am: "ወደ ፊት", orm: "Fuulduratti", som: "Hore" },

  // ── cart / checkout ──────────────────────────────────────────────────
  cartTitle: { en: "Your cart", am: "ጋሪዎ", orm: "Gaarii kee", som: "Baskaaga" },
  cartEmpty: { en: "Nothing reserved yet.", am: "ገና ምንም አልያዙም።", orm: "Yeroo hin qabne.", som: "Weli wax ma hayso." },
  cartEmptyCta: { en: "Find something good", am: "ጥሩ ነገር ይፈልጉ", orm: "Meeshii barbaadi", som: "Wax fiican raadi" },
  remove: { en: "Remove", am: "አስወግድ", orm: "Haqi", som: "Ka saar" },
  lineTotal: { en: "Line total", am: "የመስመር ጠቅላላ", orm: "Waliigalaa tarreewwaa", som: "Wadarta xadka" },
  checkoutTitle: { en: "Checkout", am: "ክፍያ", orm: "Kaffaaluu", som: "Bixinta" },
  reviewItems: { en: "Your reservations", am: "ያስይዟችሁት", orm: "Waan qabdan", som: "Waxaad haystaan" },
  paymentMethod: { en: "Payment", am: "ክፍያ", orm: "Kaffaalaa", som: "Lacag-bixinta" },
  methodTelebirr: { en: "telebirr (sandbox)", am: "ቴሌብር (ሳንድቦክስ)", orm: "telebirr (sanboxii)", som: "telebirr (sandbox)" },
  methodTelebirrNote: { en: "Pay from your telebirr wallet now.", am: "አሁን ከቴሌብር ቡኃዎ ይክፈሉ።", orm: "Amma telebirr irraa kaffaalaa.", som: "Hadda telebirr-kaaga ku bixi." },
  methodChapa: { en: "Chapa", am: "ቻፓ", orm: "Chaapaa", som: "Chapa" },
  methodChapaNote: { en: "Card or bank through Chapa's hosted checkout.", am: "ካርድ ወይም ባንክ በቻፓ በኩል።", orm: "Kaardii ykn baankii Chaapaan.", som: "Kaarka ama bangiga iyaga oo Chapa ah." },
  methodCash: { en: "Cash on pickup", am: "ስጦታ ላይ ጥሬ ገንዘብ", orm: "Fuudhinsa irratti maallaqa", som: "Lacag marka la qaadiyo" },
  methodCashNote: { en: "Pay the seller at the stall when you collect.", am: "ስጦታ ላይ ሻጩን ይክፈሉ።", orm: "Yommuu fuudhu gurgessaa kaffaalaa.", som: "Marka aad qaado iibiyaha si bixi." },
  bundleNote: {
    en: "Multi-item carts pay as ONE bundle payment (telebirr sandbox).",
    am: "ብዙ እቃ ጋሪ እንደ አንድ ጥቅል ክፍያ ይከፈላል (ቴሌብር ሳንድቦክስ)።",
    orm: "Meewwan hedduu tokkummaan kaffaalamu (telebirr sanboxii).",
    som: "Alaab badan waxay bixiyaan hal lacag-bixin (telebirr sandbox).",
  },
  placeOrder: { en: "Reserve & continue to payment", am: "ያስይዙና ወደ ክፍያ ይቀጥሉ", orm: "Qabaa'ii kaffaalaa itti fufi", som: "Keydi & bixinta sii wad" },
  loginRequired: { en: "Log in to finish your reservation.", am: "እርምጃዎን ለማጠናቀቅ ይግቡ።", orm: "Xumuraaf seenaa.", som: "Gal si aad dhammaystirto." },
  cashPlaced: {
    en: "Reservation placed. Pay the seller at pickup - your receipt is confirmed at hand-over.",
    am: "እርምጃው ተቀምጧል። ስጦታ ላይ ይክፈሉ - ማረጋገጫው ሲሰጥ ይረጋገጣል።",
    orm: "Qabameera. Fuudhinsatti kaffaalaa - ragaan kennamuutti mirkanaa'a.",
    som: "Waa la hayay. Marka la qaado bixi - rasidku isaga oo la siinayo ayuu xaqiijanayaa.",
  },
  viewOrders: { en: "Go to my orders", am: "ወደ ትዕዛዞቼ ይሂዱ", orm: "Ajjajota kotti", som: "Dalabyada aad" },
  totalBirr: { en: "Total", am: "ጠቅላላ", orm: "Waliigalaa", som: "Wadarta" },

  // ── orders ───────────────────────────────────────────────────────────
  ordersTitle: { en: "My orders", am: "ትዕዛዞቼ", orm: "Ajjajota koo", som: "Dalabyadadayda" },
  ordersEmpty: { en: "No orders yet - the market awaits.", am: "ገና ትዕዛዝ የለም - ገበያው ይጠብቅዎታል።", orm: "Ajjajaa hin jiru - dirree eega.", som: "Weli dalab ma jiro - suuqu ayaa kugu sugaya." },
  status_reserved: { en: "Reserved", am: "ተይዟል", orm: "Qabameera", som: "La hayay" },
  status_paid: { en: "Paid", am: "ተከፍሏል", orm: "Kaffaalameera", som: "La bixiyay" },
  status_awaiting_pickup: { en: "Awaiting pickup", am: "ለመውሰድ ቆይቷል", orm: "Fuudhaaf eegama", som: "La sugayo qaadista" },
  status_dispatched: { en: "On the way", am: "መንገድ ላይ", orm: "Karaa irratti", som: "Wadka" },
  status_delivered: { en: "Delivered", am: "ደርሏል", orm: "Gahameera", som: "La gaadhsiiyay" },
  status_rated: { en: "Rated", am: "ደረጃ ተሰጥቶታል", orm: "Darajaa argame", som: "La qiimeeyay" },
  status_cancelled: { en: "Cancelled", am: "ተሰርዟል", orm: "Haqameera", som: "La joojiyay" },
  status_expired: { en: "Expired", am: "ጊዜው ያለፈበት", orm: "Yeroo dhume", som: "Waqtigiisu dhamaaday" },
  status_refunded: { en: "Refunded", am: "ገንዘቡ ተመልሷል", orm: "Maallaqa deebi'e", som: "Lacagta la celisay" },
  payNow: { en: "Pay now", am: "አሁን ይክፈሉ", orm: "Amma kaffaalaa", som: "Hadda bixi" },
  cancelOrder: { en: "Cancel", am: "ስረዛ", orm: "Haquu", som: "Jooji" },
  cancelOk: { en: "Reservation cancelled.", am: "እርምጃው ተሰርዟል።", orm: "Haqameera.", som: "Waa la joojiyay." },
  viewReceipt: { en: "Receipt", am: "ማረጋገጫ", orm: "Ragaan", som: "Rasid" },
  receiptTitle: { en: "Digital receipt", am: "ዲጂታል ማረጋገጫ", orm: "Ragaan dijitaalaa", som: "Rasidka dijitaalka" },
  close: { en: "Close", am: "ዝጋ", orm: "Cufi", som: "Xir" },
  disputeBtn: { en: "Report a problem", am: "ችግር ይንገሩ", orm: "Rakkoo gabaasi", som: "Dhibaato sheeg" },
  disputeReason: {
    en: "What went wrong? (e.g. wrong goods, not delivered)",
    am: "ምን ችግር አለ? (ለምሳሌ ስህተት እቃ፣ አልደረሰም)",
    orm: "Maaltu dogoggora? (fkn meeshaa dogoggore, hin ngayne)",
    som: "Maxay khaldan? (tus alaabad khaldan, lama gaadhin)",
  },
  disputeOk: { en: "Problem reported - the operator will step in.", am: "ችግሩ ተከስቷል - ኦፕሬተሩ ይገባል።", orm: "Gabaasfameera - ogeessi gacha.", som: "Waa la sheegay - maamuluhu galayaa." },
  rateBtn: { en: "Rate this trade", am: "ደረጃ ይስጡ", orm: "Darajaa keni", som: "Qiimo bixi" },
  rateComment: { en: "Say a few words (optional)", am: "ጥቂት ቃላት ይጻፉ (አማራጭ)", orm: "Jecha muraasa (filannoo)", som: "Kelmo yar qor (ikhtiyaar)" },
  rateOk: { en: "Thanks - your rating builds market trust.", am: "እናመሰግናለን - ደረጃዎ ገበያውን ያጠናክራል።", orm: "Galatooma - darajaa kee amantii cimsa.", som: "Mahadsanid - qiimaadaka kalsoonida suuqa buuxinaysaa." },
  lockNote: {
    en: "Stock is locked for 60 minutes.",
    am: "ዕቃው ለ60 ደቂቃ ተይዟል።",
    orm: "Meeshiin sa'aati 60f qabameera.",
    som: "Alaabtu 60 daqiiqo ayaa la haysaa.",
  },
  orderFrom: { en: "from", am: "ከ", orm: "irraa", som: "ka" },

  // ── auth ─────────────────────────────────────────────────────────────
  loginTitle: { en: "Log in", am: "ግባ", orm: "Seeni", som: "Gal" },
  registerTitle: { en: "Create your account", am: "መለያዎን ይክፈቱ", orm: "Akkaawuntii banaa", som: "Akoon abuur" },
  toRegister: { en: "New here? Create an account", am: "አዲስ ነዎት? መለያ ይክፈቱ", orm: "Haaraa? Akkaawuntii banaa", som: "Cusub? Akoon abuur" },
  toLogin: { en: "Have an account? Log in", am: "መለያ አለዎት? ይግቡ", orm: "Akkaawuntii qabdaa? Seeni", som: "Akoon leh tahay? Gal" },
  demoHint: {
    en: "Demo buyer: +251911000012 · password demo1234",
    am: "የናሙና ገዢ: +251911000012 · የመግቢያ ቃል demo1234",
    orm: "Bitaa fakkii: +251911000012 · jecha icciti demo1234",
    som: "Iibsade tusaale: +251911000012 · fure demo1234",
  },
  fullName: { en: "Full name", am: "ሙሉ ስም", orm: "Maqaa guutuu", som: "Magaca oo buuxa" },
  phoneLabel: { en: "Phone", am: "ስልክ", orm: "Bilbilaa", som: "Telefoon" },
  passwordLabel: { en: "Password", am: "የመግቢያ ቃል", orm: "Jecha iccitii", som: "Fure" },
  iAm: { en: "I am a", am: "እኔ", orm: "Ani", som: "Anigu waxaan ahay" },
  roleBuyer: { en: "Buyer", am: "ገዢ", orm: "Bitaa", som: "Iibsade" },
  roleSeller: { en: "Seller", am: "ነጋዴ", orm: "Gurgessaa", som: "Iibiye" },
  storeNameLabel: { en: "Stall / store name", am: "የሱቅ ስም", orm: "Maqaa dukaanaa", som: "Magaca dukaanka" },
  languageLabel: { en: "Language", am: "ቋንቋ", orm: "Afaan", som: "Luqad" },
  createAccount: { en: "Create account", am: "መለያ ይክፈቱ", orm: "Banaa", som: "Abuur" },
  wrongCreds: { en: "Wrong phone or password.", am: "ስልክ ወይም የመግቢያ ቃል ስህተት ነው።", orm: "Bilbilaa ykn jecha iccitii dogoggore.", som: "Telefoon ama fure khalad." },

  // ── profile ──────────────────────────────────────────────────────────
  profileTitle: { en: "My profile", am: "መገለጫዬ", orm: "Fuula koo", som: "Xogtayda" },
  save: { en: "Save", am: "አስቀምጥ", orm: "Kayyessi", som: "Kaydi" },
  saved: { en: "Saved.", am: "ተቀምጧል።", orm: "Kayyeffame.", som: "Waa la kaydiyay." },
  alertsTitle: { en: "Restock alerts", am: "የእንደገና አቅርቦት ማሳወቂያ", orm: "Yaadachiisa deebii", som: "Ogeysiis dib-u-soo-celin" },
  alertProductLabel: { en: "Product", am: "ዕቃ", orm: "Meeshaa", som: "Alaab" },
  alertBtn: { en: "Set alert", am: "ማሳወቂያ ያዘጋጁ", orm: "Yaadachiisa", som: "Ogeysiis dheh" },

  // ── assistant ────────────────────────────────────────────────────────
  assistantTitle: { en: "Ask the market", am: "ገበያውን ይጠይቁ", orm: "Dirree gaafadhu", som: "Suuqa weydii" },
  assistantPlaceholder: {
    en: "What can I get under 100 birr?",
    am: "ከ100 ብር በታች ምን አገኘ?",
    orm: "Birr 100 gadii maali argama?",
    som: "Wax ka yar 100 birr maxaan helaa?",
  },
  chipCheap: { en: "Cheapest mango?", am: "ርካሽ ማንጎ?", orm: "Mangoo gatii xiqqaa?", som: "Maango qiimo jaban?" },
  chipBudget: { en: "Under 100 birr?", am: "ከ100 ብር በታች?", orm: "Birr 100 gadii?", som: "Ka yar 100 birr?" },
  chipTrusted: { en: "Most trusted seller?", am: "በጣም የሚታመን ሻጭ?", orm: "Gurgessaa amanamaa?", som: "Iibiye ugu kalsoonida badan?" },
  sources: { en: "From the live market", am: "ከበቂ ገበያ", orm: "Dirree dhugaa irraa", som: "Suuqa dhabta ah kaimid" },
  assistantNote: {
    en: "Answers are grounded in live listings only - no invented prices.",
    am: "መልሶች በተደረደሩ ዝርዝሮች ብቻ የተመሰረቱ ናቸው - የተፈጠሩ ዋጋዎች የሉም።",
    orm: "Deebiin beekamaa qabameen qofa - gatii bokkaa hin jiru.",
    som: "Jawaabaha waxay ku salaysan yihiin liisyada kaliya - qiimo loo ma malayn.",
  },

  // ── share feature ────────────────────────────────────────────────────
  share: { en: "Share", am: "አጋራ", orm: "Qoodsi", som: "Wadaag" },
  shareProduct: { en: "Share product", am: "ምርት አጋራ", orm: "Oomisha qoodsi", som: "Alaabta wadaag" },
  productLink: { en: "Product link", am: "ምርት ማገናኛ", orm: "Linkii oomishaa", som: "Linkiga alaabta" },
  copied: { en: "Copied", am: "ተቅዋሟል", orm: "Baafame", som: "La nuqul qaaday" },
  shareVia: { en: "Share via", am: "በሚተላለፍ", orm: "Ittiin qoodsi", som: "Ku wadaag" },
  close: { en: "Close", am: "ዝጋ", orm: "Cufi", som: "Xir" },
  left: { en: "left", am: "ቀርቷል", orm: "haqe", som: "ka haray" },
  birr: { en: "birr", am: "ብር", orm: "birri", som: "birr" },

  // ── wishlist feature ──────────────────────────────────────────────────
  addToWishlist: { en: "Add to wishlist", am: "ወደ ፍላጎት ዝርዝር ጨምር", orm: "Fe'uu barbaachisaa keessatti dabali", som: "Ku dar liiska rabitaanka" },
  removeFromWishlist: { en: "Remove from wishlist", am: "ከፍላጎት ዝርዝር አስወግድ", orm: "Fe'uu barbaachisaa irraa haqi", som: "Ka saar liiska rabitaanka" },
  inWishlist: { en: "In wishlist", am: "በፍላጎት ዝርዝር ውስጥ", orm: "Fe'uu barbaachisaa keessa", som: "Liiska rabitaanka ku jira" },
  addedToWishlist: { en: "Added to wishlist", am: "ወደ ፍላጎት ዝርዝር ተጨመረ", orm: "Fe'uu barbaachisaa keessatti dabalamte", som: "Liiska rabitaanka loogu daray" },
  removedFromWishlist: { en: "Removed from wishlist", am: "ከፍላጎት ዝርዝር ተወግዷል", orm: "Fe'uu barbaachisaa irraa haqamte", som: "Liiska rabitaanka laga saaray" },

  // ── states / misc ────────────────────────────────────────────────────
  loading: { en: "Loading the market…", am: "ገበያው በመጫን ላይ…", orm: "Dirree fe'amaa jira…", som: "Suuqa ayaa la soo dejinayaa…" },
  error: { en: "Something failed. Check your connection and retry.", am: "ችግር አጋጥሟል። ግንኙነትዎን ያረጋግጡ እና እንደገና ይሞክሩ።", orm: "Waan dogoggore. connection kee mirkaneessi, irra deebi'i.", som: "Waxay khaldatay. Xiriirkaada hubi oo ku celi." },
  retry: { en: "Retry", am: "እንደገና ይሞክሩ", orm: "Irra deebi'i", som: "Isku day mar kale" },
  offlineHint: {
    en: "Offline-tolerant by design - if this fails, the market will sync when you're back.",
    am: "ከመስመር ውጭ ቢሆንም ይታገሣል - ሲመለሱ ይመሳሰላል።",
    orm: "Bakka bu'insaan safaraa alaaf jiraachisa - yommuu galutti wal qabsiifama.",
    som: "Istcaga lama'an ixtiraama - markaad laabato waa la soo wada gelin.",
  },
  about: { en: "About the project", am: "ስለ ፕሮጀክቱ", orm: "Waa'ee pirojeektaanaa", som: "Ku saabsan mashruucda" },
  footerNote: {
    en: "Serverless at the edge · Dire Dawa pilot",
    am: "በጠርምራል እና ኤጅ አርክቴክቸር · የድሬዳዋ ሙከራ",
    orm: "Seeriverlesii edg irratti · Dirree Dawaa pilootii",
    som: "Serverless iyo edge · Tijaabada Dire Dawa",
  },
  loginToContinue: { en: "Log in to continue", am: "ለመቀጠል ይግቡ", orm: "Itti fufuuf seeni", som: "Si aad sii wadato gal" },
  operatorNote: {
    en: "The platform never holds your money - payments go seller-ward through telebirr/Chapa.",
    am: "መድረኩ ገንዘብዎን አያዙም - ክፍያው በቴሌብር/ቻፓ ወደ ሻጩ ይሄዳል።",
    orm: "Sirviicichi maallaqaa hin qabu - kaffaalni gurgessaa dhaqaba.",
    som: "Barabarku lacag ma haysto - lacagtu iibiyaha u gudubta telebirr/Chapa.",
  },
};

export function makeT(lang) {
  const pick = (l) => (v) => (v[l] || v.en);
  const L = pick(lang);
  return {
    lang,
    t: (key, vars) => {
      const v = dict[key];
      let s = v ? L(v) : key;
      if (vars) for (const [k, val] of Object.entries(vars)) s = s.replace("{" + k + "}", String(val));
      return s;
    },
  };
}

export function detectLang(searchParams, saved, profileLang) {
  const q = searchParams && searchParams.get ? searchParams.get("lang") : null;
  if (q && ["en", "am", "orm", "som"].includes(q)) return q;
  if (saved && ["en", "am", "orm", "som"].includes(saved)) return saved;
  if (profileLang && ["en", "am", "orm", "som"].includes(profileLang)) return profileLang;
  return DEFAULT_LANG;
}
