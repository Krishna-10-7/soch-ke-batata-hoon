import { LANGS } from "../shared/sellers.js";
import { setStage } from "./bike-scene.js";
import { tracks } from "./story-tracks.js";

// Available before any locale files load. The dialogue itself is taken from the recordings.
const words = {
  "en-IN": {
    next: "Next", prev: "Previous line", home: "Home", skip: "Skip",
    hear: "Hear the story", read: "Read the story", language: "Language",
  },
  "hi-IN": {
    next: "आगे", prev: "पिछली बात", home: "होम", skip: "छोड़ें",
    hear: "कहानी सुनें", read: "कहानी पढ़ें", language: "भाषा",
  },
  "ta-IN": {
    next: "அடுத்து", prev: "முந்தைய வரி", home: "முகப்பு", skip: "தவிர்",
    hear: "கதையைக் கேளுங்கள்", read: "கதையைப் படியுங்கள்", language: "மொழி",
  },
  "te-IN": {
    next: "తర్వాత", prev: "మునుపటి మాట", home: "ముఖ్య పేజీ", skip: "దాటవేయి",
    hear: "కథ వినండి", read: "కథ చదవండి", language: "భాష",
  },
  "kn-IN": {
    next: "ಮುಂದೆ", prev: "ಹಿಂದಿನ ಸಾಲು", home: "ಮುಖಪುಟ", skip: "ಬಿಟ್ಟುಬಿಡಿ",
    hear: "ಕಥೆ ಕೇಳಿ", read: "ಕಥೆ ಓದಿ", language: "ಭಾಷೆ",
  },
  "ml-IN": {
    next: "അടുത്തത്", prev: "മുൻ വരി", home: "മുഖപ്പേജ്", skip: "ഒഴിവാക്കുക",
    hear: "കഥ കേൾക്കാം", read: "കഥ വായിക്കാം", language: "ഭാഷ",
  },
  "bn-IN": {
    next: "পরেরটি", prev: "আগের কথা", home: "প্রথম পাতা", skip: "এড়িয়ে যান",
    hear: "গল্প শুনুন", read: "গল্প পড়ুন", language: "ভাষা",
  },
  "mr-IN": {
    next: "पुढे", prev: "मागचे वाक्य", home: "मुख्य पान", skip: "वगळा",
    hear: "गोष्ट ऐका", read: "गोष्ट वाचा", language: "भाषा",
  },
  "gu-IN": {
    next: "આગળ", prev: "પાછલી વાત", home: "મુખ્ય પાનું", skip: "છોડો",
    hear: "વાર્તા સાંભળો", read: "વાર્તા વાંચો", language: "ભાષા",
  },
  "pa-IN": {
    next: "ਅੱਗੇ", prev: "ਪਿਛਲੀ ਗੱਲ", home: "ਮੁੱਖ ਪੰਨਾ", skip: "ਛੱਡੋ",
    hear: "ਕਹਾਣੀ ਸੁਣੋ", read: "ਕਹਾਣੀ ਪੜ੍ਹੋ", language: "ਭਾਸ਼ਾ",
  },
  "od-IN": {
    next: "ଆଗକୁ", prev: "ପୂର୍ବ ଧାଡ଼ି", home: "ମୂଳ ପୃଷ୍ଠା", skip: "ଛାଡ଼ନ୍ତୁ",
    hear: "କାହାଣୀ ଶୁଣନ୍ତୁ", read: "କାହାଣୀ ପଢ଼ନ୍ତୁ", language: "ଭାଷା",
  },
};

const id = name => document.getElementById(name);
const key = "door.story.v1";
const locale = code => code === "od-IN" ? "or-IN" : code;

export function welcome({ present, choose, stopGuide, screenLang, challenge }) {
  const dialog = id("welcome"), picker = id("languagePage"), script = id("dialoguePage");
  const launch = id("hearStory"), sound = id("storySound"), next = id("storyNext");
  const stage = id("bikeStage");
  const pose = setStage(stage);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let audio, index, lang, manual, selected, frame;
  const stopMotion = () => {
    cancelAnimationFrame(frame);
    if (index >= 0) pose(index, .5, 0, true);
  };
  id("studyLink").onclick = () => audio?.pause();
  const updateLaunch = () => { launch.textContent = words[screenLang()].hear; };
  const clearAudio = () => {
    if (!audio) return;
    stopMotion();
    const previous = audio;
    audio = null;
    previous.pause();
    previous.removeAttribute("src");
    previous.load();
    previous.remove();
  };

  const draw = n => {
    if (n === index) return;
    index = n;
    const { next: forward, home } = words[lang];
    const { title, cues } = tracks[lang];
    const last = n === cues.length - 1;
    id("storyKicker").textContent = title + "  ·  " + (n + 1) + " / " + cues.length;
    stage.dataset.beat = String(n);
    pose(n, .5, 0, true);
    id("studyLink").hidden = cues[n].role !== "survey";
    id("storySpeaker").textContent = cues[n].speaker;
    id("storyLine").textContent = cues[n].text;
    script.dataset.turn = String(n);
    next.textContent = (last ? home : forward) + " →";
    id("storyPrev").disabled = n === 0;
    for (const [i, bar] of [...id("storyBars").children].entries()) bar.classList.toggle("filled", i <= n);
    if (dialog.scrollTop && n === 0) dialog.scrollTop = 0;
  };

  const finish = () => {
    if (!dialog.open) return;
    clearAudio();
    dialog.close();
  };

  const start = code => {
    clearAudio();
    lang = code;
    index = -1;
    selected = true;
    choose(lang);
    id("storyLanguage").hidden = false;
    picker.hidden = true;
    script.hidden = false;
    dialog.lang = locale(lang);
    dialog.setAttribute("aria-labelledby", "storyKicker");
    id("storySkip").textContent = words[lang].skip;
    id("storyLanguage").textContent = "‹ " + LANGS[lang].own;
    id("storyLanguage").setAttribute("aria-label", words[lang].language);
    id("storyPrev").setAttribute("aria-label", words[lang].prev);
    id("storyBars").replaceChildren(...tracks[lang].cues.map(() => document.createElement("i")));
    draw(0);
    manual = !sound.checked;
    const player = audio = new Audio();
    player.controls = true;
    player.preload = "none";
    player.setAttribute("aria-label", words[lang].hear);
    id("storyPlayer").replaceChildren(player);
    player.src = "/voice/story/" + lang + ".mp3";
    player.playbackRate = document.body.classList.contains("easy-read") ? 0.85 : 1;
    const sync = () => {
      if (player !== audio || manual) return;
      const time = Math.round(player.currentTime * 1000);
      const active = tracks[lang].cues.filter(c => c.at <= time).length - 1;
      if (active >= 0) draw(active);
    };
    player.onseeked = player.ontimeupdate = sync;
    player.onplay = () => { if (player === audio) { manual = false; sync(); } };
    // Use the same clock for the gesture, speech envelope and caption.
    function animate() {
      if (player !== audio || player.paused) return;
      if (reduced.matches || document.body.classList.contains("easy-read")) return stopMotion();
      sync();
      const cue = tracks[lang].cues[index];
      const elapsed = Math.max(0, player.currentTime * 1000 - cue.at);
      const phase = Math.min(1, elapsed / (cue.end - cue.at));
      const pos = elapsed / 80, k = Math.floor(pos);
      const a = Number(cue.mouth[k] || 0), b = Number(cue.mouth[k+1] || 0);
      pose(index, phase, (a + (b-a) * (pos-k)) / 9, false);
      frame = requestAnimationFrame(animate);
    }
    player.onplaying = () => {
      if (player !== audio) return;
      cancelAnimationFrame(frame);
      animate();
    };
    player.onpause = player.onwaiting = () => { if (player === audio) stopMotion(); };
    player.onended = () => {
      if (player !== audio || manual) return;
      draw(tracks[lang].cues.length - 1);
      if (!document.body.classList.contains("easy-read")) finish();
    };
    player.onerror = () => {
      if (player !== audio) return;
      manual = true;
      id("storyPlayer").textContent = words[lang].read;
    };
    if (sound.checked) {
      player.play().catch(() => { /* controls and captions remain available */ });
    } else {
      const listen = document.createElement("button");
      listen.type = "button";
      listen.textContent = "▶ " + words[lang].hear;
      listen.onclick = () => {
        listen.replaceWith(player);
        player.play().catch(() => { /* retry with native controls */ });
      };
      id("storyPlayer").replaceChildren(listen);
    }
    dialog.scrollTop = 0;
    id("storyKicker").focus({ preventScroll: true });
  };

  // Reading at your own pace never requires playback or a network request.
  function step(n) {
    if (n >= tracks[lang].cues.length) return finish();
    const target = tracks[lang].cues[n].at / 1000;
    // Some static hosts do not support range requests. Allow reading even there.
    if (!audio.paused && (!audio.seekable.length || audio.seekable.end(0) < target)) audio.pause();
    manual = audio.paused;
    if (!audio.error) audio.currentTime = target;
    draw(n);
  }
  next.onclick = () => step(index + 1);
  id("storyPrev").onclick = () => step(index - 1);
  id("storySkip").onclick = finish;
  const showPicker = () => {
    clearAudio();
    delete stage.dataset.beat;
    pose(0, .5, 0, true);
    id("storyLanguage").hidden = true;
    picker.hidden = false;
    script.hidden = true;
    dialog.lang = "en";
    dialog.setAttribute("aria-labelledby", "languageTitle");
    id("storySkip").textContent = "Skip";
    dialog.scrollTop = 0;
    if (dialog.open) id("languageTitle").focus({ preventScroll: true });
  };
  id("storyLanguage").onclick = showPicker;
  for (const [code, language] of Object.entries(LANGS)) {
    const button = document.createElement("button");
    button.type = "button";
    button.lang = locale(code);
    button.dataset.code = code;
    button.textContent = language.own;
    if (language.name !== language.own) {
      const english = document.createElement("small");
      english.lang = "en";
      english.textContent = language.name;
      button.append(english);
    }
    button.onclick = () => start(code);
    id("languageGrid").append(button);
  }

  const easy = document.createElement("button");
  easy.type = "button";
  easy.id = "storyEasy";
  easy.textContent = "A+";
  easy.setAttribute("aria-label", "Easy Read · बड़े अक्षर");
  const syncEasy = () => easy.setAttribute("aria-pressed", id("easyRead").getAttribute("aria-pressed"));
  easy.onclick = () => { id("easyRead").click(); syncEasy(); };
  id("languageGrid").append(easy);

  const open = () => {
    syncEasy();
    selected = false;
    stopGuide();
    sound.checked = id("mute").getAttribute("aria-pressed") !== "true";
    showPicker();
    present(dialog);
    id("languageTitle").focus({ preventScroll: true });
  };
  dialog.addEventListener("close", () => {
    clearAudio();
    try { localStorage.setItem(key, "seen"); } catch {}
    if (selected) id("answer").focus({ preventScroll: true });
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) audio?.pause(); });
  window.addEventListener("pagehide", () => audio?.pause());
  launch.onclick = open;
  updateLaunch();
  let seen = false;
  try { seen = localStorage.getItem(key) === "seen"; } catch {}
  if (!seen && !challenge) open();
  return updateLaunch;
}
