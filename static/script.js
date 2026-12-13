const API_BASE_URL = "http://127.0.0.1:5000";

const SPEECH_LANG_MAP = {
  en: "en-US",
  hi: "hi-IN",
  te: "te-IN",
  ta: "ta-IN",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  ja: "ja-JP",
  ko: "ko-KR",
  "zh-CN": "zh-CN",
  ar: "ar-SA",
  ru: "ru-RU",
  pt: "pt-PT",
};

const sourceLangSelect = document.getElementById("source-lang");
const targetLangSelect = document.getElementById("target-lang");
const swapBtn = document.getElementById("swap-btn");
const sourceText = document.getElementById("source-text");
const targetText = document.getElementById("target-text");
const charCount = document.getElementById("char-count");
const statusBadge = document.getElementById("status-badge");
const feedbackMsg = document.getElementById("feedback-msg");
const translateBtn = document.getElementById("translate-btn");
const clearBtn = document.getElementById("clear-btn");
const copyBtn = document.getElementById("copy-btn");
const speakSourceBtn = document.getElementById("speak-source-btn");
const speakTargetBtn = document.getElementById("speak-target-btn");

let currentAudio = null;

function showFeedback(message, isError = false) {
  feedbackMsg.textContent = message;
  feedbackMsg.style.color = isError ? "#dc2626" : "#15803d";
  if (message) {
    clearTimeout(showFeedback._timer);
    showFeedback._timer = setTimeout(() => {
      feedbackMsg.textContent = "";
    }, 3000);
  }
}

function updateCharCount() {
  charCount.textContent = `${sourceText.value.length} / 5000`;
}

async function handleTranslate() {
  const text = sourceText.value.trim();
  const source = sourceLangSelect.value;
  const target = targetLangSelect.value;

  targetText.classList.remove("error");

  if (!text) {
    targetText.textContent = "";
    showFeedback("Enter text first.", true);
    return;
  }

  translateBtn.disabled = true;
  statusBadge.textContent = "Translating...";

  try {
    const response = await fetch(`${API_BASE_URL}/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, source, target }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to translate text.");
    }

    targetText.textContent = data.translated_text;
    statusBadge.textContent = "Done";
  } catch (err) {
    targetText.textContent = err.message || "Network error. Is the Python server running?";
    targetText.classList.add("error");
    statusBadge.textContent = "Error";
  } finally {
    translateBtn.disabled = false;
  }
}

function handleSwapLanguages() {
  if (sourceLangSelect.value === "auto") {
    showFeedback("Cannot swap when source is Auto Detect.", true);
    return;
  }

  const prevSourceLang = sourceLangSelect.value;
  sourceLangSelect.value = targetLangSelect.value;
  targetLangSelect.value = prevSourceLang;

  const currentTranslated = targetText.textContent.trim();
  if (currentTranslated && !targetText.classList.contains("error")) {
    sourceText.value = currentTranslated;
    targetText.textContent = "";
    updateCharCount();
  }
}

function handleClear() {
  sourceText.value = "";
  targetText.textContent = "";
  targetText.classList.remove("error");
  statusBadge.textContent = "Ready";
  feedbackMsg.textContent = "";
  updateCharCount();
}

async function handleCopy() {
  const output = targetText.textContent.trim();
  if (!output || targetText.classList.contains("error")) {
    showFeedback("Nothing to copy.", true);
    return;
  }

  try {
    await navigator.clipboard.writeText(output);
    showFeedback("Copied!");
  } catch {
    showFeedback("Copy failed.", true);
  }
}

async function playServerTTS(text, langCode) {
  showFeedback("Loading audio...");
  try {
    const response = await fetch(`${API_BASE_URL}/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang: langCode }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Audio request failed.");
    }

    const blob = await response.blob();
    const audioUrl = URL.createObjectURL(blob);

    if (currentAudio) {
      currentAudio.pause();
    }

    currentAudio = new Audio(audioUrl);
    currentAudio.onended = () => URL.revokeObjectURL(audioUrl);
    await currentAudio.play();
    showFeedback("Playing audio...");
  } catch (err) {
    showFeedback(err.message || "Unable to play audio.", true);
  }
}

function speakText(text, langCode) {
  const cleanText = text.trim();
  if (!cleanText || (targetText.classList.contains("error") && text === targetText.textContent)) {
    showFeedback("No valid text to read aloud.", true);
    return;
  }

  if (currentAudio) {
    currentAudio.pause();
  }

  const targetLocale =
    SPEECH_LANG_MAP[langCode] || (langCode && langCode !== "auto" ? langCode : "en-US");
  const baseLang = targetLocale.split("-")[0].toLowerCase();

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(baseLang));

    if (matchedVoice) {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = targetLocale;
      utterance.voice = matchedVoice;
      utterance.onerror = () => {
        playServerTTS(cleanText, langCode);
      };
      showFeedback(`Speaking (${matchedVoice.lang})...`);
      window.speechSynthesis.speak(utterance);
      return;
    }
  }

  // Fallback to server TTS when no matching browser voice is installed
  playServerTTS(cleanText, langCode);
}

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

sourceText.addEventListener("input", updateCharCount);
sourceText.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    handleTranslate();
  }
});

translateBtn.addEventListener("click", handleTranslate);
swapBtn.addEventListener("click", handleSwapLanguages);
clearBtn.addEventListener("click", handleClear);
copyBtn.addEventListener("click", handleCopy);
speakSourceBtn.addEventListener("click", () => speakText(sourceText.value, sourceLangSelect.value));
speakTargetBtn.addEventListener("click", () => speakText(targetText.textContent, targetLangSelect.value));

updateCharCount();