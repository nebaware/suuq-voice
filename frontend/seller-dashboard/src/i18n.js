import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export const LANGS = [
  { code: "en", native: "English" },
  { code: "am", native: "\u12A0\u121B\u122D\u129B" },
  { code: "orm", native: "Afaan Oromoo" },
  { code: "som", native: "Soomaali" },
];

const LANGUAGE_CODES = LANGS.map(({ code }) => code);
const LanguageContext = createContext(null);
const KEY = "sv_lang";

const dict = {
  language: { en: "Language", am: "ቋንቋ", orm: "Afaan", som: "Luqad" },
  sellerNavigation: { en: "Seller navigation", am: "የሻጭ ዳሰሳ", orm: "Navigeeshinii gurguraa", som: "Hagidda iibiyaha" },
  openMenu: { en: "Open menu", am: "ምናሌውን ክፈት", orm: "Baafata bani", som: "Fur liiska" },
  closeMenu: { en: "Close menu", am: "ምናሌውን ዝጋ", orm: "Baafata cufi", som: "Xir liiska" },
  navDashboard: { en: "Dashboard", am: "ዳሽቦርድ", orm: "Daashiboodii", som: "Shaxda guud" },
  navInventory: { en: "Inventory", am: "ክምችት", orm: "Kuusaa", som: "Kaydka" },
  navProducts: { en: "Products", am: "እቃዎች", orm: "Oomishaalee", som: "Badeecadaha" },
  navOrders: { en: "Orders", am: "ትዕዛዞች", orm: "Ajajoota", som: "Dalabyada" },
  navReport: { en: "Sales report", am: "የሽያጭ ሪፖርት", orm: "Gabaasa gurgurtaa", som: "Warbixinta iibka" },
  navProfile: { en: "My store", am: "መደብርዬ", orm: "Dukkaana koo", som: "Dukaankayga" },
  logout: { en: "Log out", am: "ውጣ", orm: "Ba'i", som: "Ka bax" },
  sellerCenter: { en: "Seller Center", am: "የሻጭ ማዕከል", orm: "Giddugala Gurguraa", som: "Xarunta Iibiyaha" },
  tagline: { en: "Speak it, sell it.", am: "ተናገር፣ ሻጠ።", orm: "Dubbadhu, gurguri.", som: "Ku hadal, iibi." },
  phone: { en: "Phone", am: "ስልክ", orm: "Bilbila", som: "Telefoon" },
  phonePlaceholder: { en: "Phone (+251...)", am: "ስልክ (+251...)", orm: "Bilbila (+251...)", som: "Telefoon (+251...)" },
  password: { en: "Password", am: "የይለፍ ቃል", orm: "Jecha icciitii", som: "Furaha sirta ah" },
  login: { en: "Log in", am: "ግባ", orm: "Seeni", som: "Gal" },
  loggingIn: { en: "Signing in…", am: "በመግባት ላይ…", orm: "Seenaa jira…", som: "Wuu galayaa…" },
  demoLogins: { en: "Demo logins (password demo1234):", am: "የሙከራ መግቢያዎች (የይለፍ ቃል demo1234):", orm: "Seensa yaalii (jecha icciitii demo1234):", som: "Gelitaanka tijaabada (furaha demo1234):" },
  sellerOnly: { en: "This screen is for seller accounts.", am: "ይህ ገጽ ለሻጭ መለያዎች ብቻ ነው።", orm: "Fuulli kun herrega gurgurtootaaf qofa.", som: "Boggan waxaa loogu talagalay akoonnada iibiyaha." },
  loading: { en: "Loading", am: "በመጫን ላይ", orm: "Fe'aa jira", som: "Waa la rarayaa" },
  retry: { en: "Retry", am: "እንደገና ሞክር", orm: "Irra deebi'i", som: "Mar kale isku day" },
  noData: { en: "No data yet", am: "እስካሁን መረጃ የለም", orm: "Ammaaf deetaan hin jiru", som: "Weli xog ma jirto" },
  trendChart: { en: "Revenue trend chart", am: "የገቢ አዝማሚያ ገበታ", orm: "Chaartii jijjiirama galii", som: "Jaantuska isbeddelka dakhliga" },

  salesLast7: { en: "Total sales (last 7 days)", am: "ጠቅላላ ሽያጭ (ያለፉት 7 ቀናት)", orm: "Gurgurtaa waliigalaa (guyyaa 7 darban)", som: "Wadarta iibka (7dii maalmood ee u dambeeyay)" },
  newSalesTrend: { en: "New sales vs prior week", am: "ከባለፈው ሳምንት አዲስ ሽያጭ", orm: "Gurgurtaa haaraa torban darbe waliin", som: "Iib cusub marka loo eego usbuucii hore" },
  noSalesYet: { en: "No sales yet", am: "እስካሁን ሽያጭ የለም", orm: "Ammaaf gurgurtaan hin jiru", som: "Weli wax iib ah ma jiro" },
  trendVsPriorWeek: { en: "{change}% vs prior week", am: "ከባለፈው ሳምንት {change}%", orm: "Torban darbe irraa {change}%", som: "{change}% marka loo eego usbuucii hore" },
  orders: { en: "Orders", am: "ትዕዛዞች", orm: "Ajajoota", som: "Dalabyada" },
  noOrders: { en: "No orders yet", am: "እስካሁን ትዕዛዝ የለም", orm: "Ammaaf ajajni hin jiru", som: "Weli dalab ma jiro" },
  avgOrder: { en: "Avg order", am: "አማካይ ትዕዛዝ", orm: "Ajaja giddugaleessaa", som: "Celceliska dalabka" },
  rating: { en: "Rating", am: "ደረጃ", orm: "Sadarkaa", som: "Qiimayn" },
  buyersCount: { en: "{count} buyers", am: "{count} ገዢዎች", orm: "Bittoota {count}", som: "{count} iibsade" },
  trustScore: { en: "Trust score", am: "የመተማመኛ ውጤት", orm: "Qabxii amanamummaa", som: "Dhibcaha kalsoonida" },
  earnBadges: { en: "Earn badges through reviews, trades, and verification", am: "በግምገማ፣ በግብይት እና በማረጋገጥ ባጆችን ያግኙ", orm: "Yaada, gurgurtaa fi mirkaneessaatiin mallattoo argadhu", som: "Calaamado ku hel faallooyin, ganacsi iyo xaqiijin" },
  openDisputes: { en: "{count} open dispute", am: "{count} ክፍት ክርክሮች", orm: "Waldhabdee banaa {count}", som: "{count} muran furan" },
  openDisputesPlural: { en: "{count} open disputes", am: "{count} ክፍት ክርክሮች", orm: "Waldhabdee banaa {count}", som: "{count} muran oo furan" },
  viewOrders: { en: "View in Orders", am: "በትዕዛዞች ውስጥ እይ", orm: "Ajajoota keessatti ilaali", som: "Ka eeg Dalabyada" },
  revenue14: { en: "Revenue by day (14 days)", am: "የ14 ቀናት ዕለታዊ ገቢ", orm: "Galii guyyaa guyyaan (guyyaa 14)", som: "Dakhliga maalinlaha ah (14 maalmood)" },
  in14Days: { en: "{amount} in 14 days", am: "በ14 ቀናት {amount}", orm: "Guyyaa 14 keessatti {amount}", som: "{amount} 14 maalmood gudahood" },
  topProducts: { en: "Top products", am: "ተወዳጅ ምርቶች", orm: "Oomishaalee gurguddoo", som: "Badeecadaha ugu sarreeya" },
  noPaidOrders: { en: "No paid orders yet", am: "እስካሁን የተከፈለ ትዕዛዝ የለም", orm: "Ammaaf ajajni kaffalame hin jiru", som: "Weli dalab la bixiyay ma jiro" },
  lowStockAlerts: { en: "Low stock alerts", am: "ዝቅተኛ ክምችት ማስጠንቀቂያዎች", orm: "Akeekkachiisa kuusaa xiqqaa", som: "Digniin kayd yar" },
  itemCount: { en: "{count} items", am: "{count} ዕቃዎች", orm: "Meeshaalee {count}", som: "{count} shay" },
  stockHealthy: { en: "Stock is healthy", am: "ክምችቱ በቂ ነው", orm: "Kuusaan gaarii dha", som: "Kaydku waa ku filan yahay" },
  unitsLeft: { en: "{count} {unit} left", am: "{count} {unit} ቀርቷል", orm: "{count} {unit} hafe", som: "{count} {unit} ayaa haray" },
  restock: { en: "Restock", am: "እንደገና አክማች", orm: "Irra deebi'ii guuti", som: "Dib u kaydi" },
  marketMix: { en: "Market mix", am: "የገበያ ስርጭት", orm: "Raabsa gabaa", som: "Qaybinta suuqyada" },
  storeHealth: { en: "Store health", am: "የመደብር ሁኔታ", orm: "Haala dukkaanaa", som: "Xaaladda dukaanka" },
  activeListings: { en: "Active listings", am: "ንቁ ዝርዝሮች", orm: "Tarree hojii irra jiru", som: "Liisaska firfircoon" },
  draftsToConfirm: { en: "Drafts to confirm", am: "ማረጋገጥ የሚጠብቁ ረቂቆች", orm: "Yaada mirkaneessuu eegaa jiru", som: "Qoraallo sugaya xaqiijin" },
  viewsTracked: { en: "Views tracked", am: "የተመዘገቡ እይታዎች", orm: "Ilaalcha galmaa'e", som: "Daawasho la diiwaangeliyay" },
  conversion: { en: "Conversion", am: "ወደ ግዢ የተቀየረ", orm: "Gara bittaatti jijjiirama", som: "U beddelashada iibka" },
  repeatBuyers: { en: "Repeat buyers", am: "ተደጋጋሚ ገዢዎች", orm: "Bittoota irra deddeebi'an", som: "Iibsadayaal soo noqnoqda" },

  currentStock: { en: "Current stock", am: "አሁን ያለ ክምችት", orm: "Kuusaa amma jiru", som: "Kaydka hadda jira" },
  activeListingsLow: { en: "{listings} active listings · {count} low stock", am: "{listings} ንቁ ዝርዝሮች · {count} ክምችት ዝቅተኛ", orm: "Tarree hojii irra jiru {listings} · kuusaa xiqqaa {count}", som: "{listings} liis firfircoon · kayd yar {count}" },
  stockThreshold: { en: "Stock reflects active listings. Low stock means 20% or less of the original quantity remains.", am: "ክምችቱ ንቁ ዝርዝሮችን ያሳያል። ከመጀመሪያው መጠን 20% ወይም ከዚያ በታች ሲቀር ክምችት ዝቅተኛ ነው።", orm: "Kuusaan tarree hojii irra jiru agarsiisa. Hanga jalqabaa keessaa 20% ykn isaa gadi yoo hafe kuusaan xiqqaadha.", som: "Kaydku wuxuu muujinayaa liisaska firfircoon. Kaydku wuu yar yahay marka 20% ama ka yar tiradii hore hadho." },
  remaining: { en: "Remaining", am: "የቀረ", orm: "Hafe", som: "Haraaga" },
  sold: { en: "Sold", am: "የተሸጠ", orm: "Gurgurame", som: "La iibiyay" },
  kioskSync: { en: "Kiosk sync", am: "የኪዮስክ ማመሳሰል", orm: "Walsimsiisa kiyooskii", som: "Isku xirka kiyoska" },
  stockStatus: { en: "Stock status", am: "የክምችት ሁኔታ", orm: "Haala kuusaa", som: "Xaaladda kaydka" },
  kioskTooltip: { en: "Offline kiosks use this listing version as the base for sales; devices are managed in the admin panel.", am: "ከመስመር ውጭ ያሉ ኪዮስኮች ይህን የዝርዝር ስሪት ለሽያጭ መነሻ ያደርጋሉ፤ መሣሪያዎች በአስተዳዳሪ ፓነል ይተዳደራሉ።", orm: "Kiyooskichi interneetii malee gurgurtaaf lakkoofsa tarree kana bu'uura godhata; meeshaaleen paanaalii bulchiinsaa keessatti to'atamu.", som: "Kiyoskooyinka aan internetka lahayn waxay noocan liiska u adeegsadaan saldhigga iibka; qalabka waxaa laga maamulaa qaybta maamulka." },
  restockSoon: { en: "Restock soon", am: "በቅርቡ እንደገና አክማች", orm: "Yeroo dhihoo keessatti guuti", som: "Dib u kaydi dhawaan" },
  inStock: { en: "In stock", am: "በክምችት አለ", orm: "Kuusaa keessa jira", som: "Kaydka wuu ku jiraa" },
  noActiveListings: { en: "No active listings to track", am: "ለመከታተል ንቁ ዝርዝሮች የሉም", orm: "Tarreen hojii irra jiru hordofuuf hin jiru", som: "Ma jiraan liisas firfircoon oo la raaco" },
  restockHints: { en: "Restock price hints", am: "የእንደገና ማከማቻ የዋጋ ምክሮች", orm: "Yaada gatii irra deebi'anii kuusuuf", som: "Talooyinka qiimaha dib-u-kaydinta" },
  priceHintsFailed: { en: "Some market price hints could not be loaded. Try again later.", am: "አንዳንድ የገበያ ዋጋ ምክሮች መጫን አልቻሉም። ቆይተው ይሞክሩ።", orm: "Yaadni gatii gabaa tokko tokko fe'amuu hin dandeenye. Booda irra deebi'i.", som: "Qaar ka mid ah talooyinka qiimaha suuqa lama soo rarin. Mar dambe isku day." },
  priceHintEmpty: { en: "Price hints appear for your top products with active listings", am: "ንቁ ዝርዝር ላላቸው ተወዳጅ ምርቶችዎ የዋጋ ምክሮች ይታያሉ", orm: "Oomishaalee kee gurgurtaa olaanoo tarree hojii irra qabanif yaadni gatii ni mul'ata", som: "Talooyinka qiimuhu waxay u muuqdaan badeecadahaaga ugu iibka badan ee firfircoon" },
  median: { en: "Median", am: "መካከለኛ ዋጋ", orm: "Gatii giddugaleessaa", som: "Qiimaha dhexe" },
  trend: { en: "Trend", am: "አዝማሚያ", orm: "Jijjiirama", som: "Isbeddel" },
  noMarketMedian: { en: "No market median yet", am: "እስካሁን የገበያ መካከለኛ ዋጋ የለም", orm: "Ammaaf gatiin giddugaleessaa gabaa hin jiru", som: "Weli ma jiro qiime dhexe oo suuqa ah" },
  typicalRange: { en: "Typical range: {low}–{high}", am: "የተለመደ ክልል: {low}–{high}", orm: "Daangaa baramaa: {low}–{high}", som: "Xadka caadiga ah: {low}–{high}" },
  rising: { en: "rising", am: "እየጨመረ", orm: "ol ka'aa jira", som: "kor u kacaya" },
  falling: { en: "falling", am: "እየቀነሰ", orm: "gadi bu'aa jira", som: "hoos u dhacaya" },
  flat: { en: "flat", am: "የተረጋጋ", orm: "tasgabbaa'aa", som: "deggan" },
  unknown: { en: "unknown", am: "ያልታወቀ", orm: "hin beekamne", som: "aan la aqoon" },

  newListing: { en: "New listing", am: "አዲስ ዝርዝር", orm: "Tarree haaraa", som: "Liis cusub" },
  close: { en: "Close", am: "ዝጋ", orm: "Cufi", som: "Xir" },
  voiceMode: { en: "Voice-style", am: "በድምጽ ዘይቤ", orm: "Akka sagaleetti", som: "Hab cod ah" },
  formMode: { en: "Form mode", am: "የቅጽ ዘዴ", orm: "Mala unkaa", som: "Habka foomka" },
  listingCreationMode: { en: "Listing creation mode", am: "የዝርዝር መፍጠሪያ ዘዴ", orm: "Mala tarree uumuu", som: "Habka samaynta liiska" },
  sayAtMarket: { en: "Say it like you would at the market", am: "በገበያ እንደሚናገሩት ይናገሩ", orm: "Akkuma gabaa irratti dubbattu dubbadhu", som: "U sheeg sida aad suuqa uga hadli lahayd" },
  typeOrDictate: { en: "Type or dictate one sentence. We’ll prepare a draft for your review.", am: "አንድ አረፍተ ነገር ይጻፉ ወይም በድምጽ ይናገሩ። እንዲገመግሙት ረቂቅ እናዘጋጃለን።", orm: "Hima tokko barreessi ykn sagaleedhaan dubbadhu. Akka ilaalteef yaada qopheessina.", som: "Qor hal jumlad ama ku hadal. Waxaan kuu diyaarinaynaa qoraal aad eegto." },
  dictate: { en: "Dictate", am: "በድምጽ ይናገሩ", orm: "Sagaleedhaan dubbadhu", som: "Ku hadal" },
  listening: { en: "Listening…", am: "በማዳመጥ ላይ…", orm: "Dhaggeeffachaa jira…", som: "Wuu dhegaysanayaa…" },
  speechUnavailable: { en: "Speech recognition is unavailable in this browser; type your listing here.", am: "በዚህ አሳሽ የድምጽ ማወቂያ አይገኝም፤ ዝርዝርዎን እዚህ ይጻፉ።", orm: "Biraawzara kana keessatti beekamtiin sagalee hin jiru; tarree kee asitti barreessi.", som: "Aqoonsiga codku kama shaqaynayo biraawsarkan; halkan ku qor liiskaaga." },
  speechInputFailed: { en: "Speech input failed: {error}", am: "የድምጽ ግቤት አልተሳካም: {error}", orm: "Galteen sagalee hin milkoofne: {error}", som: "Gelinta codku way fashilantay: {error}" },
  exampleListing: { en: "mango 20 kg Ashewa 65 birr", am: "ማንጎ 20 ኪ.ግ አሸዋ 65 ብር", orm: "mangoo 20 kg Ashewaa 65 birr", som: "maango 20 kg Ashewa 65 birr" },
  createAiDraft: { en: "Create AI draft", am: "የAI ረቂቅ ፍጠር", orm: "Yaada AI uumi", som: "Samee qoraal AI" },
  createFormDraft: { en: "Create form draft", am: "የቅጽ ረቂቅ ፍጠር", orm: "Yaada unkaa uumi", som: "Samee qoraal foom" },
  preparingDraft: { en: "Preparing draft…", am: "ረቂቅ በማዘጋጀት ላይ…", orm: "Yaada qopheessaa jira…", som: "Qoraalka ayaa la diyaarinayaa…" },
  loadingProductsMarkets: { en: "Loading products and markets", am: "ምርቶችን እና ገበያዎችን በመጫን ላይ", orm: "Oomishaalee fi gabaa fe'aa jira", som: "Badeecadaha iyo suuqyada ayaa la rarayaa" },
  product: { en: "Product", am: "ምርት", orm: "Oomisha", som: "Badeecad" },
  quantity: { en: "Quantity", am: "መጠን", orm: "Baay'ina", som: "Tiro" },
  unitPrice: { en: "Unit price (ETB)", am: "የአንድ ዋጋ (ETB)", orm: "Gatii tokkoo (ETB)", som: "Qiimaha halkii xabbo (ETB)" },
  market: { en: "Market", am: "ገበያ", orm: "Gabaa", som: "Suuq" },
  aiListingDraft: { en: "AI listing draft", am: "የAI ዝርዝር ረቂቅ", orm: "Yaada tarree AI", som: "Qoraalka liiska AI" },
  listingDraft: { en: "Listing draft", am: "የዝርዝር ረቂቅ", orm: "Yaada tarree", som: "Qoraalka liiska" },
  qtyUnit: { en: "Quantity / unit", am: "መጠን / መለኪያ", orm: "Baay'ina / safartuu", som: "Tiro / halbeeg" },
  price: { en: "Price", am: "ዋጋ", orm: "Gatii", som: "Qiime" },
  possibleDuplicate: { en: "Possible duplicate: overlaps your listing {id}. Review before publishing.", am: "ምናልባት ድግግሞሽ ነው፦ ከዝርዝር {id} ጋር ይደራረባል። ከማተምዎ በፊት ይመርምሩ።", orm: "Irra deddeebii ta'uu mala: tarree {id} kee waliin walitti dhiyaata. Maxxansuu dura ilaali.", som: "Waxaa laga yaabaa inuu nuqul yahay: wuxuu la mid yahay liiskaaga {id}. Hubi ka hor daabacaadda." },
  generatedTitles: { en: "Generated titles", am: "የተፈጠሩ ርዕሶች", orm: "Mata-dureewwan uumaman", som: "Cinwaannada la sameeyay" },
  confirmPublish: { en: "Confirm & publish", am: "አረጋግጥ እና አትም", orm: "Mirkaneessi fi maxxansi", som: "Xaqiiji oo daabac" },
  discard: { en: "Discard", am: "ተወው", orm: "Gati", som: "Tuur" },
  published: { en: "Published. Version v{version}. Price check: {verdict}", am: "ታትሟል። ስሪት v{version}። የዋጋ ምርመራ: {verdict}", orm: "Maxxanfameera. Fooyya'iinsa v{version}. Mirkaneessa gatii: {verdict}", som: "Waa la daabacay. Nooca v{version}. Hubinta qiimaha: {verdict}" },
  confirmFailed: { en: "Confirmation failed: {error}", am: "ማረጋገጥ አልተሳካም: {error}", orm: "Mirkaneessuun hin milkoofne: {error}", som: "Xaqiijintu way fashilantay: {error}" },
  priceCheckAfterPublish: { en: "Price check after publishing", am: "ከማተም በኋላ የዋጋ ምርመራ", orm: "Maxxansuu booda mirkaneessa gatii", som: "Hubinta qiimaha daabacaadda ka dib" },
  verdict_unknown: { en: "Unknown", am: "ያልታወቀ", orm: "Hin beekamne", som: "Lama yaqaan" },
  verdict_in_range: { en: "In market range", am: "በገበያ ክልል ውስጥ", orm: "Daangaa gabaa keessa", som: "Gudaha xadka suuqa" },
  verdict_in_dictionary_range: { en: "In typical range", am: "በተለመደው ክልል ውስጥ", orm: "Daangaa baramaa keessa", som: "Gudaha xadka caadiga ah" },
  verdict_above_market: { en: "Above market", am: "ከገበያ ዋጋ በላይ", orm: "Gatii gabaa ol", som: "Ka sarreeya suuqa" },
  verdict_below_market: { en: "Below market", am: "ከገበያ ዋጋ በታች", orm: "Gatii gabaa gadi", som: "Ka hooseeya suuqa" },
  verdict_above_range: { en: "Above typical range", am: "ከተለመደው ክልል በላይ", orm: "Daangaa baramaa ol", som: "Ka sarreeya xadka caadiga ah" },
  verdict_below_range: { en: "Below typical range", am: "ከተለመደው ክልል በታች", orm: "Daangaa baramaa gadi", som: "Ka hooseeya xadka caadiga ah" },
  marketMedian: { en: "Market median: {amount}", am: "የገበያ መካከለኛ ዋጋ: {amount}", orm: "Gatii giddugaleessaa gabaa: {amount}", som: "Qiimaha dhexe ee suuqa: {amount}" },
  priceTrend: { en: "Trend: {trend}", am: "አዝማሚያ: {trend}", orm: "Jijjiirama: {trend}", som: "Isbeddel: {trend}" },
  discardRange: { en: "Typical range: {low}–{high}", am: "የተለመደ ክልል: {low}–{high}", orm: "Daangaa baramaa: {low}–{high}", som: "Xadka caadiga ah: {low}–{high}" },
  products: { en: "Products", am: "ምርቶች", orm: "Oomishaalee", som: "Badeecadaha" },
  tabActive: { en: "Active", am: "ንቁ", orm: "Hojii irra", som: "Firfircoon" },
  tabDraft: { en: "Drafts — need your confirmation", am: "ረቂቆች — ማረጋገጫዎን ይፈልጋሉ", orm: "Yaada — mirkaneessa kee barbaadu", som: "Qoraallo — waxay sugayaan xaqiijintaada" },
  tabPaused: { en: "Paused", am: "ታግዷል", orm: "Dhaabbate", som: "Hakaday" },
  tabExpired: { en: "Expired", am: "ጊዜው ያለፈ", orm: "Yeroon darbe", som: "Dhacay" },
  noListings: { en: "No listings in this status", am: "በዚህ ሁኔታ ዝርዝሮች የሉም", orm: "Haala kanaan tarreen hin jiru", som: "Ma jiraan liisas xaaladdan ku jira" },
  stockSoldTotal: { en: "Stock (sold / total)", am: "ክምችት (የተሸጠ / ጠቅላላ)", orm: "Kuusaa (gurgurame / waliigala)", som: "Kayd (la iibiyay / wadar)" },
  stockNumbers: { en: "{sold} sold / {total} · {remaining} remaining", am: "{sold} ተሽጧል / {total} · {remaining} ቀርቷል", orm: "{sold} gurgurame / {total} · {remaining} hafe", som: "{sold} la iibiyay / {total} · {remaining} haray" },
  version: { en: "Version", am: "ስሪት", orm: "Fooyya'iinsa", som: "Nooc" },
  status: { en: "Status", am: "ሁኔታ", orm: "Haala", som: "Xaalad" },
  actions: { en: "Actions", am: "ተግባሮች", orm: "Gochoota", som: "Falalka" },
  soldLeft: { en: "{sold} sold · {remaining} left", am: "{sold} ተሽጧል · {remaining} ቀርቷል", orm: "{sold} gurgurame · {remaining} hafe", som: "{sold} la iibiyay · {remaining} ayaa haray" },
  editPriceStock: { en: "Edit price / stock", am: "ዋጋ / ክምችት አስተካክል", orm: "Gatii / kuusaa gulaali", som: "Wax ka beddel qiimaha / kaydka" },
  totalStock: { en: "Total stock", am: "ጠቅላላ ክምችት", orm: "Kuusaa waliigalaa", som: "Wadarta kaydka" },
  save: { en: "Save", am: "አስቀምጥ", orm: "Olkaa'i", som: "Kaydi" },
  cancel: { en: "Cancel", am: "ሰርዝ", orm: "Dhiisi", som: "Jooji" },
  updatedVersion: { en: "{action} · version v{version}", am: "{action} · ስሪት v{version}", orm: "{action} · fooyya'iinsa v{version}", som: "{action} · nooca v{version}" },
  priceStockUpdated: { en: "Price and stock updated", am: "ዋጋ እና ክምችት ተዘምነዋል", orm: "Gatiin fi kuusaan haaromaniiru", som: "Qiimaha iyo kaydka waa la cusboonaysiiyay" },
  priceUpdated: { en: "Price updated", am: "ዋጋ ተዘምኗል", orm: "Gatiin haaromfameera", som: "Qiimaha waa la cusboonaysiiyay" },
  stockUpdated: { en: "Stock updated", am: "ክምችት ተዘምኗል", orm: "Kuusaan haaromfameera", som: "Kaydka waa la cusboonaysiiyay" },
  pause: { en: "Pause", am: "አቁም", orm: "Dhaabi", som: "Jooji" },
  resume: { en: "Resume", am: "ቀጥል", orm: "Itti fufi", som: "Dib u bilow" },
  pausedSuccess: { en: "Paused", am: "ታግዷል", orm: "Dhaabbateera", som: "Waa la hakiyay" },
  resumedSuccess: { en: "Resumed", am: "ቀጥሏል", orm: "Itti fufeera", som: "Waa dib loo bilaabay" },
  bestBefore: { en: "Best-before", am: "ከዚህ ቀን በፊት ይጠቀሙ", orm: "Guyyaa itti fayyadama dhumaa", som: "Taariikhda ugu dambaysa" },
  saveDate: { en: "Save date", am: "ቀኑን አስቀምጥ", orm: "Guyyaa olkaa'i", som: "Kaydi taariikhda" },
  saving: { en: "Saving…", am: "በማስቀመጥ ላይ…", orm: "Olkaa'aa jira…", som: "Waa la kaydinayaa…" },
  bestBeforeSaved: { en: "Best-before date saved · version v{version}", am: "የመጨረሻ ቀን ተቀምጧል · ስሪት v{version}", orm: "Guyyaan itti fayyadama dhumaa olkaa'ameera · fooyya'iinsa v{version}", som: "Taariikhda ugu dambaysa waa la kaydiyay · nooca v{version}" },
  saveBestBeforeFailed: { en: "Could not save best-before date: {error}", am: "የመጨረሻ ቀን ማስቀመጥ አልተቻለም: {error}", orm: "Guyyaa itti fayyadama dhumaa olkaa'uun hin danda'amne: {error}", som: "Lama kaydin taariikhda ugu dambaysa: {error}" },

  incomingOrders: { en: "Incoming orders", am: "የገቢ ትዕዛዞች", orm: "Ajajoota dhufan", som: "Dalabyada soo socda" },
  all: { en: "All", am: "ሁሉም", orm: "Hunda", som: "Dhammaan" },
  reserved: { en: "Reserved", am: "ተይዟል", orm: "Qabameera", som: "La hayo" },
  awaitingPickup: { en: "Awaiting pickup", am: "ለመውሰድ ይጠብቃል", orm: "Fuudhaa eegaa jira", som: "Sugaya in la qaado" },
  paid: { en: "Paid", am: "ተከፍሏል", orm: "Kaffalameera", som: "La bixiyay" },
  dispatched: { en: "Dispatched", am: "ተልኳል", orm: "Ergameera", som: "La diray" },
  delivered: { en: "Delivered", am: "ደርሷል", orm: "Gaheera", som: "La gaarsiiyay" },
  rated: { en: "Rated", am: "ደረጃ ተሰጥቶታል", orm: "Sadarkaa kennameera", som: "La qiimeeyay" },
  cancelled: { en: "Cancelled", am: "ተሰርዟል", orm: "Haqameera", som: "La joojiyay" },
  refunded: { en: "Refunded", am: "ተመላሽ ተደርጓል", orm: "Maallaqni deebi'eera", som: "Lacagtii waa la celiyay" },
  noOrdersHere: { en: "No orders here", am: "እዚህ ትዕዛዞች የሉም", orm: "Asitti ajajni hin jiru", som: "Dalabyo halkan ma yaallaan" },
  order: { en: "Order", am: "ትዕዛዝ", orm: "Ajaja", som: "Dalab" },
  buyer: { en: "Buyer", am: "ገዢ", orm: "Bitaa", som: "Iibsade" },
  method: { en: "Method", am: "ዘዴ", orm: "Mala", som: "Hab" },
  receipt: { en: "Receipt", am: "ደረሰኝ", orm: "Ragaan", som: "Rasiid" },
  methodCash: { en: "Cash", am: "ጥሬ ገንዘብ", orm: "Maallaqa", som: "Lacag caddaan ah" },
  methodTelebirr: { en: "Telebirr", am: "ቴሌብር", orm: "Telebirr", som: "Telebirr" },
  methodChapa: { en: "Chapa", am: "ቻፓ", orm: "Chapa", som: "Chapa" },
  reject: { en: "Reject", am: "አትቀበል", orm: "Didi", som: "Diid" },
  confirmCash: { en: "Cash confirmed", am: "ጥሬ ገንዘብ ተረጋግጧል", orm: "Maallaqni mirkanaa'eera", som: "Lacagta caddaanka ah waa la xaqiijiyay" },
  dispute: { en: "Dispute", am: "ክርክር", orm: "Waldhabdee", som: "Muran" },
  disputeOpen: { en: "Dispute open", am: "ክርክሩ ክፍት ነው", orm: "Waldhabdeen banadha", som: "Muranku wuu furan yahay" },
  disputeStateOpen: { en: "Open", am: "ክፍት", orm: "Banaa", som: "Furan" },
  disputeResolved: { en: "Resolved", am: "ተፈትቷል", orm: "Furameera", som: "La xalliyay" },
  disputeClosed: { en: "Closed", am: "ተዘግቷል", orm: "Cufameera", som: "La xiray" },
  disputeDismissed: { en: "Dismissed", am: "ውድቅ ተደርጓል", orm: "Didee", som: "La diiday" },
  disputeRefunded: { en: "Refunded", am: "ተመላሽ ተደርጓል", orm: "Maallaqni deebi'eera", som: "Lacagtii waa la celiyay" },
  disputeStatus: { en: "Dispute: {status}", am: "ክርክር: {status}", orm: "Waldhabdee: {status}", som: "Muran: {status}" },
  orderId: { en: "Order #{id}", am: "ትዕዛዝ #{id}", orm: "Ajaja #{id}", som: "Dalab #{id}" },
  orderDetails: { en: "Order details", am: "የትዕዛዝ ዝርዝሮች", orm: "Bal'ina ajajaa", som: "Faahfaahinta dalabka" },
  unitPriceLabel: { en: "Unit price", am: "የአንድ ዋጋ", orm: "Gatii tokkoo", som: "Qiimaha halkii xabbo" },
  total: { en: "Total", am: "ጠቅላላ", orm: "Waliigala", som: "Wadar" },
  paymentMethod: { en: "Payment method", am: "የክፍያ ዘዴ", orm: "Mala kaffaltii", som: "Habka lacag-bixinta" },
  created: { en: "Created", am: "የተፈጠረበት", orm: "Kan uumame", som: "La sameeyay" },
  receiptSerial: { en: "Receipt serial", am: "የደረሰኝ ቁጥር", orm: "Lakkoofsa ragaa", som: "Lambarka rasiidka" },
  noReceipt: { en: "No receipt has been issued for this order yet.", am: "ለዚህ ትዕዛዝ እስካሁን ደረሰኝ አልተሰጠም።", orm: "Ajaja kanaaf ragaan ammaaf hin kennamne.", som: "Dalabkan weli rasiid looma soo saarin." },
  openDisputeTitle: { en: "Open a dispute", am: "ክርክር ክፈት", orm: "Waldhabdee bani", som: "Fur muran" },
  reason: { en: "Reason", am: "ምክንያት", orm: "Sababa", som: "Sabab" },
  submitDispute: { en: "Submit dispute", am: "ክርክሩን አስገባ", orm: "Waldhabdee galchi", som: "Gudbi muranka" },
  submitting: { en: "Submitting…", am: "በማስገባት ላይ…", orm: "Galchaa jira…", som: "Waa la gudbinayaa…" },
  closeOrderDetails: { en: "Close order details", am: "የትዕዛዝ ዝርዝሮችን ዝጋ", orm: "Bal'ina ajajaa cufi", som: "Xir faahfaahinta dalabka" },
  rejectConfirm: { en: "Reject order {id}? Its stock reservation will be released.", am: "ትዕዛዝ {id} ይከልከሉ? የተያዘው ክምችት ይለቀቃል።", orm: "Ajaja {id} diddaa? Kuusaan qabame ni gadhiifama.", som: "Ma diidaysaa dalabka {id}? Kaydkii loo hayay waa la sii deynayaa." },
  orderRejected: { en: "Order rejected; reserved stock released.", am: "ትዕዛዙ ተከልክሏል፤ የተያዘው ክምችት ተለቋል።", orm: "Ajajni didameera; kuusaan qabame gadhiifameera.", som: "Dalabka waa la diiday; kaydkii loo hayay waa la sii daayay." },
  rejectFailed: { en: "Could not reject order: {error}", am: "ትዕዛዙን መከልከል አልተቻለም: {error}", orm: "Ajaja diduun hin danda'amne: {error}", som: "Lama diidi karin dalabka: {error}" },
  cashReceiptIssued: { en: "Cash confirmed. Receipt {serial} issued.", am: "ጥሬ ገንዘብ ተረጋግጧል። ደረሰኝ {serial} ተሰጥቷል።", orm: "Maallaqni mirkanaa'eera. Ragaan {serial} kennameera.", som: "Lacagta caddaanka ah waa la xaqiijiyay. Rasiidka {serial} waa la bixiyay." },
  cashConfirmFailed: { en: "Could not confirm cash: {error}", am: "ጥሬ ገንዘብን ማረጋገጥ አልተቻለም: {error}", orm: "Maallaqa mirkaneessuun hin danda'amne: {error}", som: "Lama xaqiijin karin lacagta caddaanka ah: {error}" },
  disputeOpened: { en: "Dispute opened for order {id}.", am: "ለትዕዛዝ {id} ክርክር ተከፍቷል።", orm: "Ajaja {id} irratti waldhabdeen banameera.", som: "Muranka dalabka {id} waa la furay." },

  salesRows30: { en: "Sales rows (30 days)", am: "የሽያጭ መዝገቦች (30 ቀናት)", orm: "Tarree gurgurtaa (guyyaa 30)", som: "Diiwaanka iibka (30 maalmood)" },
  totalSales30: { en: "Total sales (30 days)", am: "ጠቅላላ ሽያጭ (30 ቀናት)", orm: "Gurgurtaa waliigalaa (guyyaa 30)", som: "Wadarta iibka (30 maalmood)" },
  salesRows: { en: "Sales rows", am: "የሽያጭ መዝገቦች", orm: "Tarree gurgurtaa", som: "Diiwaanka iibka" },
  exportCsv: { en: "Export CSV", am: "CSV አውርድ", orm: "CSV buusi", som: "Soo dejiso CSV" },
  preparingCsv: { en: "Preparing CSV…", am: "CSV በማዘጋጀት ላይ…", orm: "CSV qopheessaa jira…", som: "CSV ayaa la diyaarinayaa…" },
  csvExportFailed: { en: "CSV export failed: {error}", am: "CSV ማውረድ አልተሳካም: {error}", orm: "CSV buusuun hin milkoofne: {error}", som: "Soo dejinta CSV way fashilantay: {error}" },
  date: { en: "Date", am: "ቀን", orm: "Guyyaa", som: "Taariikh" },
  unitPriceColumn: { en: "Unit price", am: "የአንድ ዋጋ", orm: "Gatii tokkoo", som: "Qiimaha halkii xabbo" },
  noSales30: { en: "No sales in the last 30 days", am: "ባለፉት 30 ቀናት ሽያጭ የለም", orm: "Guyyaa 30 darban keessatti gurgurtaan hin jiru", som: "30kii maalmood ee u dambeeyay wax iib ah ma jirin" },

  myStore: { en: "My store", am: "መደብርዬ", orm: "Dukkaana koo", som: "Dukaankayga" },
  storeName: { en: "Store name", am: "የመደብር ስም", orm: "Maqaa dukkaanaa", som: "Magaca dukaanka" },
  ownerName: { en: "Owner name", am: "የባለቤት ስም", orm: "Maqaa abbaa", som: "Magaca milkiilaha" },
  preferredLanguage: { en: "Preferred language", am: "የሚመርጡት ቋንቋ", orm: "Afaan filatamaa", som: "Luqadda la doorbiday" },
  selectMarket: { en: "Select a market", am: "ገበያ ይምረጡ", orm: "Gabaa filadhu", som: "Dooro suuq" },
  profileSaved: { en: "Profile saved.", am: "መገለጫው ተቀምጧል።", orm: "Fuulli odeeffannoo olkaa'ameera.", som: "Xogta waa la kaydiyay." },
  saveProfile: { en: "Save profile", am: "መገለጫ አስቀምጥ", orm: "Odeeffannoo olkaa'i", som: "Kaydi xogta" },
  profileRefreshFailed: { en: "Profile saved, but seller details could not be refreshed: {error}", am: "መገለጫው ተቀምጧል፣ ግን የሻጭ ዝርዝሮችን ማደስ አልተቻለም: {error}", orm: "Fuulli olkaa'ameera, garuu odeeffannoon gurguraa haaromfamuu hin dandeenye: {error}", som: "Xogta waa la kaydiyay, balse faahfaahinta iibiyaha lama cusboonaysiin: {error}" },
  trustBreakdown: { en: "Trust score", am: "የመተማመኛ ውጤት", orm: "Qabxii amanamummaa", som: "Dhibcaha kalsoonida" },
  reviewsRatings: { en: "Reviews and ratings", am: "ግምገማዎች እና ደረጃዎች", orm: "Yaada fi sadarkaa", som: "Faallooyin iyo qiimayn" },
  completedTrades: { en: "Completed trades", am: "የተጠናቀቁ ግብይቶች", orm: "Gurgurtaa xumurame", som: "Ganacsiyo dhammaystiran" },
  sellerVerification: { en: "Seller verification", am: "የሻጭ ማረጋገጫ", orm: "Mirkaneessa gurguraa", som: "Xaqiijinta iibiyaha" },
  disputeFree: { en: "Dispute-free record", am: "ከክርክር ነጻ መዝገብ", orm: "Galmee waldhabdee hin qabne", som: "Diiwaan muran-la'aan ah" },
  upToPoints: { en: "Up to {count} points", am: "እስከ {count} ነጥብ", orm: "Hanga qabxii {count}", som: "Ilaa {count} dhibcood" },
  earnBadgesProfile: { en: "Earn badges through verified details, positive reviews, and successful trades.", am: "በተረጋገጠ መረጃ፣ በጥሩ ግምገማዎች እና በተሳካ ግብይት ባጆችን ያግኙ።", orm: "Odeeffannoo mirkanaa'aa, yaada gaarii fi gurgurtaa milkaa'een mallattoo argadhu.", som: "Calaamado ku hel xog la xaqiijiyay, faallooyin wanaagsan iyo ganacsi guulaystay." },
  trustRaises: { en: "More positive reviews and completed trades, operator verification, and resolving disputes help build trust.", am: "ተጨማሪ ጥሩ ግምገማዎች፣ የተጠናቀቁ ግብይቶች፣ የኦፕሬተር ማረጋገጫ እና ክርክሮችን መፍታት መተማመንን ያጠናክራሉ።", orm: "Yaada gaarii dabalataa, gurgurtaa xumurame, mirkaneessa hojii gaggeessaa fi waldhabdee furuun amanamummaa ijaaru.", som: "Faallooyin wanaagsan, ganacsi la dhammeeyay, xaqiijinta maamulka iyo xalinta murannadu waxay dhisaan kalsoonida." },
  plan: { en: "Seller plan", am: "የሻጭ እቅድ", orm: "Karoora gurguraa", som: "Qorshaha iibiyaha" },
  freePlan: { en: "Free plan", am: "ነጻ እቅድ", orm: "Karoora bilisaa", som: "Qorshe bilaash ah" },
  boostPlan: { en: "Boost plan", am: "Boost እቅድ", orm: "Karoora Boost", som: "Qorshaha Boost" },
  freePlanDescription: { en: "Your store is on the free plan.", am: "መደብርዎ በነጻ እቅድ ላይ ነው።", orm: "Dukkaanni kee karoora bilisaa irra jira.", som: "Dukaankaagu wuxuu ku jiraa qorshaha bilaashka ah." },
  boostPlanDescription: { en: "Your store currently has boosted visibility.", am: "መደብርዎ አሁን የተጨመረ ታይነት አለው።", orm: "Dukkaanni kee amma mul'ata dabalataa qaba.", som: "Dukaankaagu hadda wuxuu leeyahay muuqaal la kordhiyay." },
  contactUpgrade: { en: "To change plans, contact the operator. Plan billing and checkout are not available here.", am: "እቅድ ለመቀየር ኦፕሬተሩን ያነጋግሩ። ክፍያ እና ግዢ እዚህ አይገኙም።", orm: "Karoora jijjiiruuf hojii gaggeessaa qunnami. Kaffaltii fi bittaa karooraa asitti hin jiru.", som: "Si aad qorshaha u beddesho la xiriir maamulka. Bixinta qorshaha halkan lagama heli karo." },

  errorNetwork: { en: "Network connection failed. Check your connection and try again.", am: "የኔትወርክ ግንኙነት አልተሳካም። ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።", orm: "Walqunnamtiin interneetii hin milkoofne. Walqunnamtii kee ilaaliitii irra deebi'i.", som: "Xiriirka internetku wuu fashilmay. Hubi xiriirkaaga oo mar kale isku day." },
  errorRequest: { en: "Request failed. Please try again.", am: "ጥያቄው አልተሳካም። እንደገና ይሞክሩ።", orm: "Gaaffiin hin milkoofne. Maaloo irra deebi'i.", som: "Codsigu wuu fashilmay. Fadlan mar kale isku day." },
  errorLogin: { en: "Phone number or password is incorrect.", am: "ስልክ ቁጥሩ ወይም የይለፍ ቃሉ ትክክል አይደለም።", orm: "Lakkoofsi bilbilaa ykn jechi icciitii sirrii miti.", som: "Telefoonka ama furaha sirta ahi waa khaldan yahay." },
  errorRole: { en: "Seller access is required.", am: "የሻጭ ፈቃድ ያስፈልጋል።", orm: "Hayyamni gurguraa barbaachisa.", som: "Waxaa loo baahan yahay oggolaanshaha iibiyaha." },
  errorSuspended: { en: "This seller account is suspended. Contact the operator.", am: "ይህ የሻጭ መለያ ታግዷል። ኦፕሬተሩን ያነጋግሩ።", orm: "Herregni gurguraa kun dhaabbateera. Hojii gaggeessaa qunnami.", som: "Akoonka iibiyahan waa la hakiyay. La xiriir maamulka." },
  errorExtract: { en: "Could not read that listing. Try: mango 20 kg Ashewa 65 birr", am: "ዝርዝሩን ማወቅ አልተቻለም። ይህን ይሞክሩ: mango 20 kg Ashewa 65 birr", orm: "Tarree sana baasuun hin danda'amne. Kana yaali: mango 20 kg Ashewa 65 birr", som: "Liiska lama fahmin. Isku day: mango 20 kg Ashewa 65 birr" },
  errorUnknownProduct: { en: "Unknown product: {product}", am: "ያልታወቀ ምርት: {product}", orm: "Oomisha hin beekamne: {product}", som: "Badeecad aan la aqoon: {product}" },
  errorListingNotFound: { en: "Listing not found.", am: "ዝርዝሩ አልተገኘም።", orm: "Tarreen hin argamne.", som: "Liiska lama helin." },
  errorOrderNotFound: { en: "Order not found.", am: "ትዕዛዙ አልተገኘም።", orm: "Ajajni hin argamne.", som: "Dalabka lama helin." },
  errorTooShort: { en: "Please enter at least 3 characters.", am: "እባክዎ ቢያንስ 3 ቁምፊዎችን ያስገቡ።", orm: "Maaloo yoo xiqqaate qubee 3 galchi.", som: "Fadlan geli ugu yaraan 3 xaraf." },
  errorOrderStatus: { en: "This order cannot be changed in its current status.", am: "ይህ ትዕዛዝ አሁን ባለበት ሁኔታ ሊቀየር አይችልም።", orm: "Ajajni kun haala amma jiru keessatti jijjiiramuu hin danda'u.", som: "Dalabkan laguma beddeli karo xaaladdiisa hadda." },
  errorPricePositive: { en: "Price must be greater than zero.", am: "ዋጋው ከዜሮ በላይ መሆን አለበት።", orm: "Gatiin zeeroo ol ta'uu qaba.", som: "Qiimuhu waa inuu ka weynaadaa eber." },
  errorNothingChanged: { en: "No changes to save.", am: "የሚቀመጥ ለውጥ የለም።", orm: "Jijjiiramni olkaa'amu hin jiru.", som: "Ma jiraan isbeddello la kaydinayo." },
  errorShortReason: { en: "Please provide a reason of at least 3 characters.", am: "እባክዎ ቢያንስ 3 ቁምፊ ያለው ምክንያት ያቅርቡ።", orm: "Maaloo sababa qubee 3 ykn isaa ol qabu kenni.", som: "Fadlan bixi sabab ka kooban ugu yaraan 3 xaraf." },
  errorNotYourOrder: { en: "You do not have access to this order.", am: "ይህን ትዕዛዝ የማየት ፈቃድ የለዎትም።", orm: "Ajaja kana ilaaluuf hayyama hin qabdu.", som: "Ma lihid oggolaansho aad ku aragto dalabkan." },
  errorNotYourListing: { en: "You do not have access to this listing.", am: "ይህን ዝርዝር የማስተካከል ፈቃድ የለዎትም።", orm: "Tarree kana gulaaluuf hayyama hin qabdu.", som: "Ma lihid oggolaansho aad ku beddesho liiskan." },
  errorSellerNotFound: { en: "Seller not found.", am: "ሻጩ አልተገኘም።", orm: "Gurguraan hin argamne.", som: "Iibiyaha lama helin." },
  errorNotCashOrder: { en: "This is not a cash order.", am: "ይህ የጥሬ ገንዘብ ትዕዛዝ አይደለም።", orm: "Ajajni kun ajaja maallaqaatiin miti.", som: "Dalabkani ma aha dalab lacag caddaan ah." },
  errorProductRequired: { en: "Select a product.", am: "ምርት ይምረጡ።", orm: "Oomisha filadhu.", som: "Dooro badeecad." },
  errorNameRequired: { en: "Enter a name with at least 2 characters.", am: "ቢያንስ 2 ቁምፊ ያለው ስም ያስገቡ።", orm: "Maqaa qubee 2 ykn isaa ol qabu galchi.", som: "Geli magac ka kooban ugu yaraan 2 xaraf." },
  errorPhoneRequired: { en: "Enter a valid phone number.", am: "ትክክለኛ ስልክ ቁጥር ያስገቡ።", orm: "Lakkoofsa bilbilaa sirrii galchi.", som: "Geli lambar telefoon oo sax ah." },
  errorPasswordShort: { en: "Password must be at least 6 characters.", am: "የይለፍ ቃሉ ቢያንስ 6 ቁምፊዎች ሊኖሩት ይገባል።", orm: "Jechi icciitii yoo xiqqaate qubee 6 qabaachuu qaba.", som: "Furaha sirta ahi waa inuu ka koobnaadaa ugu yaraan 6 xaraf." },
  errorQuantityFloor: { en: "Quantity cannot be less than the amount already sold ({count}).", am: "መጠኑ ከተሸጠው መጠን ({count}) በታች መሆን አይችልም።", orm: "Baay'inni gurgurame ({count}) gadi ta'uu hin danda'u.", som: "Tirada lagama dhigi karo wax ka yar inta la iibiyay ({count})." },
  errorExpiryDate: { en: "Enter a valid best-before date.", am: "ትክክለኛ የመጨረሻ ቀን ያስገቡ።", orm: "Guyyaa itti fayyadama dhumaa sirrii galchi.", som: "Geli taariikhda ugu dambaysa oo sax ah." },
  errorSessionExpired: { en: "Your session has expired. Please log in again.", am: "የመግቢያ ጊዜዎ አልቋል። እንደገና ይግቡ።", orm: "Yeroon seensaa kee xumurameera. Maaloo irra deebi'ii seeni.", som: "Kulankaagu wuu dhacay. Fadlan mar kale gal." },
};

const productNames = {
  mango: { en: "Mango", am: "ማንጎ", orm: "Mangoo", som: "Cambe" },
  banana: { en: "Banana", am: "ሙዝ", orm: "Muuzii", som: "Moos" },
  papaya: { en: "Papaya", am: "ፓፓያ", orm: "Paapaayaa", som: "Babaay" },
  tomato: { en: "Tomato", am: "ቲማቲም", orm: "Timaatimii", som: "Yaanyo" },
  onion: { en: "Onion", am: "ሽንኩርት", orm: "Qullubbii", som: "Basal" },
  potato: { en: "Potato", am: "ድንች", orm: "Dinichaa", som: "Baradho" },
  avocado: { en: "Avocado", am: "አቮካዶ", orm: "Avokaadoo", som: "Avokado" },
  coffee: { en: "Coffee", am: "ቡና", orm: "Buna", som: "Qaxwo" },
  teff: { en: "Teff", am: "ጤፍ", orm: "Xaafii", som: "Tef" },
  maize: { en: "Maize", am: "በቆሎ", orm: "Boqqolloo", som: "Galley" },
  wheat: { en: "Wheat", am: "ስንዴ", orm: "Qamadii", som: "Qamadi" },
  rice: { en: "Rice", am: "ሩዝ", orm: "Ruuzii", som: "Bariis" },
  lentils: { en: "Lentils", am: "ምስር", orm: "Misira", som: "Digir cas" },
  berbere: { en: "Berbere spice", am: "በርበሬ", orm: "Barbaree", som: "Basbaas berbere" },
  salt: { en: "Salt", am: "ጨው", orm: "Soogidda", som: "Cusbo" },
  cooking_oil: { en: "Cooking oil", am: "የምግብ ዘይት", orm: "Zayitii nyaataa", som: "Saliidda cuntada" },
  charcoal: { en: "Charcoal", am: "ከሰል", orm: "Cilee", som: "Dhuxul" },
  solar_lamp: { en: "Solar lamp", am: "የፀሐይ መብራት", orm: "Ifa aduu", som: "Laydhka qorraxda" },
  flashlight: { en: "Flashlight", am: "የእጅ ባትሪ", orm: "Ifa harkaa", som: "Toosh" },
  phone_charger: { en: "Phone charger", am: "የስልክ ቻርጀር", orm: "Chaarjii bilbilaa", som: "Dallacaha telefoonka" },
  radio: { en: "Radio", am: "ሬዲዮ", orm: "Raadiyoo", som: "Raadiyo" },
  clothes: { en: "Second-hand clothes", am: "ልብስ (ኩራቱ)", orm: "Uffata kuratuu", som: "Dhar gacan-labaad" },
};

const markets = {
  ashewa: { en: "Ashewa market", am: "አሸዋ ገበያ", orm: "Gabaa Ashewaa", som: "Suuqa Ashewa" },
  taiwan: { en: "Taiwan market", am: "ታይዋን ገበያ", orm: "Gabaa Taaywaan", som: "Suuqa Taiwan" },
  kefira: { en: "Kefira market", am: "ከፍራ ገበያ", orm: "Gabaa Kefiraa", som: "Suuqa Kefira" },
};

const badges = {
  verified: "badgeVerified",
  top_rated: "badgeTopRated",
  super_seller: "badgeSuperSeller",
  clean_record: "badgeCleanRecord",
  boosted: "badgeBoosted",
};
dict.badgeVerified = { en: "Verified vendor", am: "የተረጋገጠ ነጋዴ", orm: "Gurguraa mirkanaa'e", som: "Iibiye la xaqiijiyay" };
dict.badgeTopRated = { en: "Top rated", am: "ከፍተኛ ደረጃ", orm: "Sadarkaa olaanaa", som: "Qiimaynta ugu sarreysa" };
dict.badgeSuperSeller = { en: "Super seller", am: "ከፍተኛ ሻጭ", orm: "Gurguraa olaanaa", som: "Iibiye heer sare ah" };
dict.badgeCleanRecord = { en: "Clean record", am: "ንጹህ መዝገብ", orm: "Galmee qulqulluu", som: "Diiwaan nadiif ah" };
dict.badgeBoosted = { en: "Boosted", am: "የተጨመረ ታይነት", orm: "Mul'ata dabale", som: "Muuqaal la kordhiyay" };

const apiErrorKeys = new Map([
  ["network-failed", "errorNetwork"],
  ["request-failed", "errorRequest"],
  ["invalid phone or password", "errorLogin"],
  ["invalid or expired token", "errorSessionExpired"],
  ["seller role required", "errorRole"],
  ["could not extract a listing - try: mango 20 kg Ashewa 65 birr", "errorExtract"],
  ["listing not found", "errorListingNotFound"],
  ["order not found", "errorOrderNotFound"],
  ["seller not found", "errorSellerNotFound"],
  ["not your order", "errorNotYourOrder"],
  ["not your listing", "errorNotYourListing"],
  ["not a cash order", "errorNotCashOrder"],
  ["product required (name or code)", "errorProductRequired"],
  ["name is required", "errorNameRequired"],
  ["valid phone required", "errorPhoneRequired"],
  ["password must be at least 6 characters", "errorPasswordShort"],
  ["expiresat must be an iso date", "errorExpiryDate"],
  ["a short reason is required", "errorShortReason"],
  ["nothing to change", "errorNothingChanged"],
  ["price must be a positive number", "errorPricePositive"],
]);

function translate(lang, key, values = {}) {
  const template = dict[key]?.[lang];
  if (!template) return key;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
}

function initialLanguage() {
  try {
    const saved = localStorage.getItem(KEY);
    return LANGUAGE_CODES.includes(saved) ? saved : "en";
  } catch {
    return "en";
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(initialLanguage);
  useEffect(() => {
    try { localStorage.setItem(KEY, lang); } catch { /* private mode */ }
  }, [lang]);
  const value = useMemo(() => ({ lang, setLang, t: (key, values) => translate(lang, key, values) }), [lang]);
  return React.createElement(LanguageContext.Provider, { value }, children);
}

export function useLang() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLang must be used within LanguageProvider");
  return value;
}

export function translateProduct(code, lang) {
  return productNames[code]?.[lang] || productNames[code]?.en || code;
}

export function translateMarket(code, lang) {
  return markets[code]?.[lang] || markets[code]?.en || code || "-";
}

export function translateBadge(code, lang) {
  const key = badges[code];
  return key ? translate(lang, key) : code;
}

export function translateStatus(status, lang) {
  const key = {
    awaiting_pickup: "awaitingPickup",
    reserved: "reserved",
    paid: "paid",
    dispatched: "dispatched",
    delivered: "delivered",
    rated: "rated",
    cancelled: "cancelled",
    refunded: "refunded",
  }[status];
  return key ? translate(lang, key) : String(status || "").replace(/_/g, " ");
}

export function translateTrend(trend, lang) {
  const key = ({ up: "rising", rising: "rising", down: "falling", falling: "falling", flat: "flat" })[trend] || "unknown";
  return translate(lang, key);
}

export function translateMethod(method, lang) {
  const keys = { cash: "methodCash", telebirr_mock: "methodTelebirr", chapa_local: "methodChapa" };
  return keys[method] ? translate(lang, keys[method]) : method || "-";
}

export function translateVerdict(verdict, lang) {
  const key = "verdict_" + verdict;
  return dict[key] ? translate(lang, key) : translate(lang, "verdict_unknown");
}

export function translateError(message, lang) {
  const normalized = String(message || "").trim().toLowerCase();
  const exactKey = apiErrorKeys.get(normalized);
  if (exactKey) return translate(lang, exactKey);
  if (normalized.startsWith("unknown product:")) {
    return translate(lang, "errorUnknownProduct", { product: String(message).slice(String(message).indexOf(":") + 1).trim() });
  }
  if (normalized.startsWith("listing not found:")) return translate(lang, "errorListingNotFound");
  const soldQuantity = normalized.match(/^quantity must be >= already sold \((\d+)\)$/);
  if (soldQuantity) return translate(lang, "errorQuantityFloor", { count: soldQuantity[1] });
  if (normalized.includes("seller account is suspended") || normalized.includes("seller is suspended")) {
    return translate(lang, "errorSuspended");
  }
  if (normalized.includes("phone") && normalized.includes("required")) return translate(lang, "errorPhoneRequired");
  if (normalized.includes("order is not disputable") || normalized.includes("cannot be changed in its current status")) {
    return translate(lang, "errorOrderStatus");
  }
  return message || translate(lang, "errorRequest");
}
