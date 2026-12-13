import io
import requests
from flask import Flask, request, jsonify, render_template, send_file
from flask_cors import CORS
from deep_translator import GoogleTranslator
from gtts import gTTS

app = Flask(__name__)
CORS(app)

LANGUAGES = {
    "auto": "Auto Detect",
    "en": "English",
    "hi": "Hindi",
    "te": "Telugu",
    "ta": "Tamil",
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "ja": "Japanese",
    "ko": "Korean",
    "zh-CN": "Chinese (Simplified)",
    "ar": "Arabic",
    "ru": "Russian",
    "pt": "Portuguese",
}

MYMEMORY_CODES = {
    "en": "en-US",
    "hi": "hi-IN",
    "te": "te-IN",
    "ta": "ta-IN",
    "es": "es-ES",
    "fr": "fr-FR",
    "de": "de-DE",
    "ja": "ja-JP",
    "ko": "ko-KR",
    "zh-CN": "zh-CN",
    "ar": "ar-SA",
    "ru": "ru-RU",
    "pt": "pt-PT",
}

GTTS_LANG_MAP = {
    "en": "en",
    "hi": "hi",
    "te": "te",
    "ta": "ta",
    "es": "es",
    "fr": "fr",
    "de": "de",
    "ja": "ja",
    "ko": "ko",
    "zh-CN": "zh-CN",
    "ar": "ar",
    "ru": "ru",
    "pt": "pt",
}

_google_translator = GoogleTranslator(source="auto", target="te")


def detect_source_lang(text: str) -> str:
    for ch in text:
        code = ord(ch)
        if 0x0900 <= code <= 0x097F:
            return "hi"
        if 0x0C00 <= code <= 0x0C7F:
            return "te"
        if 0x0B80 <= code <= 0x0BFF:
            return "ta"
    return "en"


def translate_via_google(text: str, source_lang: str, target_lang: str) -> str:
    _google_translator.source = source_lang
    _google_translator.target = target_lang
    result = _google_translator.translate(text)
    if result and result.strip():
        return result.strip()
    raise ValueError("Empty response from GoogleTranslator.")


def translate_via_google_client(text: str, source_lang: str, target_lang: str) -> str:
    url = "https://translate.googleapis.com/translate_a/single"
    params = {
        "client": "gtx",
        "sl": source_lang,
        "tl": target_lang,
        "dt": "t",
        "q": text,
    }
    resp = requests.get(url, params=params, timeout=10)
    resp.raise_for_status()
    payload = resp.json()
    if isinstance(payload, list) and payload and isinstance(payload[0], list):
        parts = [item[0] for item in payload[0] if isinstance(item, list) and item and item[0]]
        joined = "".join(parts).strip()
        if joined:
            return joined
    raise ValueError("Empty response from Google translate endpoint.")


def translate_via_mymemory(text: str, source_lang: str, target_lang: str) -> str:
    resolved_source = detect_source_lang(text) if source_lang == "auto" else source_lang
    mm_source = MYMEMORY_CODES.get(resolved_source, resolved_source)
    mm_target = MYMEMORY_CODES.get(target_lang, target_lang)

    resp = requests.get(
        "https://api.mymemory.translated.net/get",
        params={"q": text, "langpair": f"{mm_source}|{mm_target}"},
        timeout=10,
    )
    resp.raise_for_status()
    data = resp.json()

    translated = ((data.get("responseData") or {}).get("translatedText") or "").strip()
    if not translated or "MYMEMORY WARNING" in translated.upper():
        raise ValueError(translated or "Empty response from MyMemory.")
    return translated


@app.route("/", methods=["GET"])
def home():
    return render_template("index.html")


@app.route("/languages", methods=["GET"])
def get_languages():
    return jsonify({"languages": LANGUAGES})


@app.route("/translate", methods=["POST"])
def translate_text():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    source_lang = data.get("source", "auto")
    target_lang = data.get("target", "en")

    if not text:
        return jsonify({"error": "Please enter some text to translate."}), 400

    if target_lang == "auto":
        return jsonify({"error": "Target language cannot be 'Auto Detect'."}), 400

    if source_lang == target_lang:
        return jsonify({
            "translated_text": text,
            "source": source_lang,
            "target": target_lang,
            "provider": "passthrough",
        })

    errors = []

    for provider_name, fn in [
        ("google_translator", translate_via_google),
        ("google_gtx", translate_via_google_client),
        ("mymemory", translate_via_mymemory),
    ]:
        try:
            translated = fn(text, source_lang, target_lang)
            return jsonify({
                "translated_text": translated,
                "source": source_lang,
                "target": target_lang,
                "provider": provider_name,
            })
        except Exception as exc:
            errors.append(f"{provider_name}: {exc}")

    return jsonify({
        "error": f"Translation failed across all providers ({' | '.join(errors)})"
    }), 500


@app.route("/tts", methods=["POST"])
def text_to_speech():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    lang = (data.get("lang") or "en").strip()

    if not text:
        return jsonify({"error": "No text provided for speech."}), 400

    if lang == "auto":
        lang = detect_source_lang(text)

    gtts_lang = GTTS_LANG_MAP.get(lang, lang.split("-")[0] if lang else "en")

    try:
        mp3_buffer = io.BytesIO()
        tts = gTTS(text=text, lang=gtts_lang)
        tts.write_to_fp(mp3_buffer)
        mp3_buffer.seek(0)
        return send_file(mp3_buffer, mimetype="audio/mpeg", as_attachment=False, download_name="speech.mp3")
    except Exception as exc:
        return jsonify({"error": f"Audio generation failed: {str(exc)}"}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)