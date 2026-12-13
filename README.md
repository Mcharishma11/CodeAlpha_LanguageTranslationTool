# Language Translation Tool

A web-based **Language Translation Tool** built with **HTML**, **CSS**, **JavaScript**, and **Python (Flask)** as part of **Task 1** of the **CodeAlpha Artificial Intelligence Internship**. Users can enter text, choose source and target languages (including *Auto Detect*), view translated output clearly, copy translations with one click, and listen to source or translated text via text-to-speech[cite: 2].

## Features

- **Language Selection & Swap:** Translate between supported languages (including *Auto Detect* for source text) and swap source/target languages quickly.
- **Multi-Provider Translation Backend:** Uses `GoogleTranslator` (`deep-translator`) with fallback support via the unofficial Google translate endpoint and `MyMemory` so translations remain resilient when rate limits occur.
- **Usability Controls:** Includes live character counter (up to 5,000 characters), keyboard shortcut (`Ctrl + Enter` or `Cmd + Enter`) to translate, a **Clear** button, and a **Copy** button with status feedback[cite: 2].
- **Text-to-Speech (`Listen`):** Attempts browser `speechSynthesis` with locale matching first and falls back to server-generated MP3 audio via `/tts` (`gTTS`) when a local browser voice is unavailable[cite: 2].

## Project Structure

```text
CodeAlpha_LanguageTranslationTool/
├── app.py
├── requirements.txt
├── README.md
├── templates/
│   └── index.html
└── static/
    ├── style.css
    └── script.js
