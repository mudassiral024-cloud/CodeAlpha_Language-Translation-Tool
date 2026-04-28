// ===== Language Data =====
const LANGUAGES = [
    { code: 'auto', name: '🔍 Auto Detect', sourceOnly: true },
    { code: 'en', name: '🇬🇧 English' },
    { code: 'es', name: '🇪🇸 Spanish' },
    { code: 'fr', name: '🇫🇷 French' },
    { code: 'de', name: '🇩🇪 German' },
    { code: 'it', name: '🇮🇹 Italian' },
    { code: 'pt', name: '🇵🇹 Portuguese' },
    { code: 'ru', name: '🇷🇺 Russian' },
    { code: 'zh-CN', name: '🇨🇳 Chinese' },
    { code: 'ja', name: '🇯🇵 Japanese' },
    { code: 'ko', name: '🇰🇷 Korean' },
    { code: 'ar', name: '🇸🇦 Arabic' },
    { code: 'hi', name: '🇮🇳 Hindi' },
    { code: 'ur', name: '🇵🇰 Urdu' },
    { code: 'tr', name: '🇹🇷 Turkish' },
    { code: 'nl', name: '🇳🇱 Dutch' },
    { code: 'sv', name: '🇸🇪 Swedish' },
    { code: 'pl', name: '🇵🇱 Polish' },
    { code: 'th', name: '🇹🇭 Thai' },
    { code: 'vi', name: '🇻🇳 Vietnamese' },
    { code: 'id', name: '🇮🇩 Indonesian' },
    { code: 'el', name: '🇬🇷 Greek' },
    { code: 'he', name: '🇮🇱 Hebrew' },
    { code: 'cs', name: '🇨🇿 Czech' },
    { code: 'ro', name: '🇷🇴 Romanian' },
];

// ===== DOM Elements =====
const $ = (sel) => document.querySelector(sel);
const sourceLangEl = $('#sourceLang');
const targetLangEl = $('#targetLang');
const sourceTextEl = $('#sourceText');
const translatedTextEl = $('#translatedText');
const translateBtn = $('#translateBtn');
const swapBtn = $('#swapBtn');
const clearBtn = $('#clearBtn');
const copyBtn = $('#copyBtn');
const speakSourceBtn = $('#speakSourceBtn');
const speakTargetBtn = $('#speakTargetBtn');
const charCountEl = $('#charCount');
const statusEl = $('#translationStatus');
const historyListEl = $('#historyList');
const clearHistoryBtn = $('#clearHistoryBtn');
const toastEl = $('#toast');
const toastMsgEl = $('#toastMsg');

// ===== State =====
let translationHistory = JSON.parse(localStorage.getItem('translationHistory') || '[]');
let currentTranslation = '';
let isTranslating = false;
let debounceTimer = null;

// ===== Initialize =====
function init() {
    populateLanguageSelects();
    sourceTextEl.addEventListener('input', onSourceInput);
    translateBtn.addEventListener('click', handleTranslate);
    swapBtn.addEventListener('click', swapLanguages);
    clearBtn.addEventListener('click', clearSource);
    copyBtn.addEventListener('click', copyTranslation);
    speakSourceBtn.addEventListener('click', () => speak(sourceTextEl.value, sourceLangEl.value));
    speakTargetBtn.addEventListener('click', () => speak(currentTranslation, targetLangEl.value));
    clearHistoryBtn.addEventListener('click', clearHistory);

    // Keyboard shortcut: Ctrl+Enter to translate
    sourceTextEl.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'Enter') handleTranslate();
    });

    renderHistory();
}

function populateLanguageSelects() {
    LANGUAGES.forEach(lang => {
        // Source select gets all languages
        const srcOpt = new Option(lang.name, lang.code);
        sourceLangEl.add(srcOpt);

        // Target select skips "Auto Detect"
        if (!lang.sourceOnly) {
            const tgtOpt = new Option(lang.name, lang.code);
            targetLangEl.add(tgtOpt);
        }
    });
    // Default: Auto -> Spanish
    sourceLangEl.value = 'auto';
    targetLangEl.value = 'es';
}

// ===== Source Input Handler =====
function onSourceInput() {
    const len = sourceTextEl.value.length;
    charCountEl.textContent = `${len} / 5000`;
    if (len >= 4800) charCountEl.style.color = '#ff6b6b';
    else if (len >= 4000) charCountEl.style.color = '#fbbf24';
    else charCountEl.style.color = '';
}

// ===== Translation =====
async function handleTranslate() {
    const text = sourceTextEl.value.trim();
    if (!text) { showToast('Please enter some text to translate'); return; }
    if (isTranslating) return;

    const srcLang = sourceLangEl.value === 'auto' ? 'autodetect' : sourceLangEl.value;
    const tgtLang = targetLangEl.value;

    if (srcLang === tgtLang) { showToast('Source and target languages must differ'); return; }

    setLoading(true);
    statusEl.textContent = 'Translating...';

    try {
        const langpair = `${srcLang}|${tgtLang}`;
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${langpair}`;
        const response = await fetch(url);

        if (!response.ok) throw new Error(`API returned ${response.status}`);

        const data = await response.json();

        if (data.responseStatus === 200 || data.responseStatus === 403) {
            currentTranslation = data.responseData.translatedText;

            // Decode HTML entities that the API sometimes returns
            const temp = document.createElement('div');
            temp.innerHTML = currentTranslation;
            currentTranslation = temp.textContent;

            translatedTextEl.innerHTML = '';
            translatedTextEl.textContent = currentTranslation;
            statusEl.textContent = 'Translation complete';

            // Add to history
            addToHistory(text, currentTranslation, sourceLangEl.value, tgtLang);
        } else {
            throw new Error(data.responseDetails || 'Translation failed');
        }
    } catch (err) {
        console.error('Translation error:', err);
        translatedTextEl.innerHTML = `<span class="placeholder-text" style="color:#ff6b6b;">Error: ${err.message}. Please try again.</span>`;
        statusEl.textContent = 'Translation failed';
    } finally {
        setLoading(false);
    }
}

function setLoading(loading) {
    isTranslating = loading;
    translateBtn.classList.toggle('loading', loading);
    translateBtn.disabled = loading;
}

// ===== Swap Languages =====
function swapLanguages() {
    const srcVal = sourceLangEl.value;
    const tgtVal = targetLangEl.value;

    // Can't swap if source is "auto"
    if (srcVal === 'auto') { showToast('Cannot swap when source is Auto Detect'); return; }

    sourceLangEl.value = tgtVal;
    targetLangEl.value = srcVal;

    // Also swap text if there's a translation
    if (currentTranslation) {
        sourceTextEl.value = currentTranslation;
        translatedTextEl.innerHTML = '<span class="placeholder-text">Translation will appear here...</span>';
        currentTranslation = '';
        onSourceInput();
    }
}

// ===== Clear Source =====
function clearSource() {
    sourceTextEl.value = '';
    translatedTextEl.innerHTML = '<span class="placeholder-text">Translation will appear here...</span>';
    currentTranslation = '';
    statusEl.textContent = '';
    onSourceInput();
    sourceTextEl.focus();
}

// ===== Copy Translation =====
async function copyTranslation() {
    if (!currentTranslation) { showToast('Nothing to copy'); return; }
    try {
        await navigator.clipboard.writeText(currentTranslation);
        showToast('Copied to clipboard!');
        copyBtn.classList.add('active');
        setTimeout(() => copyBtn.classList.remove('active'), 1500);
    } catch {
        // Fallback for older browsers
        const ta = document.createElement('textarea');
        ta.value = currentTranslation;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Copied to clipboard!');
    }
}

// ===== Text-to-Speech =====
function speak(text, langCode) {
    if (!text) { showToast('No text to speak'); return; }
    if (!('speechSynthesis' in window)) { showToast('Text-to-speech not supported'); return; }

    // Cancel any ongoing speech
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    // Map language codes to BCP-47
    const langMap = { 'auto': 'en', 'autodetect': 'en', 'zh-CN': 'zh-CN' };
    utterance.lang = langMap[langCode] || langCode;
    utterance.rate = 0.9;
    utterance.pitch = 1;

    speechSynthesis.speak(utterance);
    showToast('🔊 Speaking...');
}

// ===== History =====
function addToHistory(source, result, srcLang, tgtLang) {
    const srcName = LANGUAGES.find(l => l.code === srcLang)?.name || srcLang;
    const tgtName = LANGUAGES.find(l => l.code === tgtLang)?.name || tgtLang;

    const item = {
        id: Date.now(),
        source: source.substring(0, 200),
        result: result.substring(0, 200),
        srcLang, tgtLang,
        srcName, tgtName,
        timestamp: new Date().toLocaleString(),
    };

    translationHistory.unshift(item);
    if (translationHistory.length > 10) translationHistory.pop();
    localStorage.setItem('translationHistory', JSON.stringify(translationHistory));
    renderHistory();
}

function renderHistory() {
    if (translationHistory.length === 0) {
        historyListEl.innerHTML = '<div class="history-empty">No translations yet. Start translating!</div>';
        return;
    }

    historyListEl.innerHTML = translationHistory.map((item, i) => `
        <div class="history-item" style="animation-delay:${i * 0.05}s" data-id="${item.id}">
            <div class="history-langs">${item.srcName} → ${item.tgtName}</div>
            <div class="history-source">${escapeHtml(item.source)}</div>
            <div class="history-result">${escapeHtml(item.result)}</div>
        </div>
    `).join('');

    // Click on history item to restore it
    historyListEl.querySelectorAll('.history-item').forEach(el => {
        el.addEventListener('click', () => {
            const item = translationHistory.find(h => h.id === parseInt(el.dataset.id));
            if (!item) return;
            sourceTextEl.value = item.source;
            sourceLangEl.value = item.srcLang;
            targetLangEl.value = item.tgtLang;
            translatedTextEl.textContent = item.result;
            currentTranslation = item.result;
            onSourceInput();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });
}

function clearHistory() {
    translationHistory = [];
    localStorage.removeItem('translationHistory');
    renderHistory();
    showToast('History cleared');
}

// ===== Toast =====
function showToast(msg) {
    toastMsgEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastEl._timer);
    toastEl._timer = setTimeout(() => toastEl.classList.remove('show'), 2500);
}

// ===== Utilities =====
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ===== Start =====
document.addEventListener('DOMContentLoaded', init);
