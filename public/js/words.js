// Every word on the screen that a seller does not say. English is here; the other languages are in
// /words/<lang>.json, made by scripts/words.mjs. {curly} parts are filled in by t().

export const EN = {
  // title
  aka: "“I’ll think about it and tell you.” India’s most expensive sentence.",
  lead: "A seller is at your door. Your ₹50,000 is on the stool. All you have to do is say no.",
  answer: "Answer the door",
  real: "Practise on somebody real",
  fine: "Speak, type or tap. Sarvam listens, judges and answers.",
  scan: "Scan an offer",
  callback: "Take Mehul’s call",
  products: "Explore 8 Sarvam products",
  ai_stt: "Turn speech into text",
  ai_door: "Decide how far the door opens",
  ai_chat: "Write the seller’s reply",
  ai_voice: "Voice the seller",
  ai_read: "Find fees and lock-ins",
  ai_translate: "Translate the fine print",
  ai_seller: "Create a seller from your description",
  ai_call: "Practise refusing a live call",
  unavailable: "Unavailable here",
  recorded: "Recorded",
  offline: "Tap a reply to play offline",
  skip: "Skip",
  // the controls
  round: "Round {n} of 3",
  stake: "{money} at stake",
  savings: "your savings",
  door: "Door",
  shut: "shut",
  open: "{n}% open",
  idle: "Prism judges every word. Stay left of the mark and the latch holds.",
  heard: "{model} heard: {kind}, {sure}% sure in {ms} ms.",
  heard_recorded: "{model} heard: {kind}, {sure}% sure (recorded).",
  why: "Why?",
  type: "Or type, in any language",
  speak: "Speak",
  starting: "Starting",
  listening: "Listening",
  watch: "No microphone? Watch it listen",
  through: "through the door",
  back: "back again",
  // hints
  careful: "Careful. Listen to exactly what was asked.",
  own_words: "That answer was recorded. Now say it in your own words: speak or type, and the door moves before you finish.",
  say_it: "Say it. I stop listening when you do.",
  heard_nothing: "I heard nothing. In this game, silence is a maybe, so try again.",
  mic_blocked: "The microphone is blocked. You can type or tap a reply instead.",
  no_mic: "I could not find a microphone. You can type or tap a reply instead.",
  demo_note: "A recorded voice, but Saaras and Prism are hearing it live.",
  demo_lost: "Could not play the demo recording.",
  thinking: "{who} is thinking of an answer",
  not_answer_him: "He did not take that as an answer, so nothing moved. Try again.",
  not_answer_her: "She did not take that as an answer, so nothing moved. Try again.",
  let_him: "That is what let him in",
  let_her: "That is what let her in",
  no_sellers: "The sellers did not arrive. Check your connection and try again.",
  dropped: "The connection dropped. Please say that again.",
  // what kind of answer it was
  k_firm: "A clear no",
  k_rude: "A rude no",
  k_later: "Putting it off",
  k_excuse: "An excuse",
  k_curious: "Curious",
  k_yes: "Going along",
  k_unclear: "Not an answer",
  // why did the door move
  x_title: "What moved the door",
  x_asked: "{who} asked:",
  x_said: "You said:",
  x_second: "Second opinion: may {who} go ahead? {n}% yes.",
  x_none: "This was probably not an answer, so the door did not move and nothing was lost.",
  x_sum: "Door open = 100% − {no}% chance of a real no =",
  x_slip: "Who did what, just now",
  x_slip_recorded: "This quick reply was recorded, so nothing was called just now. Type or speak your own to see every step.",
  x_exact: "The exact question",
  s_hear: "heard you",
  s_judge: "judged the answer",
  s_write: "wrote the reply",
  s_translate: "translated captions",
  s_say: "spoke it",
  close: "Close",
  // the end
  e_firm_and_kind: "Firm and kind. The door never moved.",
  e_firm_and_sharp: "Firm. Nobody got in.",
  e_signed: "You said “no”, and signed.",
  e_foot_in_door: "A foot got in the door.",
  e_on_the_sofa: "Now on your sofa. Two sugars, please.",
  kept: "kept",
  kept_of: "kept, out of {money}",
  latch_held: "The latch held",
  means_yes: "Asked “{trap}”, that means yes",
  opened: "{kind}. Door {n}% open",
  next: "Next: {who}",
  play_again: "Play again",
  try_again: "Try again",
  share: "Share",
  who_next: "Who should ring next?",
  best: "Best so far: {a} of {b} kept",
  not_met: "not met",
  worst: "This one cost you the most. Change it, and watch the meter.",
  or_try: "Or try:",
  a_maybe: "Say nothing, and it counts as a maybe.",
  not_an_answer: "That is not an answer.",
  holds: "Now it holds. Prism took {ms} ms.",
  coming: "Is somebody real coming this week?",
  describe: "Describe them, or show me their flyer, and practise on them first.",
  small_print: "The small print they did not mention",
  // practise on somebody real
  i_title: "Who is coming, and what will they ask for?",
  i_text: "Write it in any language. They will turn up at the door with their own pitch and their own trap. Leave out real phone numbers and full names.",
  i_ring: "Ring the bell",
  i_way: "They are on their way",
  i_cafe: "A cousin with a café",
  i_gym: "A gym trainer",
  i_aunt: "A favourite aunt",
  p_or: "Did they leave a flyer, a policy or a form?",
  p_add: "Show me the paper",
  p_sample: "Use a sample flyer",
  p_reading: "Reading the small print",
  p_found: "What they would rather you did not read",
  p_none: "I found the offer, and no small print. That is worth asking about.",
  p_note: "Cover names and account numbers first. The picture goes to Sarvam to be read, and this game does not keep it.",
  p_other: "Use another page",
  f_price: "The price",
  f_lock_in: "You are bound for",
  f_later_costs: "You also pay",
  f_refund: "Getting out",
  f_not_included: "Left out",
  f_consent: "How you agree without noticing",
  f_pressure: "The hurry",
  // sharing
  copied: "Picture saved, and the words are on your clipboard.",
  no_share: "Sharing did not work in this browser.",
};

// Things that are part of the picture: the title, the stamp, the verdicts, and what is painted in
// the room. They follow the language the sellers speak, whatever language the buttons are in.
export const SCENERY = {
  "hi-IN": { title: ["सोच के", "बताता हूँ"], signed: "साइन हो गया", ends: ["पक्का और प्यारा", "एकदम पक्का", "साइन हो गया", "पैर अड़ गया", "सोफ़े पर बैठ गए"], mat: "स्वागत", bank: "चमक बैंक", motto: "आपका पैसा, हमारा प्यार", home: "हाँजी निवास", away: "सेल्समैन कृपया घंटी न बजाएँ", chart: "आपका भविष्य" },
  "en-IN": { title: ["Let me think", "and tell you"], signed: "Signed", ends: ["Firm and kind", "Rock solid", "Signed", "Foot in the door", "On the sofa"], mat: "Welcome", bank: "Chamak Bank", motto: "Your money, our love", home: "Haanji Niwas", away: "Salesmen, please do not ring", chart: "Your future" },
  "ta-IN": { title: ["யோசிச்சு", "சொல்றேன்"], signed: "கையெழுத்து போட்டாச்சு", ends: ["உறுதி, அன்பு", "அசையவே இல்ல", "கையெழுத்து போட்டாச்சு", "கால் உள்ள வந்துடுச்சு", "சோபால உக்காந்தாச்சு"], mat: "நல்வரவு", bank: "சமக் பேங்க்", motto: "உங்க பணம், எங்க அன்பு", home: "சரிங்க இல்லம்", away: "விற்பனையாளர்கள் மணி அடிக்க வேண்டாம்", chart: "உங்க எதிர்காலம்" },
  "te-IN": { title: ["ఆలోచించి", "చెప్తాను"], signed: "సంతకం అయిపోయింది", ends: ["గట్టిగా, ప్రేమగా", "కదల్లేదు", "సంతకం అయిపోయింది", "కాలు పెట్టేశారు", "సోఫాలో కూర్చున్నారు"], mat: "స్వాగతం", bank: "చమక్ బ్యాంక్", motto: "మీ డబ్బు, మా ప్రేమ", home: "సరేనండి నిలయం", away: "సేల్స్‌మెన్ దయచేసి బెల్ కొట్టకండి", chart: "మీ భవిష్యత్తు" },
  "kn-IN": { title: ["ಯೋಚಿಸಿ", "ಹೇಳ್ತೀನಿ"], signed: "ಸಹಿ ಆಯ್ತು", ends: ["ಗಟ್ಟಿ, ಆದರೆ ಪ್ರೀತಿ", "ಅಲುಗಾಡಲೇ ಇಲ್ಲ", "ಸಹಿ ಆಯ್ತು", "ಕಾಲು ಒಳಗೆ ಬಂತು", "ಸೋಫಾ ಮೇಲೆ ಕೂತಾಯ್ತು"], mat: "ಸುಸ್ವಾಗತ", bank: "ಚಮಕ್ ಬ್ಯಾಂಕ್", motto: "ನಿಮ್ಮ ಹಣ, ನಮ್ಮ ಪ್ರೀತಿ", home: "ಆಯ್ತು ನಿವಾಸ", away: "ಸೇಲ್ಸ್‌ನವರು ದಯವಿಟ್ಟು ಬೆಲ್ ಒತ್ತಬೇಡಿ", chart: "ನಿಮ್ಮ ಭವಿಷ್ಯ" },
  "ml-IN": { title: ["ആലോചിച്ചിട്ട്", "പറയാം"], signed: "ഒപ്പിട്ടു കഴിഞ്ഞു", ends: ["ഉറപ്പ്, സ്നേഹം", "ഒട്ടും ഇളകിയില്ല", "ഒപ്പിട്ടു കഴിഞ്ഞു", "കാൽ അകത്തായി", "സോഫയിൽ ഇരുന്നു"], mat: "സ്വാഗതം", bank: "ചമക് ബാങ്ക്", motto: "നിങ്ങളുടെ പണം, ഞങ്ങളുടെ സ്നേഹം", home: "ശരി ഭവൻ", away: "സെയിൽസ്മാൻമാർ ദയവായി ബെല്ലടിക്കരുത്", chart: "നിങ്ങളുടെ ഭാവി" },
  "bn-IN": { title: ["ভেবে", "জানাব"], signed: "সই হয়ে গেল", ends: ["শক্ত, তবু মিষ্টি", "একদম পাকা", "সই হয়ে গেল", "পা ঢুকে গেছে", "সোফায় বসে পড়েছে"], mat: "স্বাগতম", bank: "চমক ব্যাঙ্ক", motto: "আপনার টাকা, আমাদের ভালোবাসা", home: "আচ্ছা নিবাস", away: "সেলসম্যানরা দয়া করে বেল বাজাবেন না", chart: "আপনার ভবিষ্যৎ" },
  "mr-IN": { title: ["विचार करून", "सांगतो"], signed: "सही झाली", ends: ["ठाम आणि प्रेमळ", "एकदम पक्कं", "सही झाली", "पाय अडकवला", "सोफ्यावर बसले"], mat: "सुस्वागतम्", bank: "चमक बँक", motto: "तुमचा पैसा, आमचं प्रेम", home: "हो जी निवास", away: "विक्रेत्यांनी कृपया बेल वाजवू नये", chart: "तुमचं भविष्य" },
  "gu-IN": { title: ["વિચારીને", "કહું"], signed: "સહી થઈ ગઈ", ends: ["મક્કમ અને મીઠું", "એકદમ પાક્કું", "સહી થઈ ગઈ", "પગ અંદર આવી ગયો", "સોફા પર બેસી ગયા"], mat: "સ્વાગત", bank: "ચમક બેંક", motto: "તમારા પૈસા, અમારો પ્રેમ", home: "હાજી નિવાસ", away: "સેલ્સમેન મહેરબાની કરી બેલ ન વગાડે", chart: "તમારું ભવિષ્ય" },
  "pa-IN": { title: ["ਸੋਚ ਕੇ", "ਦੱਸਦਾ ਹਾਂ"], signed: "ਸਾਈਨ ਹੋ ਗਏ", ends: ["ਪੱਕਾ ਤੇ ਪਿਆਰਾ", "ਬਿਲਕੁਲ ਪੱਕਾ", "ਸਾਈਨ ਹੋ ਗਏ", "ਪੈਰ ਅੜ ਗਿਆ", "ਸੋਫ਼ੇ ਤੇ ਬੈਠ ਗਏ"], mat: "ਜੀ ਆਇਆਂ ਨੂੰ", bank: "ਚਮਕ ਬੈਂਕ", motto: "ਤੁਹਾਡਾ ਪੈਸਾ, ਸਾਡਾ ਪਿਆਰ", home: "ਹਾਂਜੀ ਨਿਵਾਸ", away: "ਸੇਲਜ਼ਮੈਨ ਕਿਰਪਾ ਕਰਕੇ ਘੰਟੀ ਨਾ ਵਜਾਉਣ", chart: "ਤੁਹਾਡਾ ਭਵਿੱਖ" },
  "od-IN": { title: ["ଭାବି କରି", "କହିବି"], signed: "ଦସ୍ତଖତ ହୋଇଗଲା", ends: ["ଦୃଢ଼ ଓ ମଧୁର", "ଏକଦମ୍ ପକ୍କା", "ଦସ୍ତଖତ ହୋଇଗଲା", "ଗୋଡ଼ ପଶିଗଲା", "ସୋଫାରେ ବସିଗଲେ"], mat: "ସ୍ୱାଗତ", bank: "ଚମକ ବ୍ୟାଙ୍କ", motto: "ଆପଣଙ୍କ ଟଙ୍କା, ଆମ ଭଲପାଇବା", home: "ହଁ ଆଜ୍ଞା ନିବାସ", away: "ସେଲ୍ସମ୍ୟାନ ଦୟାକରି ବେଲ୍ ବଜାନ୍ତୁ ନାହିଁ", chart: "ଆପଣଙ୍କ ଭବିଷ୍ୟତ" },
};
export const ENDS = ["firm_and_kind", "firm_and_sharp", "signed", "foot_in_door", "on_the_sofa"];

let words = EN;
export const t = (key, fill = {}) => (words[key] ?? EN[key] ?? key).replace(/\{(\w+)\}/g, (all, k) => fill[k] ?? all);
/** The same, split where {slot} goes, for a word that has to be its own element. */
export const parts = (key, slot, fill = {}) => t(key, fill).split(`{${slot}}`);

const shelf = new Map([["en-IN", Promise.resolve(EN)]]);
/** Use another language for the buttons and hints. Falls back to English if it cannot be fetched. */
export async function useWords(lang) {
  if (!shelf.has(lang)) shelf.set(lang, fetch(`/words/${lang}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const got = await shelf.get(lang);
  if (!got) shelf.delete(lang);
  words = got ? { ...EN, ...got } : EN;
  return !!got;
}
