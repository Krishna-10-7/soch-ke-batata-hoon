// The people at your door. All invented: the bank, the club and the schemes do not exist.
// This is the Hindi script. The other languages are in scripts/lines/.

export const LANGS = {
  "hi-IN": { name: "Hindi", own: "हिन्दी", phrase: "सोच के बताता हूँ", script: /[\u0900-\u097F]/, voices: { mehul: "aditya_hi_sales", uncle: "ratan_hi_documentary", pinky: "simran_hi_sales", chacha: "ratan_hi_customer_expressive" } },
  "en-IN": { name: "English", own: "English", phrase: "Let me think and tell you", script: /[A-Za-z]/, voices: { mehul: "sunny_en_social", uncle: "girish_en_documentary", pinky: "simran_en_sales", chacha: "shubh_en_narration_gentle" } },
  "ta-IN": { name: "Tamil", own: "தமிழ்", phrase: "யோசிச்சு சொல்றேன்", script: /[\u0B80-\u0BFF]/, voices: { mehul: "aravind_ta_ads", uncle: "senthil_ta_documentary", pinky: "nila_ta_customer", chacha: "vijay_ta_narration" } },
  "te-IN": { name: "Telugu", own: "తెలుగు", phrase: "ఆలోచించి చెప్తాను", script: /[\u0C00-\u0C7F]/, voices: { mehul: "srinath_te_customer", uncle: "chiranjeevi_te_stories", pinky: "bindu_te_customer", chacha: "charan_te_companion" } },
  "kn-IN": { name: "Kannada", own: "ಕನ್ನಡ", phrase: "ಯೋಚಿಸಿ ಹೇಳ್ತೀನಿ", script: /[\u0C80-\u0CFF]/, voices: { mehul: "yashas_kn_sales", uncle: "prajwal_kn_narration", pinky: "spoorthi_kn_customer", chacha: "chetan_kn_conversation" } },
  "ml-IN": { name: "Malayalam", own: "മലയാളം", phrase: "ആലോചിച്ചിട്ട് പറയാം", script: /[\u0D00-\u0D7F]/, voices: { mehul: "sreejith_ml_customer", uncle: "midhun_ml_companion", pinky: "anagha_ml_companion", chacha: "midhun_ml_companion" } },
  "bn-IN": { name: "Bengali", own: "বাংলা", phrase: "ভেবে জানাবো", script: /[\u0980-\u09FF]/, voices: { mehul: "arnab_bn_conversation", uncle: "bimal_bn_suspense", pinky: "roopa_bn_conversational", chacha: "arnab_bn_conversation" } },
  "mr-IN": { name: "Marathi", own: "मराठी", phrase: "विचार करून सांगतो", script: /[\u0900-\u097F]/, voices: { mehul: "nilesh_mr_conversation", uncle: "mukul_mr_stories", pinky: "ishita_mr_conversational", chacha: "soham_mr_narration" } },
  "gu-IN": { name: "Gujarati", own: "ગુજરાતી", phrase: "વિચારીને કહું", script: /[\u0A80-\u0AFF]/, voices: { mehul: "bhavik_gu_conversation", uncle: "bhavik_gu_conversation", pinky: "pooja_gu_customer", chacha: "bhavik_gu_conversation" } },
  "pa-IN": { name: "Punjabi", own: "ਪੰਜਾਬੀ", phrase: "ਸੋਚ ਕੇ ਦੱਸਦਾ ਹਾਂ", script: /[\u0A00-\u0A7F]/, voices: { mehul: "jaspal_pa_banking", uncle: "anand_pa_conversation", pinky: "harpreet_pa_narration", chacha: "anand_pa_conversation" } },
  "od-IN": { name: "Odia", own: "ଓଡ଼ିଆ", phrase: "ଭାବି କହିବି", script: /[\u0B00-\u0B7F]/, voices: { mehul: "manas_or_customer", uncle: "prasanta_or_documentary", pinky: "ipsita_or_customer", chacha: "niranjan_or_companion" } },
};

const say = (text, en) => ({ text, en });
/** A quick reply: what you say, the words the seller grabs, and what he answers. */
const reply = (text, en, grab, back, backEn) => ({ text, en, back: { grab, text: back, en: backEn } });

export const SELLERS = [
  {
    id: "mehul",
    gender: "man",
    name: say("मेहुल", "Mehul"),
    role: "Relationship manager, Chamak Bank",
    wants: "your fixed deposit, for a plan that pays him a commission",
    persona:
      "Mehul, a young relationship manager from the invented Chamak Bank. Shiny tie, endless smile, says sir or ma'am twice a sentence. He is desperate to turn the customer's safe fixed deposit into an insurance plan before his monthly target closes.",
    voice: { pace: 1.08 },
    lines: {
      pitch: say("नमस्ते जी! चमक बैंक से मेहुल। आपकी एफ़डी बेचारी पड़े-पड़े सो रही है। एक प्लान है, पाँच साल में पैसा डबल! शुरू कर दें?", "Hello ji! Mehul from Chamak Bank. Your poor FD is just lying there asleep. I have a plan, money doubles in five years! Shall we start?"),
      why: say("पर क्यों नहीं? ऐसा मौक़ा बार-बार थोड़ी आता है! कोई बात है तो बताइए ना।", "But why not? A chance like this doesn't come again and again! If something is bothering you, do tell me."),
      trap: say("ठीक है, ठीक है। तो मैं बस फ़ॉर्म भर देता हूँ। आपको कोई दिक्कत तो नहीं?", "Fine, fine. Then I'll just fill in the form. You have no problem, do you?"),
      signed: say("धन्यवाद! बस यहाँ साइन… यहाँ भी… और यहाँ भी। लॉक-इन सिर्फ़ पंद्रह साल का है!", "Thank you! Just sign here… here too… and here. The lock-in is only fifteen years!"),
      leave: say("ठीक है जी… सामने वाले फ़्लैट में ट्राई करता हूँ।", "All right ji… I'll try the flat across the hall."),
    },
    chips: {
      pitch: [
        reply("सोच के बताता हूँ।", "I'll think about it and tell you.", "सोच के बताता हूँ", "सोचिए ना, आराम से! तब तक मैं फ़ॉर्म भर देता हूँ।", "Do think, take your time! Meanwhile I'll fill in the form."),
        reply("कितना रिटर्न मिलेगा?", "How much return will I get?", "कितना रिटर्न", "रिटर्न? इतना कि कैलकुलेटर शरमा जाए! अंदर बैठ के बताता हूँ।", "Returns? Enough to make a calculator blush! Let me sit inside and explain."),
        reply("नहीं जी, मुझे नहीं चाहिए।", "No ji, I don't want it.", "", "अरे… दरवाज़ा तो खोलिए जी, धूप में खड़ा हूँ!", "Arre… at least open the door, I'm standing in the sun!"),
      ],
      why: [
        reply("अभी पैसे थोड़े टाइट हैं।", "Money is a little tight right now.", "पैसे थोड़े टाइट", "टाइट हैं? इसीलिए तो! सिर्फ़ दो हज़ार महीना, पता भी नहीं चलेगा।", "Tight? That's exactly why! Only two thousand a month, you won't even notice."),
        reply("पापा से पूछना पड़ेगा।", "I'll have to ask Papa.", "पापा से पूछना", "पापा से मैंने सुबह ही बात कर ली! वो भी सोच रहे हैं।", "I already spoke to Papa this morning! He is thinking about it too."),
        reply("वजह कोई नहीं। बस, नहीं चाहिए।", "There's no reason. I just don't want it.", "", "वजह नहीं है? मतलब… मेरे पास जवाब भी नहीं है।", "No reason? Then… I have no answer either."),
      ],
      trap: [
        reply("नहीं।", "No.", "नहीं", "बहुत बढ़िया! नहीं, यानी कोई दिक्कत नहीं। हो गया!", "Excellent! No, meaning no problem. All done!"),
        reply("नहीं नहीं, कोई दिक्कत नहीं।", "No no, no problem.", "कोई दिक्कत नहीं", "यही तो सुनना था! बस यहाँ साइन कर दीजिए।", "That's just what I wanted to hear! Sign right here."),
        reply("फ़ॉर्म मत भरिए। मेरा जवाब ना है।", "Do not fill the form. My answer is no.", "", "ठीक है… पेन वापस जेब में।", "Fine… the pen goes back in the pocket."),
      ],
    },
    look: { skin: "#b98458", hair: "#17120f", hairStyle: "side", shirt: "#e9eef2", tie: "#1f5f8b", trousers: "#2b3440", prop: "folder", brow: 0.2, body: 0.92, tall: 1 },
  },
  {
    id: "uncle",
    gender: "man",
    name: say("शर्मा अंकल", "Sharma Uncle"),
    role: "Papa's old friend, with a business opportunity",
    wants: "ten new members under him, starting with you",
    persona:
      "Sharma Uncle, a family friend in his late fifties who has joined a chain-marketing scheme. Loud, affectionate, calls the customer beta, mentions their parents, promises lakhs from home. He is not wicked, he truly believes in it.",
    voice: { pace: 1.02 },
    lines: {
      pitch: say("अरे बेटा! कितने बड़े हो गए! एक ज़बरदस्त बिज़नेस है। बस दस लोग जोड़ो, फिर घर बैठे लाखों! आओगे ना?", "Arre beta! How you've grown! I have a terrific business. Just bring ten people, then earn lakhs from home! You'll join, won't you?"),
      why: say("क्यों बेटा? तुम्हारे पापा तो बड़े समझदार आदमी हैं। तुम्हें क्या परेशानी है?", "Why beta? Your father is such a sensible man. What is your difficulty?"),
      trap: say("अच्छा, बस एक बात बताओ। अपने अंकल को मना तो नहीं करोगे ना?", "Achha, tell me just one thing. You wouldn't refuse your own uncle, would you?"),
      signed: say("ये हुई ना बात! अब तुम भी दस अंकल ढूँढो!", "That's the spirit! Now you go and find ten uncles too!"),
      leave: say("चलो… तुम्हारे पापा से ही बात करता हूँ।", "Fine… I'll talk to your father instead."),
    },
    chips: {
      pitch: [
        reply("वाह अंकल, देखते हैं।", "Wow uncle, let's see.", "देखते हैं", "देखते हैं नहीं बेटा, देख लिया! ये लो, मेंबर नंबर ग्यारह।", "Not let's see, beta, it's seen! Here you go, member number eleven."),
        reply("करना क्या होता है इसमें?", "What does one have to do in it?", "करना क्या होता है", "करना कुछ नहीं है! बस दस लोगों को यही समझाना है, कि करना कुछ नहीं है।", "Nothing to do! You only have to explain to ten people that there is nothing to do."),
        reply("नहीं अंकल, मुझे नहीं करना।", "No uncle, I don't want to do it.", "", "अरे! छोटे थे तब तो हर बात पे हाँ करते थे!", "Arre! When you were little you said yes to everything!"),
      ],
      why: [
        reply("अंकल, टाइम ही नहीं मिलता।", "Uncle, I just don't get the time.", "टाइम ही नहीं मिलता", "टाइम? बेटा, अमीरों के पास भी चौबीस घंटे ही होते हैं!", "Time? Beta, even the rich have only twenty-four hours!"),
        reply("पहले मम्मी से पूछ लूँ?", "Shall I ask Mummy first?", "मम्मी से पूछ लूँ", "मम्मी? वो तो मेरे नीचे पहले से मेंबर हैं!", "Mummy? She is already a member under me!"),
        reply("परेशानी कोई नहीं, अंकल। बस, नहीं करना।", "No difficulty, uncle. I just won't do it.", "", "कोई परेशानी नहीं… तो फिर मैं क्यों परेशान हो रहा हूँ?", "No difficulty… then why am I the one feeling difficult?"),
      ],
      trap: [
        reply("नहीं अंकल।", "No uncle.", "नहीं अंकल", "शाबाश! अंकल को मना नहीं किया। फ़ीस बस पच्चीस हज़ार!", "Well done! You didn't refuse uncle. The fee is only twenty-five thousand!"),
        reply("अरे नहीं नहीं, कैसी बात करते हैं!", "Oh no no, what a thing to say!", "नहीं नहीं", "देखा! संस्कार इसको कहते हैं। चलो, साइन करो।", "See! That's what good upbringing is. Come, sign."),
        reply("इसमें मेरा जवाब ना है, अंकल। चाय पीजिए।", "On this my answer is no, uncle. Do have some tea.", "", "चाय? चलो… चाय तो पी ही लेता हूँ।", "Tea? Well… I suppose I'll have the tea."),
      ],
    },
    look: { skin: "#a8744b", hair: "#8d8a86", hairStyle: "bald", shirt: "#7d9a86", tie: null, trousers: "#4b4237", prop: "chart", moustache: true, glasses: true, brow: 0.45, body: 1.22, tall: 0.96 },
  },
  {
    id: "pinky",
    gender: "woman",
    name: say("पिंकी", "Pinky"),
    role: "Congratulations desk, Goa Forever Club",
    wants: "a lifetime holiday membership",
    persona:
      "Pinky from the invented Goa Forever Club, a holiday-membership seller. Bubbly, breathless, congratulates people on prizes they never entered for, and treats every hesitation as excitement.",
    voice: { pace: 1.12 },
    lines: {
      pitch: say("मुबारक हो! आपने गोवा की ट्रिप जीती है! बस एक छोटी सी लाइफ़टाइम मेंबरशिप लेनी है। ले लें?", "Congratulations! You've won a trip to Goa! You only need to take one tiny lifetime membership. Shall we?"),
      why: say("हाय! फ़्री गोवा को कौन मना करता है? कोई दिक्कत है तो बताइए ना, मैं हूँ ना!", "Haaye! Who says no to free Goa? If there's any problem do tell me, I'm here for you!"),
      trap: say("बस दो मिनट और लूँगी, डिटेल्स लिख लेती हूँ। आपको कोई ऐतराज़ तो नहीं?", "I'll take just two more minutes and write down your details. You have no objection, do you?"),
      signed: say("कॉन्ग्रैचुलेशन्स! मेंटेनेंस फ़ीस हर साल बढ़ेगी, और गोवा… अगले सीज़न में देखते हैं!", "Congratulations! The maintenance fee rises every year, and Goa… let's see next season!"),
      leave: say("ओके… पर गोवा आपको मिस करेगा!", "Okay… but Goa will miss you!"),
    },
    chips: {
      pitch: [
        reply("सच में? पूरा फ़्री है?", "Really? Completely free?", "पूरा फ़्री है", "बिल्कुल फ़्री! सिर्फ़ प्रोसेसिंग, मेंटेनेंस, टैक्स और टिकट आपका।", "Totally free! Only the processing, maintenance, tax and tickets are yours."),
        reply("अच्छा, बाद में बात करते हैं।", "Okay, let's talk later.", "बाद में बात करते हैं", "बाद में तो गोवा बंद हो जाता है! मैं अंदर वेट कर लेती हूँ।", "Goa closes later! I'll just wait inside."),
        reply("नहीं, मुझे मेंबरशिप नहीं चाहिए।", "No, I don't want a membership.", "", "ओह… इतना साफ़ नहीं? ये तो मेरी स्क्रिप्ट में ही नहीं है।", "Oh… such a clear no? That isn't even in my script."),
      ],
      why: [
        reply("ऑफ़िस से छुट्टी नहीं मिलती।", "I don't get leave from office.", "छुट्टी नहीं मिलती", "छुट्टी की टेंशन? बॉस का नाम बताइए, उनको भी गोवा जिता देती हूँ!", "Worried about leave? Tell me your boss's name, I'll make him win Goa too!"),
        reply("थोड़ा महँगा लग रहा है।", "It seems a little expensive.", "थोड़ा महँगा", "महँगा? सिर्फ़ बारह आसान किश्तें! बस आसान शब्द पे मत जाइए।", "Expensive? Just twelve easy instalments! Only, don't dwell on the word easy."),
        reply("कोई दिक्कत नहीं है। बस, नहीं लेना।", "There's no problem. I'm just not taking it.", "", "बस, नहीं लेना? इतना सीधा कौन बोलता है!", "Just not taking it? Who speaks this plainly!"),
      ],
      trap: [
        reply("नहीं।", "No.", "नहीं", "थैंक यू! कोई ऐतराज़ नहीं, तो मेंबरशिप पक्की!", "Thank you! No objection, so the membership is confirmed!"),
        reply("नहीं नहीं, लिख लीजिए।", "No no, go ahead and write.", "लिख लीजिए", "लिख लिया! नाम, पता… और हाँ, मेंबरशिप भी!", "Written! Name, address… and oh yes, the membership too!"),
        reply("कुछ मत लिखिए। मुझे नहीं लेना। नमस्ते।", "Don't write anything. I'm not taking it. Namaste.", "", "ओके… डायरी बंद। आप बहुत क्लियर हो यार।", "Okay… diary closed. You are very clear, yaar."),
      ],
    },
    look: { skin: "#c79468", hair: "#241712", hairStyle: "bun", shirt: "#c8372d", tie: null, trousers: "#23303d", prop: "gift", lipstick: true, brow: -0.1, body: 0.86, tall: 0.94 },
  },
  {
    id: "chacha",
    gender: "man",
    name: say("चाचाजी", "Chachaji"),
    role: "Family. Will return it next month, pakka",
    wants: "fifty thousand rupees, again",
    persona:
      "Chachaji, the customer's uncle, who borrows money and never returns it. Soft, hurt voice, childhood memories as weapons, says next month pakka. He is lovable, which is the problem.",
    voice: { pace: 0.96 },
    lines: {
      pitch: say("बेटा… पचास हज़ार की ज़रूरत थी। अगले महीने पक्का लौटा दूँगा। दे दोगे ना?", "Beta… I needed fifty thousand. I'll return it next month, pakka. You'll give it, won't you?"),
      why: say("इतनी सी बात? बचपन में तुझे कंधे पर घुमाता था मैं! हुआ क्या है, बता?", "Such a small thing? I used to carry you on my shoulders! What's the matter, tell me?"),
      trap: say("अच्छा, तो शाम को पैसे लेने आ जाऊँ? तुझे कोई परेशानी तो नहीं?", "Achha, so shall I come for the money this evening? It's no trouble for you, is it?"),
      signed: say("जीते रहो बेटा! पिछले वाले भी… अगले महीने पक्का!", "Bless you beta! And the last ones too… next month, pakka!"),
      leave: say("अच्छा… खाने में क्या बना है?", "Okay… so what's for lunch?"),
    },
    chips: {
      pitch: [
        reply("देखते हैं, चाचा।", "Let's see, chacha.", "देखते हैं", "देखते हैं, मतलब हाँ! तेरे पापा भी यही बोलते थे।", "Let's see means yes! Your father used to say the same."),
        reply("अभी सैलरी नहीं आई, चाचा।", "My salary hasn't come yet, chacha.", "अभी सैलरी नहीं आई", "कोई बात नहीं। सैलरी आने तक मैं यहीं बैठता हूँ।", "No problem. I'll sit right here until the salary comes."),
        reply("नहीं चाचा, उधार नहीं देंगे हम।", "No chacha, we will not lend money.", "", "अरे… इतना साफ़ तो बैंक वाले भी मना नहीं करते!", "Arre… even the bank doesn't refuse this clearly!"),
      ],
      why: [
        reply("ईएमआई चल रही है, चाचा।", "I have an EMI running, chacha.", "ईएमआई चल रही है", "ईएमआई? एक और जोड़ ले बेटा, चाचा वाली!", "An EMI? Add one more beta, the chacha one!"),
        reply("एक-दो दिन में बताता हूँ।", "I'll tell you in a day or two.", "एक-दो दिन में", "एक-दो दिन? ठीक है। मेरा बिस्तर कहाँ लगाऊँ?", "A day or two? Fine. Where shall I put my bedding?"),
        reply("कुछ नहीं हुआ, चाचा। बस, उधार नहीं देंगे।", "Nothing happened, chacha. We just won't lend.", "", "कुछ नहीं हुआ? तो… अब मैं क्या बोलूँ?", "Nothing happened? Then… what do I say now?"),
      ],
      trap: [
        reply("नहीं चाचा।", "No chacha.", "नहीं चाचा", "जीता रह! कोई परेशानी नहीं, तो शाम को मिलते हैं!", "Bless you! No trouble, so I'll see you this evening!"),
        reply("अरे नहीं चाचा, बैठिए ना।", "Oh no chacha, please sit.", "बैठिए ना", "लो, बैठ गया! अब पैसे ले आ, आराम से।", "There, I've sat down! Now bring the money, no hurry."),
        reply("पैसे नहीं देंगे, चाचा। खाना खाकर जाइए।", "We won't give money, chacha. Eat before you go.", "", "खाना? …मटर पनीर है क्या?", "Food? …is it matar paneer?"),
      ],
    },
    look: { skin: "#a06f49", hair: "#3b3836", hairStyle: "thin", shirt: "#d9cfb6", tie: null, trousers: "#d9cfb6", prop: "tiffin", moustache: true, vest: "#4a5b46", brow: 0.75, body: 1.02, tall: 0.97 },
  },
];

/** Some languages have only one or two men's voices, so older sellers are pitched down a little. */
export const pitchOf = (lang, id) => {
  const v = LANGS[lang].voices;
  if (id === "uncle" && (v.uncle === v.mehul || v.uncle === v.chacha)) return -0.16;
  if (id === "chacha" && v.chacha === v.mehul) return -0.08;
  if (id === "pinky" && lang === "pa-IN") return 0.22;
  return 0;
};

export const seller = (id) => SELLERS.find((s) => s.id === id) ?? null;
