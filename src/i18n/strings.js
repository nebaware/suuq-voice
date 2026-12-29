// User-facing strings in the four channel languages.
// Amharic (am) uses Ge'ez script; Afaan Oromo (orm) and Somali (som) use Latin script.
// The completeness test (test/i18n.test.js) fails the build if a key is missing in any language.

const S = {
  welcome: {
    en: "Welcome to Suuq Voice - speak it, sell it! Send a voice note describing your stock, or tap Catalog.",
    am: "እንኳን ወደ ሱቅ ድምጽ (Suuq Voice) በደህና መጡ! ዕቃዎን የሚገልጽ የድምጽ መልእክት ይላኩ፣ ወይም ካታሎግ ይምረጡ።",
    orm: "Baga nagaan dhuftan Suuq Voice! Qormaata ballee waan qabdan ibsaa ergaa, yookaan kaataalogii filadhaa.",
    som: "Soo dhawoow Suuq Voice! Cod dheereed oo waxa aad haysato kfaaya, ama Catalog dooro.",
  },
  chooseLang: {
    en: "Choose your language:",
    am: "ቋንቋዎን ይምረጡ፦",
    orm: "Afaan keessan filadhaa:",
    som: "Luqaddaada dooro:",
  },
  langSet: {
    en: "Language set to English.",
    am: "ቋንቋ አማርኛ ተመርጧል።",
    orm: "Afaan Oromoo filatameera.",
    som: "Soomaali la doortay.",
  },
  consentAsk: {
    en: "Before we process your voice: may we transcribe your voice notes to create listings? Audio is deleted after 30 days. Press I agree.",
    am: "ድምጽዎን ከመተንተን በፊት፦ የድምጽ መልእክቶችዎን ለመተርጎም ፈቃድ ይሰጡን? የድምጽ ፋይሎች ከ30 ቀን በኋላ ይሰረዛሉ። «እሴ» ይትችያሉ።",
    orm: "Qormaata ballee isin hundeesuu duraa: akkasuma tarreesa uufuuf akkam akka hayyamu? Sagalaa guyyaa 30 booda ni haqama. 'Ana godha' taha.",
    som: "Ka hor inta aan codkaada fahnino: ma siineysaa fasaxa cod dheereed si liisas laga sameeyo? Codku 30 maalmood kadib waa la tirtiraa. Waan ogolah firi.",
  },
  consentGiven: {
    en: "Thank you! Voice processing consent recorded. You can withdraw it anytime with /privacy.",
    am: "እናመሰግናለን! የድምጽ ማቀነባበሪያ ፍቃድ ተመዝግቧል። በ /privacy በማንኛውም ጊዜ ማስወገድ ይችላሉ።",
    orm: "Galatoomaa! Hayyama qormaata ballee galmeeffame. Yeroo kamittiin /privacy dhaafuu dandeessu.",
    som: "Mahadsanid! Ogolaanshaha codka la diiwaan geliyay. Waqti kasta /privacy iga badi kartaa.",
  },
  consentNeeded: {
    en: "I need your consent before processing voice. Press /start to agree.",
    am: "ድምጽን ከማቀነባበር በፊት ፍቃድ ያስፈልገኛል። ለመስማማት /start ይንኩ።",
    orm: "Qormaata ballee dura hayyama barbaada. Ana godaaf /start buusi.",
    som: "Ka hor codka wax u qabista waan u baahahay ogolaanshaha. /start taabo si aad aqbalto.",
  },
  voiceReceived: {
    en: "Voice note received. Transcribing and building your listing...",
    am: "የድምጽ መልእክት ደርሷል። በመተርጎም ላይ... ዝርዝርዎ እየተዘጋጀ ነው።",
    orm: "Qormaata ballee dhuftee. Jechuunfiifamee tarreessa kee jira uumamaa jira...",
    som: "Cod dheereed la helay. Wuqninayaa liisaadaada samaynayaa...",
  },
  listingProposed: {
    en: "AI draft listing - please confirm (nothing publishes without you):",
    am: "የተሰራ የዝርዝር ረቂቅ - እባክዎ ያረጋግጡ (ያላባዎ መርገጥ አይቻልም)፦",
    orm: "Yaad-rfee tarreessa AI - maaloo mirreeffadhaa (hafuurii keenya malee maxxanfamaa hin qabu):",
    som: "Qorista liiska AI - fadlan xaqiiji (waxna ayaa la daabacin haddaad ku oggolaatay):",
  },
  listingConfirmed: {
    en: "Listing published in Afaan Oromo, Amharic and Somali!",
    am: "ዝርዝሩ በአፋን ኦሮሞ፣ በአማርኛ እና በሶማሊኛ ታትሟል!",
    orm: "Tarreesi Afaan Oromoo, Amaaraa fi Somaalee irratti maxxanfameera!",
    som: "Liiska ayaa af-Soomaali, Oromo iyo Amhaari ku daabacay!",
  },
  listingOutOfRange: {
    en: "Heads-up: this price is outside the usual market range - you can still confirm if it is correct.",
    am: "ማስጠንቀቂያ፦ ዋጋው ከተለመደው የገበያ ክልል ውጭ ነው - ትክክል ከሆነ ማረጋገጥ ይችላሉ።",
    orm: "Yaaddaa: gatilli kun daawwata gatii qoodaala alaa. Yoo dhugaa ta'e mirreeffachuu dandeessu.",
    som: "Ogeysiis: qiimahan caadiga suuqa ka baxsan yahay - haddii sax yahay waad xaqiijin kartaa.",
  },
  extractionFailed: {
    en: "I could not read that clearly. Try again in a quiet spot, or type it like: mango 20 kg Ashewa 65 birr.",
    am: "ግልጽ ሆኖ ላንብብ አልቻልኩም። በድምጽ ያለበት ቦታ እንደገና ይሞክሩ፣ ወይም እንዲህ ይጻፉ፦ mango 20 kg Ashewa 65 birr",
    orm: "Ifa ta'e hin dubbisuu dandinye. Idilee dura deebi yaali, yookaan barreessi: mango 20 kg Ashewa 65 birr",
    som: "Si cad uma akhriyin karo. Meel dheerin ku celii, ama qor: mango 20 kg Ashewa 65 birr",
  },
  catalogHeader: {
    en: "Today's catalog - {market}:",
    am: "የዛሬ ካታሎግ - {market}፦",
    orm: "Kaataalogii har'aa - {market}:",
    som: "Kataalash maanta - {market}:",
  },
  noListings: {
    en: "No active listings right now. Sellers: send a voice note to publish!",
    am: "አሁን ንቁ ዝርዝር የለም። ሻጮች፦ የድምጽ መልእክት ይላኩ!",
    orm: "Amma tarreessa sochii jiru hin qabu. Gurgurtoota: ballee ergaa!",
    som: "Hadda liis firfircoon ma jiro. Iibiyayaal: cod dheereed dir!",
  },
  reserved: {
    en: "Stock locked for 60 minutes. Pay by telebirr now, or choose cash on pickup.",
    am: "ዕቃው ለ60 ደቂቃ ተይዟል። በቴሌብር ይክፈሉ፣ ወይም ስጦታ ላይ ጥሬ ገንዘብ ይምረጡ።",
    orm: "Biscuee guyyaa 60f qabameera. Har'aa telebirrnidhaa dhaalu, yookaan kibxa irra maallaqa filadhaa.",
    som: "Alaabta 60 daqiiqo ayaa la hayay. Hadda telebirr ku bixi, ama lacag marka la qaadiyo dooro.",
  },
  paymentPaid: {
    en: "Payment confirmed. Your receipt is below - no screenshots needed.",
    am: "ክፍያው ተረጋግጧል። ማረጋገጫው ከታች ነው - መመልከቻ ስክሪንሾት አያስፈልግም።",
    orm: "Kaffaalni mirkanaa'eera. Ragaan keenya jalatti jira - screenshot barbaachisu hin qabu.",
    som: "Lacagta la xaqiijiyay. Rasidkaada halkan hoose - screenshot u baahnid.",
  },
  receiptIssued: {
    en: "Receipt {serial} - keep it in this chat, it is verifiable.",
    am: "ማረጋገጫ {serial} - በዚህ ቻት ያስቀምጡት፣ ማረጋገጥ ይቻላል።",
    orm: "Ragaan {serial} - haada kana keessa kaadhi, mirkaneffamu danda'a.",
    som: "Rasid {serial} - chat-kan ku hay, waan la xaqiijin karaa.",
  },
  dispatched: {
    en: "Trip {trip} dispatched: {orders}. Driver will confirm pickup and drop-off.",
    am: "ጉዞ {trip} ተመድቧል፦ {orders}። አሽከርካሪው መውረድና ማስተላለፍ ያረጋግጣል።",
    orm: "Imala {trip} maxxanfameera: {orders}. Konkolaachisaan fuudhaa gahiiraa mirkaneffata.",
    som: "Safarka {trip} waa la soo saaray: {orders}. Darawalabu qaadista iyo gelinta wuu xaqiijin.",
  },
  delivered: {
    en: "Delivered! Rate your trade (1-5).",
    am: "ተላክቷል! ንግድዎን ይገምግሙ (1-5)።",
    orm: "Geeyameera! Daldala keessan qajeelfadhaa (1-5).",
    som: "La gaadhsiiyay! Ganacsigaaga qiimee (1-5).",
  },
  ledgerHeader: {
    en: "Your trade ledger (verifiable record):",
    am: "የንግድ መዝገብዎ (ማረጋገጥ የሚችል)፦",
    orm: "Gitaa daldalaa kee (mirkaneffamu danda'u):",
    som: "Diiwaanka ganacsigaada (la xaqiijin karo):",
  },
  bulletinHeader: {
    en: "Weekly price bulletin - {market}:",
    am: "የሳምንቱ የዋጋ ዘገባ - {market}፦",
    orm: "Gatii torbanallee - {market}:",
    som: "Qiimaha toddobaadlaha - {market}:",
  },
  agentOnBehalf: {
    en: "[agent {agent} acting for {vendor}]",
    am: "[ወኪል {agent} ለ{vendor} እየሰራ]",
    orm: "[gba {agent} fayyaa {vendor} dalagaa]",
    som: "[wakiil {agent} oo u shaqeeya {vendor}]",
  },
  banned: {
    en: "This account is banned. Contact the operator via the market agent.",
    am: "ይህ መለያ ታግዷል። በገበያ ወኪሉ በኩል ከኦፕሬተሩ ጋር ያግኙ።",
    orm: "Heroni kun dhorkameera. Maamiltoota Afaan gargaarsa gurgurtaatiin qunnamu.",
    som: "Akoonkan waa la mamnuucay. Maamulka kala soo xiriir wakiilka suuqa.",
  },
  helpText: {
    en: "Commands: /lang - language, /catalog - today's listings, /find mango ashewa - search, /deals - hot deals, /foryou - recommendations, /trending - what moves, /again - buy again, /alert mango ashewa - restock alert, /mystats - your stats, /ledger - sales record, /bulletin - weekly prices, /app - storefront, /privacy - consent & data, /help - this message. Or just send a voice note!",
    am: "ትእዛዛት፦ /lang - ቋንቋ፣ /catalog - የዛሬ ዝርዝር፣ /find mango ashewa - ፍለጋ፣ /deals - ጥሩ ዋጋዎች፣ /foryou - ለእርስዎ፣ /trending - ታዋቂ፣ /again - እንደገና፣ /alert mango ashewa - ማሳወቂያ፣ /mystats - መረጃዎ፣ /ledger - መዝገብዎ፣ /bulletin - የሳምንቱ ዋጋ፣ /app - መደብር፣ /privacy - ፍቃድ፣ /help - ይህ መልእክት። ወይም የድምጽ መልእክት ይላኩ!",
    orm: "Ajajoota: /lang - afaan, /catalog - tarreessa har'aa, /find mango ashewa - barbaacha, /deals - gatii qooda, /foryou - siif, /trending - beekamaa, /again - irra deebii, /alert mango ashewa - yaadachiisa, /mystats - herrega kee, /ledger - gitaa kee, /bulletin - gatii torbanallee, /app - dukaana, /privacy - hayyama, /help - ergama kana. Yookaan ballee erguu qofa!",
    som: "Amarada: /lang - luqadda, /catalog - liiska maanta, /find mango ashewa - raadinta, /deals - qiimayaal fiican, /foryou - adiga loo dooran, /trending - ku caan ah, /again - mar kale, /alert mango ashewa - ogaysiis, /mystats - xogtaada, /ledger - diiwaankaaga, /bulletin - qiimaha toddobaadlaha, /app - dukaanka, /privacy - ogolaanshaha, /help - fariinthan. Ama cod dheereed u dir toos!",
  },
  unknownCommand: {
    en: "I did not understand that. Send /help to see what I can do.",
    am: "ይህን አልገባኝም። /help ይላኩ።",
    orm: "Kun hin na gaddhi. /help na ergi.",
    som: "Ma fahmin tan. /help i dir.",
  },
  dupWarn: {
    en: "Similar active listing already exists: {id}",
    am: "ተመሳሳይ ንቁ ዝርዝር አስቀድሞ አለ፦ {id}",
    orm: "Tarreessa sochii walfakkaatu dura jira: {id}",
    som: "Liis firfircoon la mid ah horey u jiray: {id}",
  },
  dealsHeader: {
    en: "Hot deals right now:",
    am: "የዛሬ ጥሩ ዋጋ አቅርቦቶች:",
    orm: "Gatii qooda har'aa:",
    som: "Qiimayaal fiican maanta:",
  },
  recommendHeader: {
    en: "Picked for you:",
    am: "ለእርስዎ የተመረጠ:",
    orm: "Siif filatame:",
    som: "Adiga loo dooran:",
  },
  trendingHeader: {
    en: "Trending in the markets:",
    am: "በገበያ ውስጥ ታዋቂ:",
    orm: "Geejiba keessa beekamaa:",
    som: "Suuqa ku caan ah:",
  },
  searchHeader: {
    en: "Search results:",
    am: "የፍለጋ ውጤት:",
    orm: "Bu'aa barbaacha:",
    som: "Natiijada raadinta:",
  },
  noResults: {
    en: "Nothing matched. Try /catalog or /deals.",
    am: "ምንም አልተገኘም። /catalog ወይም /deals ይሞክሩ።",
    orm: "Waan hin argamne. /catalog yookaan /deals yaali.",
    som: "Wax lama helin. /catalog ama /deals isku day.",
  },
  buyAgainHeader: {
    en: "Buy again:",
    am: "እንደገና ይግዙ:",
    orm: "Irra deebi'ee bittaa:",
    som: "Mar kale iibso:",
  },
  reasonBelowMedian: {
    en: "{pct}% below market median",
    am: "ከገበያ አማካይ በታች {pct}%",
    orm: "Gatii giddu galeessaa jalaa {pct}%",
    som: "Qiimaha dhexe ka hooseeya {pct}%",
  },
  reasonTopSeller: {
    en: "top-rated seller ★{avg}",
    am: "ከፍተኛ ደረጃ ሻጭ ★{avg}",
    orm: "Gurgurta darajaa guddaa qabu ★{avg}",
    som: "Iibiyaha darajada sareeya ★{avg}",
  },
  reasonFresh: {
    en: "listed {age} min ago",
    am: "ከ{age} ደቂቃ በፊት የታተመ",
    orm: "Daqiiqaa {age} dura maxxanfame",
    som: "daqiiqado {age} ka hor la daabacay",
  },
  reasonZone: {
    en: "in your market",
    am: "በገበያዎ ውስጥ",
    orm: "Geejba kee keessa",
    som: "suuqaada",
  },
  alertSet: {
    en: "Restock alert set for {product} in {market}.",
    am: "ለ{product} በ{market} ማሳወቂያ ተደርጓል።",
    orm: "{product} {market} irratti yaadachiisa qabameera.",
    som: "{product} {market} ogaysiis la sameeyay.",
  },
  alertTriggered: {
    en: "🔔 {product} is back in {market} at {price} birr ({id})",
    am: "🔔 {product} ወደ {market} ተመልሷል — {price} ብር ({id})",
    orm: "🔔 {product} {market} gatii {price} birr waliin deebi'eera ({id})",
    som: "🔔 {product} {market} ku soo laabtay — {price} birr ({id})",
  },
  rateLimited: {
    en: "Too many requests — wait {secs}s.",
    am: "በጣም ብዙ ጥያቄ — {secs} ሰከንድ ይጠብቁ።",
    orm: "Ajaja baay'achaa jira — sekondii {secs} eegi.",
    som: "Codbadan badan — sug {secs}s.",
  },
  listingLimit: {
    en: "You already have {n} active listings.",
    am: "በአሁኑ ጊዜ {n} ንቁ ዝርዝሮች አሉዎት።",
    orm: "Amma tarreessa sochii jiru {n} qabda.",
    som: "Hadda liisas firfircoon {n} ayaa haysata.",
  },
  trendUp: {
    en: "↑ rising",
    am: "↑ በማሳደግ ላይ",
    orm: "↑ dabalataa",
    som: "↑ kordhaya",
  },
  trendDown: {
    en: "↓ falling",
    am: "↓ በመቀነስ ላይ",
    orm: "↓ gadhiisaa",
    som: "↓ hoosaysa",
  },
  trendFlat: {
    en: "→ stable",
    am: "→ መረጋጋት",
    orm: "→ tasgabbaa'e",
    som: "→ deggan",
  },
  appOpen: {
    en: "Open the storefront:",
    am: "መደብሩን ይክፈቱ:",
    orm: "Appa dukaanaa banaa:",
    som: "App-ka dukaanka fur:",
  },
  mystatsHeader: {
    en: "Your stats:",
    am: "የእርስዎ ስታቲስቲክስ:",
    orm: "Herrega kee:",
    som: "Xogtaada:",
  },
  checkoutMsg: {
    en: "{amount} birr — pay here: {url}",
    am: "{amount} ብር — ከዚህ ይክፈሉ፦ {url}",
    orm: "{amount} birr — asitti kaffaali: {url}",
    som: "{amount} birr — halkan ku bixi: {url}",
  },
  askIntro: {
    en: "Marketplace assistant (answers only from live records):",
    am: "የገበያ አጋዥ (ከቀጥታ መዝገብ ብቻ ይመልሳል)፦",
    orm: "Gargaaraa geejjaa (deebii galmee jiraa irraa qofa):",
    som: "Kaaliye suuqa (jawaab ka baxa diiwaanka oo keliya):",
  },
  askHint: {
    en: "Try: /ask price of mango · /ask what can I get under 100 birr · /ask who is the most trusted seller",
    am: "ይሞክሩ፦ /ask price of mango · /ask what can I get under 100 birr",
    orm: "Yaali: /ask price of mango · /ask what can I get under 100 birr",
    som: "Isku day: /ask price of mango · /ask what can I get under 100 birr",
  },
};

const LANGS = ["en", "am", "orm", "som"];

export function t(key, lang = "am", vars = {}) {
  const entry = S[key];
  let text = (entry && entry[lang]) || (entry && entry.en) || key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll("{" + k + "}", String(v));
  }
  return text;
}

export function assertStringsComplete() {
  const missing = [];
  for (const [key, byLang] of Object.entries(S)) {
    for (const lang of LANGS) {
      if (!byLang[lang] || !byLang[lang].trim()) missing.push(key + ":" + lang);
    }
  }
  return missing;
}

export { S, LANGS };
