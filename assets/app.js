import { initializeApp } from "./vendor/firebase-12.19.0/firebase-app.js";
import {
    getAuth,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    setPersistence,
    browserSessionPersistence,
    inMemoryPersistence
} from "./vendor/firebase-12.19.0/firebase-auth.js";
import {
    getFirestore,
    collection,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    runTransaction,
    deleteField
} from "./vendor/firebase-12.19.0/firebase-firestore.js";

const WORD_DATABASE_URL = './data/words.json';
const wordData = globalThis.WordKingData;
const WRONG_FOLDER = '錯題區';
const REVIEW_FOLDER_LABEL = '待複習';
const UNFILED_FOLDER = '未分類';
const SYNC_TIMEOUT_MS = 15000;
const USER_LOAD_TIMEOUT_MS = 120000;
const SEARCH_SUGGESTION_VISIBLE_COUNT = 5;
const SEARCH_SUGGESTION_ROW_HEIGHT = 64;
const MAX_SEARCH_SUGGESTIONS = 200;

// Never expose Firebase responses, personal document paths or raw exception text.
const SAFE_ERROR_MESSAGES = Object.freeze({
    'auth/popup-blocked': '瀏覽器阻擋了登入視窗，請允許本站開啟彈出視窗後重試。',
    'auth/popup-closed-by-user': '已取消登入。',
    'auth/cancelled-popup-request': '已取消這次登入，請完成目前的登入視窗。',
    'auth/network-request-failed': '連線失敗，請確認網路後重試。',
    'auth/too-many-requests': '嘗試次數過多，請稍後再試。',
    'auth/user-disabled': '目前無法使用此帳號登入，請確認 Google 帳號狀態。',
    'auth/user-token-expired': '登入已失效，請重新登入。',
    'auth/requires-recent-login': '請重新登入後再執行這項操作。',
    'permission-denied': '目前沒有權限完成操作，請確認登入狀態後重試。',
    'unauthenticated': '登入已失效，請重新登入。',
    'unavailable': '暫時無法連線，請稍後重試。',
    'resource-exhausted': '服務目前忙碌，請稍後再試。',
    'INVALID_DATA': '資料格式不正確，請檢查輸入內容後重試。',
    'DUPLICATE_ENGLISH': '已有相同的英文單字，請檢查內容後重試。',
    'DUPLICATE_ID': '資料已存在，請重新載入後再試。',
    'WORD_NOT_FOUND': '這個單字已不存在，請重新載入後再試。',
    'FOLDER_NOT_FOUND': '這個資料夾已不存在，請重新選擇。',
    'offline-public-mode': '目前僅能練習公用單字，請恢復連線並重新載入後再登入或同步。'
});

function publicErrorMessage(error, fallback = '操作未完成，請稍後再試。') {
    return Object.hasOwn(SAFE_ERROR_MESSAGES, error?.code) ? SAFE_ERROR_MESSAGES[error.code] : fallback;
}

function logAppError(operation, error) {
    const code = Object.hasOwn(SAFE_ERROR_MESSAGES, error?.code) ? error.code : 'unexpected-error';
    console.error('WordKing operation failed', { operation, code });
}

function browserIsOffline() {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isEmbeddedContext() {
    return typeof window.top !== 'undefined' && window.top !== window.self;
}

let offlinePublicMode = browserIsOffline() || document.documentElement?.dataset?.wordkingOffline === 'true';
window.WordKingOffline = offlinePublicMode;

function setOfflinePublicMode() {
    offlinePublicMode = true;
    window.WordKingOffline = true;
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('wordking-offline-mode', { detail: { active: true } }));
    }
}

function offlineModeError() {
    const error = new Error('Public practice mode cannot access cloud data.');
    error.code = 'offline-public-mode';
    return error;
}

async function enterOfflinePublicMode() {
    if (offlinePublicMode && isUserDataReady && !currentUser) return;
    const readyPublicPractice = !currentUser && isUserDataReady;
    setOfflinePublicMode();
    if (readyPublicPractice) {
        updateAuthUI(null);
        return;
    }
    await handleAuthStateChanged(null);
}

const PART_OF_SPEECH_OPTIONS = {
    noun: { label: '名詞', short: '(n.)' },
    verb: { label: '動詞', short: '(v.)' },
    adjective: { label: '形容詞', short: '(a.)' },
    adverb: { label: '副詞', short: '(adv.)' },
    pronoun: { label: '代名詞', short: '(pron.)' },
    preposition: { label: '介系詞', short: '(prep.)' },
    conjunction: { label: '連接詞', short: '(conj.)' },
    interjection: { label: '感嘆詞', short: '(interj.)' },
    other: { label: '其他', short: '(其他)' },
    determiner: { label: '限定詞', short: '(det.)' },
    article: { label: '冠詞', short: '(art.)' },
    numeral: { label: '數詞', short: '(num.)' },
    auxiliary: { label: '助動詞', short: '(aux.)' },
    phrase: { label: '片語', short: '(phr.)' }
};

const firebaseConfig = {
    apiKey: "AIzaSyB2Q10x0JxoAGQt4IiwGr9rwyIm7M1xjbA",
    authDomain: "wordking-434f7.firebaseapp.com",
    projectId: "wordking-434f7",
    storageBucket: "wordking-434f7.firebasestorage.app",
    messagingSenderId: "340952543206",
    appId: "1:340952543206:web:5388cff593ebee0d61b027"
};

const BGM_TRACKS = [
    { id: 'bgm_new_dora', name: '新哆啦A夢主題曲', url: './background music/新哆啦A夢主題曲.mp3' },
    { id: 'bgm_old_dora', name: '舊版哆啦A夢主題曲', url: './background music/舊版哆啦A夢主題曲.mp3' },
    { id: 'bgm_summer', name: "On Summer's Day", url: "./background music/On Summer's Day.mp3" },
    { id: 'bgm_columbina', name: 'Genshin Impact - Columbina To Where She Flies', url: './background music/Genshin Impact - Columbina To Where She Flies.mp3' },
    { id: 'bgm_demo', name: '線上測試音樂', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' }
];

const DEFAULT_SETTINGS = {
    bgmEnabled: true,
    bgmVolume: 0.5,
    speechVolume: 1.0,
    selectedBgmId: 'bgm_new_dora',
    lessonFolderNames: {},
    folderParents: {},
    hiddenLessonIds: []
};

const bgmDucking = {
    isDucking: false,
    ratio: 0.3
};

let publicCatalog = [];
let userWordState = null;
let persistence = null;
let catalogLoadGeneration = 0;
let currentUser = null;
let authReady = false;
let authSessionGeneration = 0;
let isUserDataReady = false;
let publicDataPromise = null;
let publicDataReady = false;
let pendingPublicCatalog = null;
let publicCatalogUpdateTimer = null;
let hasDisplayedSession = false;
let isCloudLoading = false;
let cloudLoadGeneration = 0;
let isSyncing = false;
let isLoggingIn = false;
let isLoggingOut = false;
let isFolderDeleting = false;
let cloudRevision = 0;
let pendingRemoteRevision = 0;
let activeCloudWrites = 0;
let unsubscribeUserRevision = null;
let searchSuggestions = [];
let activeSearchSuggestionIndex = -1;
let isSearchComposing = false;
let searchSuggestionRenderId = 0;
let gameGeneration = 0;

const modalReturnFocus = new WeakMap();

// Offline launches never restore Auth storage or open a private Firestore session.
const app = isEmbeddedContext() ? null : initializeApp(firebaseConfig);
const auth = isEmbeddedContext() || offlinePublicMode ? { currentUser: null } : getAuth(app);
const db = isEmbeddedContext() || offlinePublicMode ? null : getFirestore(app);
const provider = new GoogleAuthProvider();
const state = {
    words: [],
    hiddenWords: [],
    recovery: null,
    categories: "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(''),
    folderIds: [WRONG_FOLDER],
    folders: [WRONG_FOLDER],
    lessonFolderIds: [],
    folderNames: {},
    folderParents: {},
    currentLibraryFolder: '',
    settings: { ...DEFAULT_SETTINGS },
    audio: {
        bgmElement: null
    },
    game: {
        mode: '',
        isFinished: true,
        currentWords: [],
        index: 0,
        wrongWords: new Set(),
        reviewSelection: [],
        answeredHistory: [],
        viewingHistoryIndex: null,
        currentChoiceOptions: [],
        polysemyQuestion: null,
        polysemySelected: new Set(),
        currentHadMistake: false,
        spellingDrafts: {}
    },
    isEditing: false,
    editingWordIndex: -1,
    targetFolderAction: '',
    pendingDeleteType: null
};

window.state = state;

function createCustomWordId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return `c_${window.crypto.randomUUID()}`;
    }
    return `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// DerivedView group keys distinguish a lesson from a private folder with the same name.
function groupKey(kind, id) { return `${kind}:${id}`; }
function groupInfo(key) {
    const separator = String(key).indexOf(':');
    return separator < 0 ? { kind: 'system', id: key }
        : { kind: key.slice(0, separator), id: key.slice(separator + 1) };
}
function meaningSearchText(word) { return formatMeaning(word.meanings); }
let draftWordFolders = [];
function readMeaningEditor() {
    return wordData.normalizeMeanings(Array.from(document.querySelectorAll('#word-meanings .meaning-group')).map(row => ({
        partOfSpeech: row.querySelector('.meaning-pos').value,
        definitions: row.querySelector('.meaning-definitions').value.split(/[;；\n]/).map(text => text.trim()).filter(Boolean)
    })));
}
function addMeaningGroup(group) {
    const container = document.getElementById('word-meanings');
    const used = Array.from(container.querySelectorAll('.meaning-pos')).map(input => input.value);
    const partOfSpeech = group?.partOfSpeech || wordData.PARTS_OF_SPEECH.find(pos => !used.includes(pos));
    if (!partOfSpeech) { alert('所有詞性都已加入，可直接編輯各組中文意思。'); return; }
    const row = document.createElement('div');
    row.className = 'meaning-group border-2 border-gray-200 rounded-xl p-3 space-y-2';
    const heading = document.createElement('div'); heading.className = 'flex items-center gap-2';
    const select = document.createElement('select'); select.className = 'meaning-pos flex-1 min-w-0 p-2 rounded-lg bg-indigo-50 text-indigo-700 font-bold';
    select.setAttribute('aria-label', '這組中文意思的詞性');
    wordData.PARTS_OF_SPEECH.forEach(pos => select.appendChild(new Option(PART_OF_SPEECH_OPTIONS[pos].label, pos)));
    select.value = partOfSpeech;
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'p-2 text-red-500 text-sm'; remove.textContent = '移除';
    const input = document.createElement('textarea'); input.className = 'meaning-definitions w-full p-2 border rounded-lg outline-none focus:border-indigo-500';
    input.rows = 2; input.placeholder = '輸入中文意思；多個意思可用分號或換行'; input.value = (group?.definitions || []).join('；');
    let previous = partOfSpeech;
    const label = () => { const name = PART_OF_SPEECH_OPTIONS[select.value].label; input.setAttribute('aria-label', `${name}中文意思`); remove.setAttribute('aria-label', `移除${name}這組意思`); };
    label();
    select.addEventListener('change', () => {
        if (Array.from(container.querySelectorAll('.meaning-pos')).some(other => other !== select && other.value === select.value)) {
            alert('這個詞性已存在，請在原本那組編輯中文意思。'); select.value = previous;
        } else previous = select.value;
        label();
    });
    remove.addEventListener('click', () => row.remove());
    heading.append(select, remove); row.append(heading, input); container.appendChild(row);
}
function renderMeaningEditor(meanings) {
    document.getElementById('word-meanings').replaceChildren();
    meanings.forEach(group => addMeaningGroup(group));
}
function stageNewWordFolder() {
    const input = document.getElementById('new-folder-name');
    const parent = state.currentLibraryFolder;
    const validation = validateFolderName(input.value, '', parent);
    if (!validation.valid) { alert(validation.message); return false; }
    if (draftWordFolders.some(folder => folder.name === validation.name)) { alert('這個資料夾已加入下方選單。'); return false; }
    const selected = Array.from(document.querySelectorAll('.folder-checkbox:checked')).map(input => input.value);
    const isWrong = !!document.getElementById('wrong-checkbox')?.checked;
    const folder = { id: `f_${window.crypto.randomUUID()}`, name: validation.name, parent };
    draftWordFolders.push(folder);
    renderFolderSelection([...selected, groupKey('folder', folder.id)], isWrong);
    input.value = '';
    document.getElementById('word-folder-feedback').textContent = `已勾選「${folder.name}」，儲存單字時一併建立。`;
    return true;
}
function normalizeFolderId(value) {
    const id = typeof value === 'string' ? value.trim() : '';
    return !id || [WRONG_FOLDER, UNFILED_FOLDER].includes(id) || /^[A-Z]$/i.test(id) ? '' : id;
}
function normalizeFolderIds(values = []) {
    return Array.from(new Set((Array.isArray(values) ? values : [values]).map(normalizeFolderId).filter(Boolean)));
}
function getWordGroupIds(word = {}) {
    return [...(word.lessonIds || []).map(id => groupKey('lesson', id)),
        ...(word.folderIds || []).map(id => groupKey('folder', id))];
}
function cloneWord(word) { return JSON.parse(JSON.stringify(word)); }
function cloneWords(words = []) { return words.map(cloneWord); }
function setWordGroups(model, id, keys) {
    const groups = keys.map(groupInfo);
    model.setWordLessons(id, groups.filter(item => item.kind === 'lesson').map(item => item.id));
    model.setWordFolders(id, groups.filter(item => item.kind === 'folder').map(item => item.id));
}
function updatePersonalWord(model, id, patch) {
    if (model.getPublicWord(id)) model.updateWordOverride(id, patch);
    else model.updateCustomWord(id, patch);
}
function createPersonalFolder(model, name, parentKey = '', id = `f_${window.crypto.randomUUID()}`) {
    if (parentKey && !Object.hasOwn(getResolvedFolderParents(), parentKey)) {
        throw new Error('上層資料夾已不存在，請重新選擇。');
    }
    const key = groupKey('folder', id);
    model.createUserFolder(id, { name });
    model.setSettings({ folderParents: { ...model.getSettings().folderParents, [key]: parentKey } });
    return key;
}

function clamp01(value) {
    const n = typeof value === 'number' ? value : parseFloat(value);
    if (Number.isNaN(n)) return 0;
    return Math.max(0, Math.min(1, n));
}

function cloneSettings(settings = {}) {
    const hydrated = hydrateSettings(settings);
    return {
        ...hydrated,
        lessonFolderNames: { ...(hydrated.lessonFolderNames || {}) },
        hiddenLessonIds: Array.isArray(hydrated.hiddenLessonIds) ? [...hydrated.hiddenLessonIds] : []
    };
}

function snapshotUserState() { return userWordState ? userWordState.exportState() : { userOverrides: {}, customWords: {}, hiddenWordIds: [], userFolders: {}, settings: {} }; }

function refreshDerivedView() {
    if (!userWordState) return;
    const snapshot = userWordState.exportState();
    state.words = userWordState.deriveEffectiveWords();
    state.hiddenWords = snapshot.hiddenWordIds.map(id => userWordState.getEffectiveWord(id, { includeHidden: true })).filter(Boolean);
    state.settings = cloneSettings(snapshot.settings);
    state.lessonFolderIds = wordData.getPublicLessonIds([...publicCatalog, ...state.words, ...state.hiddenWords])
        .map(id => groupKey('lesson', id));
    state.folderNames = Object.fromEntries(Object.entries(snapshot.userFolders).map(([id, folder]) => [id, folder.name]));
    const personal = Object.keys(snapshot.userFolders).map(id => groupKey('folder', id));
    state.folders = normalizeFolders(personal, state.words, state.settings);
}

function restoreUserState(snapshot) {
    userWordState = wordData.createUserWordState(publicCatalog, snapshot);
    refreshDerivedView();
}

function applyUserData(data) {
    restoreUserState(data.snapshot);
    state.recovery = data.recovery || null;
    clearPracticeSession();
    refreshFolders();
    refreshSearchSuggestionsForCurrentData();
}

function hydrateSettings(saved) {
    const base = {
        ...DEFAULT_SETTINGS,
        lessonFolderNames: {},
        folderParents: {},
        hiddenLessonIds: []
    };
    if (saved && typeof saved === 'object') {
        if (typeof saved.bgmEnabled === 'boolean') base.bgmEnabled = saved.bgmEnabled;
        if (typeof saved.bgmVolume === 'number') base.bgmVolume = clamp01(saved.bgmVolume);
        if (typeof saved.speechVolume === 'number') base.speechVolume = clamp01(saved.speechVolume);
        if (typeof saved.selectedBgmId === 'string') base.selectedBgmId = saved.selectedBgmId;
        if (saved.folderParents && typeof saved.folderParents === 'object' && !Array.isArray(saved.folderParents)) {
            base.folderParents = Object.fromEntries(Object.entries(saved.folderParents).filter(([, parent]) => typeof parent === 'string'));
        }
        if (saved.lessonFolderNames && typeof saved.lessonFolderNames === 'object' && !Array.isArray(saved.lessonFolderNames)) {
            Object.entries(saved.lessonFolderNames).forEach(([lessonId, displayName]) => {
                if (typeof lessonId === 'string' && typeof displayName === 'string' && displayName.trim()) {
                    base.lessonFolderNames[lessonId] = displayName.trim();
                }
            });
        }
        if (Array.isArray(saved.hiddenLessonIds)) {
            base.hiddenLessonIds = Array.from(new Set(saved.hiddenLessonIds.filter(id => typeof id === 'string' && id.trim())));
        }
    }
    return base;
}

function isLessonFolder(folderId) {
    return state.lessonFolderIds.includes(folderId);
}

function getActiveLessonFolderIds(settings = state.settings) {
    const deleted = new Set((settings && settings.hiddenLessonIds) || []);
    return state.lessonFolderIds.filter(folderId => !deleted.has(groupInfo(folderId).id));
}

function getFolderDisplayName(folderId, settings = state.settings) {
    if (folderId === WRONG_FOLDER) return REVIEW_FOLDER_LABEL;
    if (folderId === UNFILED_FOLDER) return UNFILED_FOLDER;
    const group = groupInfo(folderId);
    if (group.kind === 'series') return wordData.PUBLIC_SERIES[folderId] || group.id;
    if (group.kind === 'lesson') return wordData.getPublicLessonName(settings?.lessonFolderNames?.[group.id] || group.id);
    if (group.kind === 'folder') return wordData.getPublicLessonName(state.folderNames[group.id] || group.id);
    return folderId;
}

function getWordSourceFolderIds(word = {}, settings = state.settings) {
    const hiddenLessonIds = new Set((settings && settings.hiddenLessonIds) || []);
    const storedFolderIds = getWordGroupIds(word)
        .filter(folderId => groupInfo(folderId).kind !== 'lesson' || !hiddenLessonIds.has(groupInfo(folderId).id));
    return normalizeFolderIds(storedFolderIds);
}

function getResolvedFolderParents() {
    return state.folderParents;
}

function getFolderPath(key) {
    const path = [];
    for (let cursor = key; cursor; cursor = state.folderParents[cursor]) path.push(cursor);
    return path.reverse();
}

function getFolderPathLabel(key) {
    return getFolderPath(key).map(part => getFolderDisplayName(part)).join(' / ');
}

function validateFolderName(value, exceptFolderId = '', parentKey = '') {
    const name = typeof value === 'string' ? wordData.getPublicLessonName(value.trim()) : '';
    if (!name) return { valid: false, message: '請輸入資料夾名稱。' };
    if (state.categories.includes(name.toUpperCase())) {
        return { valid: false, message: '資料夾名稱不能使用 A–Z 字母索引。' };
    }
    if (name === WRONG_FOLDER || name === REVIEW_FOLDER_LABEL || name === UNFILED_FOLDER) {
        return { valid: false, message: '這是系統保留名稱，請改用其他資料夾名稱。' };
    }
    if (state.folderIds.some(key => key !== exceptFolderId && state.folderParents[key] === parentKey && getFolderDisplayName(key) === name)) {
        return { valid: false, message: '這一層已經有同名的資料夾。' };
    }
    return { valid: true, name };
}

function getCurrentBgmTrack(trackId = state.settings.selectedBgmId) {
    return BGM_TRACKS.find(t => t.id === trackId) || BGM_TRACKS[0] || null;
}

async function loadDefaultWordDatabase() {
    const generation = ++catalogLoadGeneration;
    const response = await fetch(WORD_DATABASE_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error('無法載入公用單字庫，請重試。');
    const catalog = wordData.normalizeCatalog(await response.json());
    if (!catalog.length) throw new Error('公用單字庫是空的，請稍後重試。');
    if (generation !== catalogLoadGeneration) throw new Error('公用單字載入已由新的請求取代。');
    publicCatalog = catalog;
    state.lessonFolderIds = wordData.getPublicLessonIds(catalog).map(id => groupKey('lesson', id));
}

function reportPublicCatalogStatus(status) {
    window.WordKingPublicCatalogStatus = status;
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('wordking-public-catalog-status', { detail: { status } }));
    }
}

function schedulePublicCatalogUpdate() {
    if (!pendingPublicCatalog || publicCatalogUpdateTimer !== null) return;
    publicCatalogUpdateTimer = setTimeout(() => {
        publicCatalogUpdateTimer = null;
        applyPendingPublicCatalog();
    }, 1000);
}

function applyPendingPublicCatalog() {
    if (!pendingPublicCatalog) return false;
    // The download is already durable. Keep this session's questions, drafts,
    // account load and pending writes on their original catalog until safe.
    if (!publicDataReady || !isUserDataReady || !userWordState || isCloudLoading
        || activeCloudWrites > 0 || isSyncing || state.recovery || state.isEditing
        || !state.game.isFinished || getOpenModal() || isSearchComposing) {
        reportPublicCatalogStatus('pending');
        schedulePublicCatalogUpdate();
        return false;
    }
    const catalog = pendingPublicCatalog;
    pendingPublicCatalog = null;
    if (publicCatalogUpdateTimer !== null) clearTimeout(publicCatalogUpdateTimer);
    publicCatalogUpdateTimer = null;
    if (JSON.stringify(catalog) === JSON.stringify(publicCatalog)) {
        reportPublicCatalogStatus('applied');
        return true;
    }
    try {
        // This API checks personal English conflicts before replacing its map.
        // It preserves every sparse override, private folder and custom word.
        userWordState.setPublicCatalog(catalog);
    } catch {
        reportPublicCatalogStatus('conflict');
        return false;
    }
    publicCatalog = catalog;
    refreshDerivedView();
    refreshFolders();
    refreshSearchSuggestionsForCurrentData();
    rerenderVisibleView();
    reportPublicCatalogStatus('applied');
    return true;
}

function receivePublicCatalogUpdate() {
    const raw = window.WordKingPendingPublicCatalog;
    if (!raw) return;
    window.WordKingPendingPublicCatalog = null;
    try {
        const catalog = wordData.normalizeCatalog(raw);
        if (!catalog.length) return;
        pendingPublicCatalog = catalog;
        applyPendingPublicCatalog();
    } catch {
        // Invalid public data never replaces a usable session.
        reportPublicCatalogStatus('invalid');
    }
}

function clearPracticeSession() {
    gameGeneration += 1;
    state.game.mode = '';
    state.game.isFinished = true;
    state.game.currentWords = [];
    state.game.index = 0;
    state.game.wrongWords = new Set();
    state.game.reviewSelection = [];
    state.game.answeredHistory = [];
    state.game.viewingHistoryIndex = null;
    state.game.currentChoiceOptions = [];
    state.game.polysemyQuestion = null;
    state.game.polysemySelected = new Set();
    state.game.currentHadMistake = false;
    state.game.spellingDrafts = {};
}

function resetToDefaultState() {
    restoreUserState({ settings: cloneSettings(DEFAULT_SETTINGS) });
    resetPracticeSelection();
    clearPracticeSession();
    refreshFolders();
}

function splitFolderNameForSeries(folderName) {
    const m = String(folderName).match(/^(\D+)(.*)$/);
    if (!m) return { prefix: folderName, numbers: [] };
    const prefix = m[1].trim();
    const rest = m[2];
    const nums = rest ? rest.match(/\d+/g) : null;
    return { prefix, numbers: nums ? nums.map(n => parseInt(n, 10)) : [] };
}

function compareFoldersBySeries(a, b) {
    if (a === WRONG_FOLDER && b !== WRONG_FOLDER) return 1;
    if (b === WRONG_FOLDER && a !== WRONG_FOLDER) return -1;

    const sa = splitFolderNameForSeries(getFolderDisplayName(a));
    const sb = splitFolderNameForSeries(getFolderDisplayName(b));
    if (sa.prefix !== sb.prefix) return sa.prefix.localeCompare(sb.prefix, 'zh-Hant');

    const len = Math.max(sa.numbers.length, sb.numbers.length);
    for (let i = 0; i < len; i++) {
        const na = sa.numbers[i] ?? 0;
        const nb = sb.numbers[i] ?? 0;
        if (na !== nb) return na - nb;
    }
    return getFolderDisplayName(a).localeCompare(getFolderDisplayName(b), 'zh-Hant');
}

function refreshFolders() {
    const deleted = new Set((state.settings && state.settings.hiddenLessonIds) || []);
    const folderSet = new Set((state.folders || []).filter(folderId =>
        folderId && folderId !== UNFILED_FOLDER && !(groupInfo(folderId).kind === 'lesson' && deleted.has(groupInfo(folderId).id))
    ));
    let hasUnfiledWords = false;
    state.words.forEach(w => {
        const sourceFolderIds = getWordSourceFolderIds(w, state.settings);
        sourceFolderIds.forEach(folderId => folderSet.add(folderId));
        if (!sourceFolderIds.length) hasUnfiledWords = true;
    });
    if (hasUnfiledWords) folderSet.add(UNFILED_FOLDER);
    folderSet.add(WRONG_FOLDER);
    for (const key of Object.keys(wordData.PUBLIC_SERIES)) folderSet.add(key);
    state.folderIds = Array.from(folderSet).sort(compareFoldersBySeries);
    state.folderParents = wordData.getFolderParents(state.folderIds, state.settings.folderParents, key => getFolderDisplayName(key));

    const datalist = document.getElementById('folder-list');
    if (datalist) {
        datalist.replaceChildren();
        state.folderIds.forEach(folderId => {
            const option = document.createElement('option');
            option.value = folderId;
            datalist.appendChild(option);
        });
    }
}

function normalizeFolders(folders, words, settings = state.settings) {
    const folderIds = new Set([WRONG_FOLDER, ...getActiveLessonFolderIds(settings)]);
    (folders || []).forEach(f => {
        const normalizedFolderId = normalizeFolderId(f);
        if (normalizedFolderId) folderIds.add(normalizedFolderId);
    });
    let hasUnfiledWords = false;
    (words || []).forEach(w => {
        const sourceFolderIds = getWordSourceFolderIds(w, settings);
        sourceFolderIds.forEach(folderId => folderIds.add(folderId));
        if (!sourceFolderIds.length) hasUnfiledWords = true;
    });
    const deleted = new Set((settings && settings.hiddenLessonIds) || []);
    deleted.forEach(id => folderIds.delete(groupKey('lesson', id)));
    if (hasUnfiledWords) folderIds.add(UNFILED_FOLDER);
    folderIds.add(WRONG_FOLDER);
    return Array.from(folderIds);
}

function getPersistence() {
    if (offlinePublicMode || browserIsOffline()) throw offlineModeError();
    if (!persistence) persistence = globalThis.WordKingPersistence.createPersistence({
        db, doc, collection, getDoc, getDocs, onSnapshot, runTransaction, deleteField,
        fetch: (...args) => fetch(...args), getCatalog: () => publicCatalog
    });
    return persistence;
}

function acknowledgeCloudRevision(revision) {
    cloudRevision = revision;
    if (pendingRemoteRevision <= cloudRevision) pendingRemoteRevision = 0;
    updateAuthUI(currentUser);
}

async function saveDiffChangesToCloud(previous, next, user = currentUser, options = {}) {
    if (offlinePublicMode || browserIsOffline()) throw offlineModeError();
    const generation = authSessionGeneration;
    assertCurrentUserSession(user, generation);
    activeCloudWrites += 1;
    updateAuthUI(currentUser);
    try {
        const result = await getPersistence().save(previous, next, user, {
            expectedRevision: options.expectedRevision ?? cloudRevision,
            assertCurrent: () => assertCurrentUserSession(user, generation)
        });
        if (isCurrentUserSession(user, generation)) acknowledgeCloudRevision(result.revision);
        return result;
    } finally {
        if (isCurrentUserSession(user, generation)) {
            activeCloudWrites = Math.max(0, activeCloudWrites - 1);
            updateAuthUI(currentUser);
        }
    }
}

async function loadUserDiffData(user, context = {}) {
    if (offlinePublicMode || browserIsOffline()) throw offlineModeError();
    const assertCurrent = () => {
        if (context.sessionGeneration !== undefined) assertCurrentUserSession(user, context.sessionGeneration);
        if (context.loadGeneration !== undefined && context.loadGeneration !== cloudLoadGeneration) {
            const error = new Error('這次載入已由新的同步取代。');
            error.code = 'stale-user-session';
            throw error;
        }
    };
    assertCurrent();
    return getPersistence().load(user, { assertCurrent });
}

function requireLoginForChange() {
    if (offlinePublicMode || browserIsOffline()) {
        alert(SAFE_ERROR_MESSAGES['offline-public-mode']);
        return false;
    }
    if (currentUser && authReady && isUserDataReady && !isCloudLoading) return true;
    if (currentUser) {
        alert('個人資料尚未載入完成，請等待或使用畫面上的「重試載入」。');
        return false;
    }
    alert('請先登入 Google 帳號，才能新增、編輯、管理資料夾、儲存待複習狀態或同步個人資料。');
    return false;
}

function isCloudConsistencyError(error) {
    return error && [
        'cloud-partial-commit',
        'cloud-revision-conflict',
        'cloud-sync-in-progress'
    ].includes(error.code);
}

function getCloudRecoveryMessage(error, reloaded) {
    if (!reloaded) {
        return '雲端狀態可能已變更，但重新載入失敗。請重新整理頁面後再操作。';
    }
    if (error.code === 'cloud-partial-commit') {
        return '部分資料可能已同步，已重新載入雲端狀態。';
    }
    if (error.code === 'cloud-revision-conflict') {
        return '偵測到其他分頁或裝置的更新，已重新載入雲端最新資料。請重新執行剛才的操作。';
    }
    return '另一個分頁或裝置正在同步，已重新載入雲端狀態。請稍後再試。';
}

async function commitUserMutation(mutator, { requireAuth = true, afterRollback = null } = {}) {
    if ((offlinePublicMode || browserIsOffline()) && (requireAuth || currentUser)) {
        alert(SAFE_ERROR_MESSAGES['offline-public-mode']);
        return false;
    }
    if (!authReady || !isUserDataReady || isCloudLoading || activeCloudWrites > 0) {
        alert('資料尚未載入或儲存完成，請稍候再試；載入失敗時請使用「重試載入」。');
        return false;
    }
    if (!currentUser) {
        if (requireAuth) {
            requireLoginForChange();
            return false;
        }
        mutator(userWordState);
        refreshDerivedView();
        refreshFolders();
        refreshSearchSuggestionsForCurrentData();
        return true;
    }

    const previous = snapshotUserState();
    const mutationUser = currentUser;
    const sessionGeneration = authSessionGeneration;
    try {
        mutator(userWordState);
        refreshDerivedView();
        refreshFolders();
        await saveDiffChangesToCloud(previous, snapshotUserState(), mutationUser, {
            expectedRevision: cloudRevision
        });
        if (!isCurrentUserSession(mutationUser, sessionGeneration)) return false;
        refreshSearchSuggestionsForCurrentData();
        return true;
    } catch (err) {
        if (!isCurrentUserSession(mutationUser, sessionGeneration)) return false;
        let reloaded = false;
        if (isCloudConsistencyError(err) && currentUser && currentUser.uid === mutationUser.uid) {
            try {
                reloaded = await loadFromCloud(mutationUser);
            } catch (reloadError) {
                logAppError('reload-after-conflict', reloadError);
            }
        }
        if (!isCurrentUserSession(mutationUser, sessionGeneration)) return false;
        if (!reloaded && isUserDataReady) restoreUserState(previous);
        refreshFolders();
        refreshSearchSuggestionsForCurrentData();
        logAppError('save-user-data', err);
        if (isCloudConsistencyError(err)) {
            alert(getCloudRecoveryMessage(err, reloaded));
        } else {
            alert(publicErrorMessage(err, '資料儲存失敗，請重新載入後再試。'));
        }
        if (typeof afterRollback === 'function') afterRollback();
        rerenderVisibleView();
        if (isUserDataReady) finishAppLoading();
        return false;
    }
}

async function loadFromCloud(user, generation = ++cloudLoadGeneration) {
    const sessionGeneration = authSessionGeneration;
    if (!isCurrentUserSession(user, sessionGeneration)) return false;
    isCloudLoading = true;
    isUserDataReady = false;
    beginAppLoading('正在載入個人修改與設定，請稍等。');
    updateAuthUI(currentUser);
    try {
        const data = await withTimeout(
            loadUserDiffData(user, { sessionGeneration, loadGeneration: generation }),
            USER_LOAD_TIMEOUT_MS,
            '個人資料載入逾時，請確認網路後重試。'
        );
        if (generation !== cloudLoadGeneration || !isCurrentUserSession(user, sessionGeneration)) return false;
        acknowledgeCloudRevision(data.revision);
        applyUserData(data);
        isUserDataReady = true;
        return true;
    } catch (error) {
        if (generation !== cloudLoadGeneration || !isCurrentUserSession(user, sessionGeneration)) return false;
        // Invalidate the request even when its network work completes after a timeout.
        cloudLoadGeneration += 1;
        isCloudLoading = false;
        clearPersonalSessionData();
        failAppLoading('個人資料未能載入，尚未完成同步。' + publicErrorMessage(error, '請確認網路後重試。'));
        updateAuthUI(currentUser);
        throw error;
    } finally {
        if (isCurrentUserSession(user, sessionGeneration) && generation === cloudLoadGeneration) {
            isCloudLoading = false;
            updateAuthUI(currentUser);
        }
    }
}

function stopUserRevisionListener() {
    if (typeof unsubscribeUserRevision === 'function') unsubscribeUserRevision();
    unsubscribeUserRevision = null;
}

function startUserRevisionListener(user) {
    stopUserRevisionListener();
    const generation = authSessionGeneration;
    unsubscribeUserRevision = getPersistence().subscribe(user, observedRevision => {
        if (!isCurrentUserSession(user, generation)) return;
        if (observedRevision > cloudRevision) {
            pendingRemoteRevision = Math.max(pendingRemoteRevision, observedRevision);
            updateAuthUI(currentUser);
        }
    }, error => logAppError('watch-cloud-revision', error));
}

function setupAudioSystem() {
    let audio = document.getElementById('bgm-audio');
    if (!audio) {
        audio = document.createElement('audio');
        audio.id = 'bgm-audio';
        audio.className = 'hidden';
        document.body.appendChild(audio);
    }
    audio.loop = true;
    audio.preload = 'auto';
    const track = getCurrentBgmTrack();
    if (track) audio.src = track.url;
    audio.onerror = () => logAppError('load-background-audio');
    state.audio.bgmElement = audio;
    applyBgmSettingsToElement();
}

function applyBgmSettingsToElement(settings = state.settings) {
    const audio = state.audio && state.audio.bgmElement;
    if (!audio) return;
    if (!isUserDataReady) {
        audio.pause();
        return;
    }
    const track = getCurrentBgmTrack(settings.selectedBgmId);
    if (track && audio.getAttribute('src') !== track.url) audio.src = track.url;
    audio.volume = clamp01(settings.bgmVolume);
    if (settings.bgmEnabled) {
        audio.play().catch(() => {});
    } else {
        audio.pause();
    }
}

function setupBgmAutoplayUnlock() {
    const audio = state.audio && state.audio.bgmElement;
    if (!audio) return;
    const tryPlay = () => {
        if (!isUserDataReady || !state.settings || !state.settings.bgmEnabled) return;
        audio.play().catch(() => {});
        window.removeEventListener('click', tryPlay);
        window.removeEventListener('touchstart', tryPlay);
        window.removeEventListener('keydown', tryPlay);
    };
    window.addEventListener('click', tryPlay);
    window.addEventListener('touchstart', tryPlay);
    window.addEventListener('keydown', tryPlay);
}

function speakWord(text) {
    if (!('speechSynthesis' in window)) {
        alert('此瀏覽器不支援單字發音');
        return;
    }
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.8;
    utterance.volume = clamp01(state.settings.speechVolume);

    const bgmEl = state.audio && state.audio.bgmElement;
    const shouldDuck = bgmEl && !bgmEl.paused && state.settings.bgmEnabled;
    if (shouldDuck) {
        bgmDucking.isDucking = true;
        bgmEl.volume = clamp01(state.settings.bgmVolume * bgmDucking.ratio);
        const restore = () => {
            bgmDucking.isDucking = false;
            bgmEl.volume = clamp01(state.settings.bgmVolume);
            utterance.onend = null;
            utterance.onerror = null;
        };
        utterance.onend = restore;
        utterance.onerror = restore;
    }
    window.speechSynthesis.speak(utterance);
}

function getWordKey(word = {}) {
    return word.id;
}

function wordIsInFolder(word, folderId) {
    if (folderId === WRONG_FOLDER) return !!word.isWrong;
    const sourceFolderIds = getWordSourceFolderIds(word);
    if (folderId === UNFILED_FOLDER) return sourceFolderIds.length === 0;
    return sourceFolderIds.includes(folderId);
}

function setElementVisible(element, visible) {
    if (!element) return;
    element.classList.toggle('hidden', !visible);
    element.hidden = !visible;
    element.toggleAttribute('hidden', !visible);
    element.toggleAttribute('inert', !visible);
    element.setAttribute('aria-hidden', String(!visible));
    if ('inert' in element) element.inert = !visible;
}

function isCurrentUserSession(user, generation) {
    return generation === authSessionGeneration && (currentUser?.uid || null) === (user?.uid || null);
}

function assertCurrentUserSession(user, generation) {
    if (isCurrentUserSession(user, generation)) return;
    const error = new Error('登入帳號已變更，已取消舊帳號的操作。');
    error.code = 'stale-user-session';
    throw error;
}

function clearPersonalSessionData() {
    draftWordFolders = [];
    isUserDataReady = false;
    userWordState = null;
    state.recovery = null;
    state.words = [];
    state.hiddenWords = [];
    state.folders = [];
    state.folderNames = {};
    state.folderParents = {};
    state.currentLibraryFolder = '';
    state.settings = cloneSettings(DEFAULT_SETTINGS);
    state.folderIds = [];
    resetPracticeSelection();
    clearPracticeSession();
    state.isEditing = false;
    state.editingWordIndex = -1;
    state.targetFolderAction = '';
    state.pendingDeleteType = null;
    isSearchComposing = false;
    closeSearchSuggestions({ clearResults: true });
    if (state.audio.bgmElement) state.audio.bgmElement.pause();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    document.querySelectorAll('[role="dialog"]').forEach(modal => {
        delete modal.dataset.busy;
        delete modal.dataset.parent;
        setElementVisible(modal, false);
        modal.querySelectorAll('input, textarea').forEach(input => {
            if (input.type === 'checkbox' || input.type === 'radio') input.checked = false;
            else input.value = '';
        });
    });
    ['search-input', 'spelling-input', 'result-new-folder-name'].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.value = '';
    });
    const practiceSelectAll = document.getElementById('practice-select-all');
    if (practiceSelectAll) {
        practiceSelectAll.checked = false;
        practiceSelectAll.indeterminate = false;
        practiceSelectAll.disabled = true;
        practiceSelectAll.setAttribute('aria-checked', 'false');
    }
    ['category-grid', 'words-container', 'library-breadcrumb', 'library-heading', 'library-word-cards', 'library-letter-grid',
        'move-folder-parent', 'new-folder-location', 'folder-list', 'practice-scope', 'practice-breadcrumb', 'practice-folder-heading', 'practice-folder-summary', 'practice-select-all-label', 'practice-words-heading', 'practice-word-selection', 'selection-count', 'practice-exclusion-count', 'spelling-definition-area',
        'spelling-hint', 'spelling-feedback', 'spelling-review-answer', 'choice-feedback',
        'choice-options', 'choice-question', 'polysemy-question-type', 'polysemy-practice-summary', 'result-skipped-items', 'result-correct-items', 'result-stat', 'result-correct-stat', 'result-selection-summary', 'result-folder-select',
        'action-folder-name', 'confirm-title', 'confirm-desc', 'folder-selection-container',
        'word-folder-feedback', 'personal-word-actions'].forEach(id => {
        document.getElementById(id)?.replaceChildren();
    });
    const listTitle = document.getElementById('list-title');
    if (listTitle) {
        listTitle.textContent = '單字';
        delete listTitle.dataset.folderId;
    }
    document.querySelectorAll('main > div').forEach(view => setElementVisible(view, false));
}

function setAppContentBlocked(blocked) {
    document.querySelectorAll('body > nav, body > main, body > [role="dialog"]').forEach(element => {
        element.toggleAttribute('inert', blocked || element.hidden);
        if ('inert' in element) element.inert = blocked || element.hidden;
    });
}

function beginAppLoading(message) {
    const loading = document.getElementById('app-loading');
    const title = document.getElementById('app-loading-title');
    document.body.setAttribute('aria-busy', 'true');
    setAppContentBlocked(true);
    if (loading) {
        loading.hidden = false;
        loading.classList.remove('is-ready', 'is-error');
        loading.setAttribute('role', 'status');
        loading.setAttribute('aria-hidden', 'false');
    }
    if (title) title.textContent = '單字王載入中';
    const retry = document.getElementById('app-loading-retry');
    if (retry) retry.hidden = true;
    const offline = document.getElementById('app-loading-offline');
    if (offline) offline.hidden = true;
    updateAppLoading(message);
}

function updateAppLoading(message) {
    const loadingMessage = document.getElementById('app-loading-message');
    if (loadingMessage) loadingMessage.textContent = message;
}

function finishAppLoading() {
    // A PWA sync can finish before the initial catalog/auth bootstrap. Consume
    // its snapshot only after those older loads have settled.
    receivePublicCatalogUpdate();
    applyPendingPublicCatalog();
    const loading = document.getElementById('app-loading');
    document.body.setAttribute('aria-busy', 'false');
    setAppContentBlocked(false);
    if (!loading) return;
    loading.classList.add('is-ready');
    loading.setAttribute('aria-hidden', 'true');
    // Keep the overlay available for account changes and retryable sync failures.
    loading.hidden = true;
}

function failAppLoading(message) {
    const loading = document.getElementById('app-loading');
    const title = document.getElementById('app-loading-title');
    document.body.setAttribute('aria-busy', 'false');
    setAppContentBlocked(true);
    if (!loading) {
        const fallback = document.createElement('main');
        fallback.className = 'p-6 text-center text-red-600 font-bold';
        fallback.textContent = message;
        document.body.replaceChildren(fallback);
        return;
    }
    loading.classList.add('is-error');
    loading.classList.remove('is-ready');
    loading.hidden = false;
    loading.setAttribute('aria-hidden', 'false');
    loading.setAttribute('role', 'alert');
    if (title) title.textContent = '載入失敗';
    updateAppLoading(message);
    const retry = document.getElementById('app-loading-retry');
    if (retry) retry.hidden = false;
    const offline = document.getElementById('app-loading-offline');
    if (offline) offline.hidden = !publicDataReady || offlinePublicMode;
}

function getFocusableElements(container) {
    return Array.from(container.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
    )).filter(element => !element.hidden && element.getClientRects().length > 0);
}

function openModal(modalOrId, initialFocusSelector = '') {
    const modal = typeof modalOrId === 'string' ? document.getElementById(modalOrId) : modalOrId;
    if (!modal) return;
    const trigger = document.activeElement;
    if (trigger && trigger !== document.body && !modal.contains(trigger)) {
        modalReturnFocus.set(modal, trigger);
    }
    setElementVisible(modal, true);
    requestAnimationFrame(() => {
        const preferred = initialFocusSelector ? modal.querySelector(initialFocusSelector) : null;
        const target = preferred || getFocusableElements(modal)[0];
        if (target) target.focus();
    });
}

function closeModal(modalOrId, { restoreFocus = true } = {}) {
    const modal = typeof modalOrId === 'string' ? document.getElementById(modalOrId) : modalOrId;
    if (!modal || modal.dataset.busy === 'true') return false;
    setElementVisible(modal, false);
    if (restoreFocus) {
        const trigger = modalReturnFocus.get(modal);
        if (trigger && trigger.isConnected && typeof trigger.focus === 'function') {
            requestAnimationFrame(() => trigger.focus());
        }
    }
    modalReturnFocus.delete(modal);
    return true;
}

function closeRenameModal() {
    closeModal('rename-modal');
}

function closeConfirmModal() {
    if (!closeModal('confirm-modal')) return;
    state.pendingDeleteType = null;
}

function closeNewFolderModal() {
    closeModal('new-folder-modal');
}

function getOpenModal() {
    return Array.from(document.querySelectorAll('[role="dialog"]'))
        .reverse()
        .find(modal => !modal.hidden && !modal.classList.contains('hidden')) || null;
}

function requestCloseModal(modal) {
    if (!modal || modal.dataset.busy === 'true') return;
    if (modal.id === 'add-modal') closeAddModal();
    else if (modal.id === 'folder-action-modal') closeActionModal();
    else if (modal.id === 'rename-modal') closeRenameModal();
    else if (modal.id === 'confirm-modal') closeConfirmModal();
    else if (modal.id === 'new-folder-modal') closeNewFolderModal();
    else if (modal.id === 'settings-modal') void closeSettingsModal();
}

function handleModalKeydown(event) {
    const modal = getOpenModal();
    if (!modal) return;
    if (event.key === 'Escape') {
        event.preventDefault();
        requestCloseModal(modal);
        return;
    }
    if (event.key !== 'Tab') return;
    const focusable = getFocusableElements(modal);
    if (!focusable.length) {
        event.preventDefault();
        modal.focus();
        return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!modal.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

function initializeModalAccessibility() {
    document.querySelectorAll('[id$="-modal"]').forEach(modal => {
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.tabIndex = -1;
        if (modal.classList.contains('hidden')) setElementVisible(modal, false);
    });
    document.addEventListener('keydown', handleModalKeydown);
}

function writeNavigationHistory(viewId, folderKey = '', replace = false) {
    try {
        const url = new URL(window.location);
        url.searchParams.set('page', viewId);
        if (viewId === 'library' && folderKey) url.searchParams.set('folder', folderKey);
        else url.searchParams.delete('folder');
        history[replace ? 'replaceState' : 'pushState']({ viewId, folderKey }, '', url);
    } catch (error) {
        logAppError('update-navigation', error);
    }
}

function navigateTo(viewId) {
    if (viewId === 'library') return openLibraryFolder('');
    showView(viewId);
    writeNavigationHistory(viewId);
}

window.onpopstate = event => {
    const url = new URL(window.location);
    const viewId =
        (event.state && event.state.viewId) ||
        url.searchParams.get('page') ||
        'home';
    if (viewId === 'library') {
        openLibraryFolder(event.state?.folderKey ?? url.searchParams.get('folder') ?? '', { pushHistory: false });
    } else {
        showView(document.getElementById(`view-${viewId}`) ? viewId : 'home');
    }
};

function showView(viewId) {
    document.querySelectorAll('main > div').forEach(div => setElementVisible(div, false));
    const target = document.getElementById(`view-${viewId}`);
    if (target) setElementVisible(target, true);

    if (viewId === 'library') renderLibrary();
    if (viewId === 'practice') renderPracticeOptions();
    window.scrollTo(0, 0);

    if (viewId !== 'library') {
        state.isEditing = false;
        updateEditUI();
    }

    const titleMap = {
        home: '單字王 - 首頁',
        library: '單字王 - 單字庫',
        practice: '單字王 - 練習區',
        'word-list': '單字王 - 單字列表'
    };
    document.title = titleMap[viewId] || '單字王 - 核心系統';
}

function findWordCardById(cards, wordId) {
    return Array.from(cards || []).find(card => card.dataset.wordId === wordId) || null;
}

function normalizeSearchQuery(query) {
    return String(query ?? '').trim().normalize('NFKC');
}

function normalizeEnglishSearchText(text) {
    return String(text ?? '').normalize('NFKC').toLocaleLowerCase('en');
}

function isChineseSearchQuery(query) {
    return /\p{Script=Han}/u.test(String(query ?? ''));
}

function findOrderedMatchIndexes(text, query) {
    const textChars = Array.from(String(text ?? '').normalize('NFKC'));
    const queryChars = Array.from(String(query ?? '').normalize('NFKC'));
    if (!queryChars.length) return null;

    const indexes = [];
    let searchFrom = 0;
    for (const queryChar of queryChars) {
        let matchedIndex = -1;
        for (let index = searchFrom; index < textChars.length; index += 1) {
            if (textChars[index] === queryChar) {
                matchedIndex = index;
                break;
            }
        }
        if (matchedIndex === -1) return null;
        indexes.push(matchedIndex);
        searchFrom = matchedIndex + 1;
    }
    return indexes;
}

function getChineseMatchScore(text, query, indexes) {
    const normalizedText = String(text ?? '').normalize('NFKC');
    const normalizedQuery = String(query ?? '').normalize('NFKC');
    const totalGap = indexes.reduce((sum, index, position) => {
        if (position === 0) return sum;
        return sum + index - indexes[position - 1] - 1;
    }, 0);
    return {
        exact: normalizedText === normalizedQuery ? 0 : 1,
        contiguous: normalizedText.includes(normalizedQuery) ? 0 : 1,
        startIndex: indexes[0] ?? Number.MAX_SAFE_INTEGER,
        totalGap,
        length: Array.from(normalizedText).length
    };
}

function compareSearchText(a, b, locale) {
    return String(a ?? '').localeCompare(String(b ?? ''), locale, {
        sensitivity: 'base',
        numeric: true
    });
}

function compareEnglishSearchCandidates(a, b) {
    return compareSearchText(a.word.english, b.word.english, 'en') ||
        compareSearchText(meaningSearchText(a.word), meaningSearchText(b.word), 'zh-Hant') ||
        compareSearchText(a.folderName, b.folderName, 'zh-Hant') ||
        compareSearchText(a.key, b.key, 'en');
}

function compareChineseSearchCandidates(a, b) {
    const scoreFields = ['exact', 'contiguous', 'startIndex', 'totalGap', 'length'];
    for (const field of scoreFields) {
        const difference = a.chineseScore[field] - b.chineseScore[field];
        if (difference) return difference;
    }
    return compareSearchText(meaningSearchText(a.word), meaningSearchText(b.word), 'zh-Hant') ||
        compareSearchText(a.word.english, b.word.english, 'en') ||
        compareSearchText(a.folderName, b.folderName, 'zh-Hant') ||
        compareSearchText(a.key, b.key, 'en');
}

function findSearchMatches(query, words = state.words) {
    const normalizedQuery = normalizeSearchQuery(query);
    if (!normalizedQuery) return [];
    const chineseQuery = isChineseSearchQuery(normalizedQuery);
    const normalizedEnglishQuery = normalizeEnglishSearchText(normalizedQuery);
    const matches = [];
    const matchedKeys = new Set();
    const sourceFolderIdsByEnglish = new Map();

    (words || []).forEach(word => {
        const normalizedEnglish = normalizeEnglishSearchText(word.english);
        if (!normalizedEnglish) return;
        const sourceFolderIds = sourceFolderIdsByEnglish.get(normalizedEnglish) || [];
        getWordSourceFolderIds(word).forEach(folderId => {
            if (!sourceFolderIds.includes(folderId)) sourceFolderIds.push(folderId);
        });
        sourceFolderIdsByEnglish.set(normalizedEnglish, sourceFolderIds);
    });

    (words || []).forEach(word => {
        const key = getWordKey(word);
        if (matchedKeys.has(key)) return;

        let englishMatchStart = -1;
        let englishMatchLength = 0;
        let chineseMatchIndexes = null;
        let chineseScore = null;
        const normalizedEnglish = normalizeEnglishSearchText(word.english);
        const matchIndex = normalizedEnglish.indexOf(normalizedEnglishQuery);
        if (matchIndex !== -1) {
            englishMatchStart = Array.from(normalizedEnglish.slice(0, matchIndex)).length;
            englishMatchLength = Array.from(normalizedEnglishQuery).length;
        }

        if (chineseQuery) {
            chineseMatchIndexes = findOrderedMatchIndexes(meaningSearchText(word), normalizedQuery);
            if (!chineseMatchIndexes && englishMatchStart === -1) return;
            chineseScore = chineseMatchIndexes
                ? getChineseMatchScore(meaningSearchText(word), normalizedQuery, chineseMatchIndexes)
                : {
                    exact: 2,
                    contiguous: 2,
                    startIndex: Number.MAX_SAFE_INTEGER,
                    totalGap: Number.MAX_SAFE_INTEGER,
                    length: Number.MAX_SAFE_INTEGER
                };
        } else {
            if (englishMatchStart === -1) return;
        }

        const sourceFolderIds = sourceFolderIdsByEnglish.get(normalizedEnglish) || getWordSourceFolderIds(word);
        const folderId = getWordSourceFolderIds(word)[0] || UNFILED_FOLDER;
        const folderName = sourceFolderIds.length
            ? sourceFolderIds
            .map(sourceFolderId => getFolderDisplayName(sourceFolderId))
                .join(', ')
            : UNFILED_FOLDER;
        matches.push({
            key,
            word,
            folderId,
            folderName,
            englishMatchStart,
            englishMatchLength,
            chineseMatchIndexes,
            chineseScore
        });
        matchedKeys.add(key);
    });

    matches.sort(chineseQuery ? compareChineseSearchCandidates : compareEnglishSearchCandidates);
    return matches;
}

function findLibrarySearchMatches(query) {
    const term = normalizeEnglishSearchText(normalizeSearchQuery(query));
    if (!term) return [];
    const folders = [];
    for (const folderId of state.folderIds) {
        const name = getFolderDisplayName(folderId);
        const label = normalizeEnglishSearchText(name);
        const start = label.indexOf(term);
        if (start < 0) continue;
        folders.push({
            folderId, name,
            path: getFolderPathLabel(folderId),
            rank: label === term ? 0 : start === 0 ? 1 : 2
        });
    }
    folders.sort((a, b) => a.rank - b.rank ||
        compareSearchText(a.name, b.name, 'zh-Hant') || compareSearchText(a.path, b.path, 'zh-Hant') ||
        compareSearchText(a.folderId, b.folderId, 'en'));
    const exactWords = [];
    const otherWords = [];
    for (const match of findSearchMatches(query)) {
        const bucket = normalizeEnglishSearchText(match.word.english) === term ? exactWords : otherWords;
        bucket.push(match);
    }
    const matches = [...exactWords, ...folders.filter(folder => folder.rank === 0)];
    const partialFolders = folders.filter(folder => folder.rank !== 0);
    for (let i = 0; i < Math.max(otherWords.length, partialFolders.length); i++) {
        if (otherWords[i]) matches.push(otherWords[i]);
        if (partialFolders[i]) matches.push(partialFolders[i]);
    }
    return matches;
}

function appendHighlightedSubstring(container, originalText, matchStart, matchLength) {
    const chars = Array.from(String(originalText ?? ''));
    if (matchStart < 0 || matchLength <= 0 || matchStart >= chars.length) {
        container.appendChild(document.createTextNode(chars.join('')));
        return;
    }
    const before = chars.slice(0, matchStart).join('');
    const matched = chars.slice(matchStart, matchStart + matchLength).join('');
    const after = chars.slice(matchStart + matchLength).join('');
    if (before) container.appendChild(document.createTextNode(before));
    const mark = document.createElement('mark');
    mark.className = 'rounded bg-yellow-200 px-0.5 text-inherit';
    mark.textContent = matched;
    container.appendChild(mark);
    if (after) container.appendChild(document.createTextNode(after));
}

function appendHighlightedIndexes(container, text, matchedIndexes) {
    const chars = Array.from(String(text ?? ''));
    const matchedSet = new Set(matchedIndexes || []);
    chars.forEach((char, index) => {
        if (!matchedSet.has(index)) {
            container.appendChild(document.createTextNode(char));
            return;
        }
        const mark = document.createElement('mark');
        mark.className = 'rounded bg-yellow-200 px-0.5 text-inherit';
        mark.textContent = char;
        container.appendChild(mark);
    });
}

function getSearchSuggestionElements() {
    return {
        control: document.getElementById('search-control'),
        input: document.getElementById('search-input'),
        listbox: document.getElementById('search-suggestions')
    };
}

function positionSearchSuggestions() {
    const { control, input, listbox } = getSearchSuggestionElements();
    if (!control || !input || !listbox || typeof control.getBoundingClientRect !== 'function') return;
    const controlRect = control.getBoundingClientRect();
    const inputRect = input.getBoundingClientRect();
    const viewportWidth = document.documentElement?.clientWidth || window.innerWidth || inputRect.right;
    const viewportPadding = 8;
    const availableWidth = Math.max(0, viewportWidth - viewportPadding * 2);
    const desiredWidth = Math.min(availableWidth, Math.max(inputRect.width, 352));
    const absoluteLeft = Math.min(
        Math.max(inputRect.left, viewportPadding),
        Math.max(viewportPadding, viewportWidth - viewportPadding - desiredWidth)
    );
    listbox.style.width = `${desiredWidth}px`;
    listbox.style.left = `${absoluteLeft - controlRect.left}px`;
    listbox.style.right = 'auto';
    listbox.style.maxHeight = `${SEARCH_SUGGESTION_VISIBLE_COUNT * SEARCH_SUGGESTION_ROW_HEIGHT}px`;
    listbox.style.overflowY = 'auto';
}

function closeSearchSuggestions({ clearResults = false } = {}) {
    const { input, listbox } = getSearchSuggestionElements();
    activeSearchSuggestionIndex = -1;
    if (input) {
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
    }
    if (listbox) {
        setElementVisible(listbox, false);
        listbox.scrollTop = 0;
        if (clearResults) listbox.replaceChildren();
    }
    if (clearResults) searchSuggestions = [];
}

function scrollSearchSuggestionIntoView(option, listbox) {
    if (!option || !listbox) return;
    const optionTop = option.offsetTop;
    const optionBottom = optionTop + option.offsetHeight;
    const visibleTop = listbox.scrollTop;
    const visibleBottom = visibleTop + listbox.clientHeight;
    if (optionTop < visibleTop) listbox.scrollTop = optionTop;
    else if (optionBottom > visibleBottom) listbox.scrollTop = optionBottom - listbox.clientHeight;
}

function updateActiveSearchSuggestion(index, { scroll = true } = {}) {
    const { input, listbox } = getSearchSuggestionElements();
    if (!input || !listbox || !searchSuggestions.length) {
        activeSearchSuggestionIndex = -1;
        if (input) input.removeAttribute('aria-activedescendant');
        return;
    }
    activeSearchSuggestionIndex = Math.max(0, Math.min(index, searchSuggestions.length - 1));
    const options = Array.from(listbox.querySelectorAll('[role="option"]'));
    options.forEach((option, optionIndex) => {
        option.setAttribute('aria-selected', String(optionIndex === activeSearchSuggestionIndex));
    });
    const activeOption = options[activeSearchSuggestionIndex];
    if (!activeOption) return;
    input.setAttribute('aria-activedescendant', activeOption.id);
    if (scroll) scrollSearchSuggestionIntoView(activeOption, listbox);
}

function navigateToWord(word) {
    if (!word) return false;
    closeSearchSuggestions({ clearResults: true });
    const targetFolderId = getWordSourceFolderIds(word)[0] || UNFILED_FOLDER;
    if (!openLibraryFolder(targetFolderId)) return false;
    const visibleCards = document.querySelectorAll('main > div:not([hidden]) .word-card');
    const targetCard = findWordCardById(visibleCards, getWordKey(word));
    if (targetCard) {
        targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetCard.classList.add('highlight-card');
        setTimeout(() => targetCard.classList.remove('highlight-card'), 1500);
    }
    return true;
}

function openSearchMatch(candidate) {
    if (!candidate) return false;
    if (candidate.word) return navigateToWord(state.words.find(word => getWordKey(word) === candidate.key));
    closeSearchSuggestions({ clearResults: true });
    return state.folderIds.includes(candidate.folderId) && openLibraryFolder(candidate.folderId);
}

function selectSearchSuggestion(index) {
    return openSearchMatch(searchSuggestions[index]);
}

function createSearchSuggestionOption(candidate, index, renderId) {
    const option = document.createElement('button');
    option.type = 'button';
    option.id = `search-suggestion-${renderId}-${index}`;
    option.className = 'search-suggestion-option flex w-full items-center gap-3 border-b border-gray-100 px-3 py-2 text-left last:border-b-0 hover:bg-indigo-50 focus:outline-none';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    option.dataset.searchSuggestionIndex = String(index);
    option.addEventListener('mouseenter', () => updateActiveSearchSuggestion(index, { scroll: false }));
    option.addEventListener('click', () => {
        if (searchSuggestions[index] === candidate) selectSearchSuggestion(index);
    });

    const textWrap = document.createElement('span');
    textWrap.className = 'min-w-0 flex-1';
    if (!candidate.word) {
        const name = document.createElement('span');
        name.className = 'block break-all text-sm font-bold text-gray-900';
        name.textContent = candidate.name;
        const path = document.createElement('span');
        path.className = 'block break-all text-xs text-gray-600';
        path.textContent = candidate.path;
        const kind = document.createElement('span');
        kind.className = 'flex-none text-xs text-indigo-600';
        kind.textContent = ({ series: '系列', lesson: '課程', folder: '個人資料夾' })[groupInfo(candidate.folderId).kind] || '資料夾';
        textWrap.append(name, path);
        option.style.height = 'auto';
        option.append(textWrap, kind);
        return option;
    }
    const english = document.createElement('span');
    english.className = 'block truncate text-sm font-bold text-gray-900';
    if (candidate.englishMatchStart >= 0) {
        appendHighlightedSubstring(
            english,
            candidate.word.english,
            candidate.englishMatchStart,
            candidate.englishMatchLength
        );
    } else {
        english.textContent = candidate.word.english || '';
    }
    const meaning = document.createElement('span');
    meaning.className = 'block truncate text-xs text-gray-600';
    if (candidate.chineseMatchIndexes) {
        appendHighlightedIndexes(meaning, meaningSearchText(candidate.word), candidate.chineseMatchIndexes);
    } else {
        meaning.textContent = meaningSearchText(candidate.word) || '';
    }
    textWrap.append(english, meaning);

    const folder = document.createElement('span');
    folder.className = 'flex-none text-xs text-gray-400';
    folder.style.maxWidth = '52%';
    folder.style.overflowWrap = 'anywhere';
    folder.style.textAlign = 'right';
    folder.style.lineHeight = '1.25';
    folder.textContent = candidate.folderName;
    folder.title = candidate.folderName;
    option.append(textWrap, folder);
    return option;
}

function updateSearchSuggestions() {
    if (isSearchComposing) return;
    const { input, listbox } = getSearchSuggestionElements();
    if (!input || !listbox) return;
    const query = normalizeSearchQuery(input.value);
    if (!query || (!state.words.length && !state.folderIds.length)) {
        closeSearchSuggestions({ clearResults: true });
        return;
    }

    const allMatches = findLibrarySearchMatches(query);
    let wordCount = 0;
    let folderCount = 0;
    searchSuggestions = allMatches.filter(match => {
        if (match.word) return ++wordCount <= MAX_SEARCH_SUGGESTIONS;
        folderCount++;
        // Typing more cannot distinguish identical names under different parents.
        return match.rank === 0 || folderCount <= MAX_SEARCH_SUGGESTIONS;
    });
    activeSearchSuggestionIndex = -1;
    searchSuggestionRenderId += 1;
    listbox.replaceChildren();
    listbox.scrollTop = 0;

    if (!searchSuggestions.length) {
        const empty = document.createElement('div');
        empty.className = 'px-4 py-4 text-center text-sm text-gray-500';
        empty.setAttribute('role', 'status');
        empty.textContent = '找不到符合的單字或資料夾';
        listbox.appendChild(empty);
    } else {
        searchSuggestions.forEach((candidate, index) => {
            listbox.appendChild(createSearchSuggestionOption(candidate, index, searchSuggestionRenderId));
        });
        if (allMatches.length > searchSuggestions.length) {
            const more = document.createElement('div');
            more.className = 'border-t border-gray-100 px-3 py-2 text-center text-xs text-gray-500';
            more.setAttribute('role', 'status');
            more.textContent = '另有更多符合結果，請繼續輸入以縮小範圍';
            listbox.appendChild(more);
        }
    }

    positionSearchSuggestions();
    setElementVisible(listbox, true);
    input.setAttribute('aria-expanded', 'true');
    input.removeAttribute('aria-activedescendant');
}

function refreshSearchSuggestionsForCurrentData() {
    const { input } = getSearchSuggestionElements();
    if (!input || !normalizeSearchQuery(input.value)) {
        closeSearchSuggestions({ clearResults: true });
        return;
    }
    updateSearchSuggestions();
}

function handleSearchInput() {
    if (!isSearchComposing) updateSearchSuggestions();
}

function handleSearchFocus() {
    const { input } = getSearchSuggestionElements();
    if (input && normalizeSearchQuery(input.value)) updateSearchSuggestions();
}

function handleSearchCompositionStart() {
    isSearchComposing = true;
}

function handleSearchCompositionEnd() {
    isSearchComposing = false;
    updateSearchSuggestions();
}

function handleSearchOutsidePointerDown(event) {
    const { control } = getSearchSuggestionElements();
    if (control && !control.contains(event.target)) closeSearchSuggestions();
}

function handleSearchKeydown(event) {
    if (isSearchComposing || event.isComposing) return;
    const { input, listbox } = getSearchSuggestionElements();
    if (!input || !listbox) return;
    const isOpen = !listbox.hidden && !listbox.classList.contains('hidden');

    if (event.key === 'Escape') {
        if (isOpen) event.preventDefault();
        closeSearchSuggestions();
        return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!isOpen) updateSearchSuggestions();
        if (!searchSuggestions.length) return;
        event.preventDefault();
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        const nextIndex = activeSearchSuggestionIndex === -1
            ? (direction > 0 ? 0 : searchSuggestions.length - 1)
            : activeSearchSuggestionIndex + direction;
        updateActiveSearchSuggestion(nextIndex);
        return;
    }
    if (event.key === 'Enter') {
        if (isOpen && searchSuggestions.length) {
            event.preventDefault();
            selectSearchSuggestion(activeSearchSuggestionIndex >= 0 ? activeSearchSuggestionIndex : 0);
            return;
        }
        searchWord();
    }
}

function searchWord() {
    const input = document.getElementById('search-input');
    const query = normalizeSearchQuery(input?.value);
    if (!query) {
        closeSearchSuggestions({ clearResults: true });
        return false;
    }
    const candidate = findLibrarySearchMatches(query)[0];
    if (!candidate) {
        alert('找不到符合的單字或資料夾。');
        return false;
    }
    return openSearchMatch(candidate);
}

function toggleEditMode() {
    state.isEditing = !state.isEditing;
    updateEditUI();
    renderLibrary();
}

function updateEditUI() {
    const hint = document.getElementById('edit-hint');
    const btn = document.getElementById('btn-edit-folders');
    if (!hint || !btn) return;
    if (state.isEditing) {
        setElementVisible(hint, true);
        btn.classList.replace('bg-orange-500', 'bg-gray-500');
        btn.innerText = '完成編輯';
    } else {
        setElementVisible(hint, false);
        btn.classList.replace('bg-gray-500', 'bg-orange-500');
        btn.innerText = '管理資料夾';
    }
}

function openNewFolderModal() {
    if (!requireLoginForChange()) return;
    const parent = state.currentLibraryFolder || '';
    document.getElementById('new-folder-modal').dataset.parent = parent;
    document.getElementById('new-folder-location').textContent = `位置：${libraryPathLabel(parent)}`;
    document.getElementById('input-new-folder-name').value = '';
    openModal('new-folder-modal', '#input-new-folder-name');
}

async function confirmNewFolder() {
    if (!requireLoginForChange()) return;
    const parent = document.getElementById('new-folder-modal').dataset.parent || '';
    if (parent && !state.folderIds.includes(parent)) {
        alert('上層資料夾已不存在，請重新選擇位置。');
        return;
    }
    const validation = validateFolderName(document.getElementById('input-new-folder-name').value, '', parent);
    if (!validation.valid) {
        alert(validation.message);
        return;
    }
    const name = validation.name;

    const ok = await commitUserMutation(model => createPersonalFolder(model, name, parent));
    if (!ok) return;

    closeModal('new-folder-modal');
    renderLibrary();
}

function openLibraryFolder(key = '', { pushHistory = true } = {}) {
    refreshFolders();
    const virtual = state.categories.includes(key) || key === WRONG_FOLDER || key === UNFILED_FOLDER;
    const exists = !key || state.folderIds.includes(key) || state.categories.includes(key);
    if (virtual && exists) {
        state.currentLibraryFolder = '';
        renderWordList(key);
    } else {
        state.currentLibraryFolder = exists ? key : '';
        showView('library');
    }
    if (pushHistory || !exists) writeNavigationHistory('library', exists ? key : '', !exists);
    return exists;
}

function libraryPathLabel(key) {
    return key ? `單字庫 / ${getFolderPathLabel(key)}` : '單字庫';
}

function canManageFolder(key) {
    return state.folderIds.includes(key) && ['folder', 'lesson'].includes(groupInfo(key).kind);
}

function openActionModal(folderName) {
    if (!canManageFolder(folderName) || !requireLoginForChange()) return;
    state.targetFolderAction = folderName;
    document.getElementById('action-folder-name').innerText = getFolderDisplayName(folderName);
    const select = document.getElementById('move-folder-parent');
    const parents = getResolvedFolderParents();
    const targets = state.folderIds.filter(key => wordData.canMoveFolder(folderName, key, parents));
    select.replaceChildren(new Option('單字庫（最上層）', ''));
    targets.sort((a, b) => libraryPathLabel(a).localeCompare(libraryPathLabel(b), 'zh-Hant', {numeric:true}));
    targets.forEach(key => select.appendChild(new Option(libraryPathLabel(key), key)));
    select.value = parents[folderName] || '';
    openModal('folder-action-modal');
}

async function moveLibraryFolder() {
    if (!requireLoginForChange()) return;
    const key = state.targetFolderAction;
    const parent = document.getElementById('move-folder-parent').value;
    const parents = getResolvedFolderParents();
    if (!canManageFolder(key) || !wordData.canMoveFolder(key, parent, parents)) {
        alert('這個位置已無法移入，請重新選擇資料夾。');
        return;
    }
    if ((parents[key] || '') !== parent) {
        const validation = validateFolderName(getFolderDisplayName(key), key, parent);
        if (!validation.valid) { alert(validation.message); return; }
        const ok = await commitUserMutation(model =>
            model.setSettings({folderParents: {...state.settings.folderParents, [key]: parent}}));
        if (!ok) return;
        renderLibrary();
    }
    closeActionModal();
    state.targetFolderAction = '';
}

function closeActionModal(options = {}) {
    closeModal('folder-action-modal', options);
}

function prepareRenameFolder() {
    if (!requireLoginForChange()) return;
    const actionModal = document.getElementById('folder-action-modal');
    const originalTrigger = actionModal ? modalReturnFocus.get(actionModal) : null;
    closeActionModal({ restoreFocus: false });
    document.getElementById('input-rename-folder').value = getFolderDisplayName(state.targetFolderAction);
    openModal('rename-modal', '#input-rename-folder');
    if (originalTrigger) modalReturnFocus.set(document.getElementById('rename-modal'), originalTrigger);
}

async function executeRename() {
    if (!requireLoginForChange()) return;
    const oldName = state.targetFolderAction;
    if (!canManageFolder(oldName)) return;
    const newName = document.getElementById('input-rename-folder').value.trim();

    if (newName === getFolderDisplayName(oldName)) {
        closeModal('rename-modal');
        state.targetFolderAction = '';
        return;
    }
    const validation = validateFolderName(newName, oldName, getResolvedFolderParents()[oldName] || '');
    if (!validation.valid) {
        alert(validation.message);
        return;
    }
    const validatedName = validation.name;

    const isDefaultLesson = isLessonFolder(oldName);
    const ok = await commitUserMutation(model => {
        const group = groupInfo(oldName);
        if (isDefaultLesson) {
            model.setSettings({ lessonFolderNames: { ...state.settings.lessonFolderNames, [group.id]: validatedName } });
        } else {
            model.setFolder(group.id, { name: validatedName });
            // A legacy private folder can inherit its series from its old name.
            // Remember its location when renaming it.
            if (!Object.hasOwn(state.settings.folderParents, oldName)) {
                model.setSettings({folderParents: {...state.settings.folderParents, [oldName]: getResolvedFolderParents()[oldName] || ''}});
            }
        }
    });
    if (!ok) return;
    renderLibrary();
    closeModal('rename-modal');
    state.targetFolderAction = '';
}

function getFolderDeleteConfirmation(folderId, deleteAll) {
    const folderWords = state.words.filter(word => getWordSourceFolderIds(word).includes(folderId));
    const sharedCount = folderWords.filter(word => (
        getWordSourceFolderIds(word).some(sourceFolderId => sourceFolderId !== folderId)
    )).length;
    const wordCount = folderWords.length;
    const exclusiveCount = wordCount - sharedCount;
    const folderDisplayName = getFolderDisplayName(folderId);
    if (deleteAll) {
        return {
            title: `刪除「${folderDisplayName}」與專屬單字？`,
            description: `此資料夾共有 ${wordCount} 個單字：\n• ${exclusiveCount} 個僅屬於此資料夾，公用單字只對你隱藏，個人新增單字會刪除\n• ${sharedCount} 個同時屬於其他資料夾，會保留在那些資料夾中\n\n移除的單字也會從待複習與目前練習資料中移除。\n\n隱藏的公用單字可在設定中恢復。`,
            submitLabel: exclusiveCount
                ? `刪除資料夾與 ${exclusiveCount} 個專屬單字`
                : '刪除資料夾（保留共享單字）',
            wordCount,
            sharedCount,
            exclusiveCount
        };
    }
    return {
        title: `刪除「${folderDisplayName}」資料夾？`,
        description: `此資料夾共有 ${wordCount} 個單字，全部都會保留：\n• ${sharedCount} 個同時屬於其他資料夾，會留在那些資料夾中\n• ${exclusiveCount} 個僅屬於此資料夾，將移至「${UNFILED_FOLDER}」。`,
        submitLabel: '刪除資料夾',
        wordCount,
        sharedCount,
        exclusiveCount
    };
}

function prepareDeleteFolder(deleteAll) {
    if (!requireLoginForChange()) return;
    const actionModal = document.getElementById('folder-action-modal');
    const originalTrigger = actionModal ? modalReturnFocus.get(actionModal) : null;
    closeActionModal({ restoreFocus: false });
    state.pendingDeleteType = deleteAll ? 'all' : 'keep';

    const confirmation = getFolderDeleteConfirmation(state.targetFolderAction, deleteAll);
    document.getElementById('confirm-title').innerText = confirmation.title;
    const parents = getResolvedFolderParents();
    const childCount = Object.values(parents).filter(parent => parent === state.targetFolderAction).length;
    document.getElementById('confirm-desc').innerText = confirmation.description + (childCount
        ? `\n\n${childCount} 個直屬子資料夾將移至「${libraryPathLabel(parents[state.targetFolderAction] || '')}」，其中的單字會保留。` : '');
    const submit = document.getElementById('confirm-submit');
    if (submit) submit.textContent = confirmation.submitLabel;
    openModal('confirm-modal', '#confirm-cancel');
    if (originalTrigger) modalReturnFocus.set(document.getElementById('confirm-modal'), originalTrigger);
}

function purgeDeletedWordReferences(deletedWordKeys) {
    if (!deletedWordKeys.size) return;
    const keepWord = word => word && !deletedWordKeys.has(getWordKey(word));
    state.game.currentWords = state.game.currentWords.filter(keepWord);
    state.game.wrongWords = new Set(Array.from(state.game.wrongWords).filter(keepWord));
    state.game.reviewSelection = state.game.reviewSelection.filter(keepWord);
    state.game.answeredHistory = state.game.answeredHistory.filter(entry => entry && keepWord(entry.word));
    state.game.viewingHistoryIndex = null;
    state.game.currentChoiceOptions = [];
    state.game.polysemyQuestion = null;
    state.game.polysemySelected = new Set();
    state.game.spellingDrafts = {};
    if (!state.game.currentWords.length) state.game.index = 0;
    else state.game.index = Math.min(state.game.index, state.game.currentWords.length - 1);
}

async function executeDelete() {
    if (isFolderDeleting || !requireLoginForChange()) return;
    const oldName = state.targetFolderAction;
    const type = state.pendingDeleteType;
    const deleteWords = type === 'all';
    if (!canManageFolder(oldName) || !type) return;
    const isDefaultLesson = isLessonFolder(oldName);
    const deletedWordKeys = new Set(state.words.filter(word => deleteWords &&
        getWordSourceFolderIds(word).includes(oldName) && getWordSourceFolderIds(word).length === 1).map(getWordKey));
    const modal = document.getElementById('confirm-modal');
    const cancel = document.getElementById('confirm-cancel');
    const submit = document.getElementById('confirm-submit');
    const originalSubmitText = submit ? submit.textContent : '';
    isFolderDeleting = true;
    if (modal) modal.dataset.busy = 'true';
    if (cancel) cancel.disabled = true;
    if (submit) {
        submit.disabled = true;
        submit.textContent = '刪除中...';
    }

    try {
        const ok = await commitUserMutation(model => {
            [...state.words, ...state.hiddenWords].forEach(word => {
                if (!getWordGroupIds(word).includes(oldName)) return;
                if (deletedWordKeys.has(word.id)) {
                    if (word.source === 'public') model.hidePublicWord(word.id);
                    else { model.deleteCustomWord(word.id); return; }
                }
                setWordGroups(model, word.id, getWordGroupIds(word).filter(key => key !== oldName));
            });
            const group = groupInfo(oldName);
            const parents = getResolvedFolderParents();
            const links = { ...state.settings.folderParents };
            delete links[oldName];
            Object.keys(links).forEach(child => {
                if (links[child] === oldName) links[child] = parents[oldName] || '';
            });
            model.setSettings({folderParents: links});
            if (isDefaultLesson) {
                const names = { ...state.settings.lessonFolderNames };
                delete names[group.id];
                model.setSettings({ hiddenLessonIds: [...new Set([...state.settings.hiddenLessonIds, group.id])], lessonFolderNames: names });
            } else model.deleteFolder(group.id);
        });
        if (!ok) return;
        if (deleteWords) purgeDeletedWordReferences(deletedWordKeys);
        renderLibrary();
        if (modal) modal.dataset.busy = 'false';
        closeModal(modal);
        state.targetFolderAction = '';
        state.pendingDeleteType = null;
    } finally {
        isFolderDeleting = false;
        if (modal) modal.dataset.busy = 'false';
        if (cancel) cancel.disabled = false;
        if (submit) {
            submit.disabled = false;
            submit.textContent = originalSubmitText;
        }
    }
}

function openAddModal(idx = -1) {
    if (!requireLoginForChange()) return;
    closeSearchSuggestions({ clearResults: true });
    state.editingWordIndex = idx;
    const modal = document.getElementById('add-modal');
    const folderInput = document.getElementById('new-folder-name');
    draftWordFolders = [];
    document.getElementById('word-folder-feedback').textContent = '';
    document.getElementById('modal-title').innerText = idx >= 0 ? '編輯單字' : '新增單字';

    if (idx >= 0) {
        const w = state.words[idx];
        document.getElementById('new-word').value = w.english;
        renderMeaningEditor(w.meanings);
        renderFolderSelection(
            getWordSourceFolderIds(w),
            !!w.isWrong
        );
    } else {
        document.getElementById('new-word').value = '';
        renderMeaningEditor([{ partOfSpeech: 'noun', definitions: [] }]);
        let preSelectedFolderId = '';
        const wordListView = document.getElementById('view-word-list');
        const currentTitle = document.getElementById('list-title');
        const isWordListVisible = wordListView && !wordListView.classList.contains('hidden');
        const current = isWordListVisible ? currentTitle?.dataset.folderId : state.currentLibraryFolder;
        if (canAssignWordsToFolder(current)) {
            preSelectedFolderId = current;
        }
        renderFolderSelection(preSelectedFolderId ? [preSelectedFolderId] : [], current === WRONG_FOLDER);
    }
    if (folderInput) folderInput.value = '';
    renderPersonalWordActions(idx >= 0 ? state.words[idx] : null);
    openModal(modal, '#new-word');
}

function renderPersonalWordActions(word) {
    document.getElementById('personal-word-actions')?.remove();
    if (!word) return;
    const panel = document.createElement('div');
    panel.id = 'personal-word-actions';
    panel.className = 'space-y-2 border-t pt-3 text-sm';
    const addAction = (label, action, danger = false) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = danger ? 'w-full p-2 rounded-lg bg-red-50 text-red-600 font-bold' : 'w-full p-2 rounded-lg bg-indigo-50 text-indigo-700 font-bold';
        button.textContent = label;
        button.addEventListener('click', action);
        panel.appendChild(button);
    };
    if (word.source === 'public') {
        const override = userWordState.getWordOverride(word.id) || {};
        const names = { english: '英文', meanings: '各詞性中文意思', isWrong: '待複習狀態' };
        Object.keys(names).filter(field => Object.hasOwn(override, field)).forEach(field => {
            addAction(`恢復公用${names[field]}`, () => changeWordOverride(word.id, model => model.clearWordOverrideField(word.id, field)));
        });
        [...(override.addedLessonIds || []), ...(override.removedLessonIds || [])].forEach(id => {
            addAction(`取消${(override.removedLessonIds || []).includes(id) ? '移除' : '新增'}「${getFolderDisplayName(groupKey('lesson', id))}」`,
                () => changeWordOverride(word.id, model => model.clearLessonChange(word.id, id)));
        });
        if (Object.keys(override).length) {
            addAction('恢復此字全部公用內容', () => changeWordOverride(word.id, model => model.clearWordOverride(word.id)));
        }
        addAction('只對我隱藏此單字', () => deletePersonalWord(word.id), true);
    } else {
        addAction('刪除我的新增單字', () => deletePersonalWord(word.id), true);
    }
    document.querySelector('#add-modal .space-y-4').appendChild(panel);
}

async function changeWordOverride(id, action) {
    const ok = await commitUserMutation(model => action(model));
    if (!ok) return;
    openAddModal(state.words.findIndex(word => word.id === id));
    rerenderVisibleView();
}

async function deletePersonalWord(id) {
    const word = state.words.find(item => item.id === id);
    if (!word || !requireLoginForChange()) return;
    const message = word.source === 'public' ? '只對你隱藏這個公用單字？可在設定中恢復。' : '刪除你新增的這個單字？';
    if (!confirm(message)) return;
    const ok = await commitUserMutation(model => {
        if (word.source === 'public') model.hidePublicWord(id);
        else model.deleteCustomWord(id);
    });
    if (!ok) return;
    purgeDeletedWordReferences(new Set([id]));
    closeAddModal();
    rerenderVisibleView();
}

async function restoreHiddenWords() {
    if (!requireLoginForChange()) return;
    if (!state.hiddenWords.length) { alert('目前沒有隱藏的公用單字。'); return; }
    const ok = await commitUserMutation(model => model.restoreAllHidden());
    if (!ok) return;
    closeSettingsModal();
    rerenderVisibleView();
    alert('已恢復隱藏的公用單字，保留原有個人修改。');
}

function closeAddModal() {
    draftWordFolders = [];
    closeModal('add-modal');
    state.editingWordIndex = -1;
}

function renderFolderSelection(selectedFolderIds = [], isWrong = false) {
    const container = document.getElementById('folder-selection-container');
    if (!container) return;
    container.replaceChildren();

    const selected = new Set(normalizeFolderIds(selectedFolderIds));
    const normalFolderIds = [...state.folderIds.filter(canAssignWordsToFolder), ...draftWordFolders.map(folder => groupKey('folder', folder.id))];
    if (!normalFolderIds.length) {
        const empty = document.createElement('div');
        empty.className = 'text-xs text-gray-400';
        empty.textContent = '目前沒有可選資料夾；儲存後會列入未分類。';
        container.appendChild(empty);
    }

    normalFolderIds.forEach((folderId, index) => {
        const label = document.createElement('label');
        label.className = 'flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-white';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = 'word-folders';
        checkbox.className = 'folder-checkbox w-4 h-4 text-indigo-600 rounded flex-none';
        checkbox.value = folderId;
        checkbox.id = `folder-checkbox-${index}`;
        checkbox.checked = selected.has(folderId);

        const span = document.createElement('span');
        span.className = 'text-sm text-gray-700 min-w-0 break-all';
        const draft = draftWordFolders.find(folder => groupKey('folder', folder.id) === folderId);
        const path = draft ? [getFolderPathLabel(draft.parent), draft.name].filter(Boolean).join(' / ') : getFolderPathLabel(folderId);
        span.textContent = `${isLessonFolder(folderId) ? '課程' : '資料夾'}：${path}`;

        label.append(checkbox, span);
        container.appendChild(label);
    });

    if (normalFolderIds.length) {
        const unfiledHint = document.createElement('p');
        unfiledHint.className = 'text-xs text-gray-400 px-2 pt-1';
        unfiledHint.textContent = '未勾選任何資料夾時，單字會列入未分類。';
        container.appendChild(unfiledHint);
    }

    const wrongLabel = document.createElement('label');
    wrongLabel.className = 'flex items-center space-x-2 mt-2 pt-2 border-t border-gray-200';
    const wrongCheckbox = document.createElement('input');
    wrongCheckbox.type = 'checkbox';
    wrongCheckbox.id = 'wrong-checkbox';
    wrongCheckbox.className = 'w-4 h-4 text-red-500 rounded';
    wrongCheckbox.checked = isWrong;
    const wrongText = document.createElement('span');
    wrongText.className = 'text-sm text-red-500 font-bold';
    wrongText.textContent = '加入待複習';
    wrongLabel.append(wrongCheckbox, wrongText);
    container.appendChild(wrongLabel);
}

async function saveNewWord() {
    if (!requireLoginForChange()) return;
    const eng = document.getElementById('new-word').value.trim();
    if (!eng) { alert('請輸入英文；中文意思可以留空。'); return; }
    let meanings;
    try { meanings = readMeaningEditor(); } catch (error) { alert(publicErrorMessage(error, '請檢查詞性與中文意思的格式。')); return; }
    if (document.getElementById('new-folder-name').value.trim() && !stageNewWordFolder()) return;
    const selectedFolderIds = Array.from(document.querySelectorAll('.folder-checkbox:checked')).map(input => input.value);
    const isWrong = !!document.getElementById('wrong-checkbox')?.checked;

    const editingIndex = state.editingWordIndex;
    const previousWord = editingIndex >= 0 ? cloneWord(state.words[editingIndex]) : null;
    const ok = await commitUserMutation(model => {
        draftWordFolders.forEach(folder => createPersonalFolder(model, folder.name, folder.parent, folder.id));
        // Hidden course groups are not editable in this view and must survive an unrelated edit.
        const unseenGroups = previousWord ? getWordGroupIds(previousWord).filter(key => !state.folderIds.includes(key)) : [];
        const groups = normalizeFolderIds([...unseenGroups, ...selectedFolderIds]);
        const fields = { english: eng, meanings, isWrong };
        if (previousWord) {
            const patch = Object.fromEntries(Object.entries(fields).filter(([key, value]) =>
                JSON.stringify(value) !== JSON.stringify(previousWord[key])));
            if (Object.keys(patch).length) updatePersonalWord(model, previousWord.id, patch);
            if (JSON.stringify([...groups].sort()) !== JSON.stringify(getWordGroupIds(previousWord).sort())) {
                setWordGroups(model, previousWord.id, groups);
            }
        } else {
            const id = createCustomWordId();
            model.createCustomWord({ id, ...fields, lessonIds: [], folderIds: [] });
            setWordGroups(model, id, groups);
        }
    });
    if (!ok) return;
    closeAddModal();

    if (!document.getElementById('view-word-list').classList.contains('hidden')) {
        const listTitle = document.getElementById('list-title');
        renderWordList(listTitle.dataset.folderId || listTitle.innerText);
    } else {
        renderLibrary();
    }
}

function renderLibrary() {
    refreshFolders();
    let current = state.currentLibraryFolder || '';
    if (current && !state.folderIds.includes(current)) {
        current = state.currentLibraryFolder = '';
        writeNavigationHistory('library', '', true);
    }
    const parents = getResolvedFolderParents();
    const path = getFolderPath(current);
    const breadcrumb = document.getElementById('library-breadcrumb');
    breadcrumb.replaceChildren();
    ['', ...path].forEach((key, index) => {
        if (index) {
            const separator = document.createElement('span');
            separator.textContent = '›';
            separator.setAttribute('aria-hidden', 'true');
            breadcrumb.appendChild(separator);
        }
        const label = key ? getFolderDisplayName(key) : '單字庫';
        const crumb = document.createElement(key === current ? 'span' : 'button');
        crumb.textContent = label;
        if (key === current) crumb.setAttribute('aria-current', 'page');
        else {
            crumb.type = 'button';
            crumb.className = 'text-indigo-600 underline';
            crumb.addEventListener('click', () => openLibraryFolder(key));
        }
        breadcrumb.appendChild(crumb);
    });
    document.getElementById('btn-library-back').textContent = current ? '← 上一層' : '← 返回首頁';
    document.getElementById('library-heading').textContent = current ? getFolderDisplayName(current) : '資料夾';
    setElementVisible(document.getElementById('btn-add-word'), groupInfo(current).kind !== 'series');
    const grid = document.getElementById('category-grid');
    grid.replaceChildren();
    grid.classList.toggle('editing-mode', state.isEditing);

    const children = state.folderIds.filter(key => (parents[key] || '') === current);
    const cards = document.getElementById('library-word-cards');
    cards.replaceChildren();
    const hasDirectWords = !!current && groupInfo(current).kind !== 'series';
    setElementVisible(document.getElementById('library-direct-words'), hasDirectWords);
    if (hasDirectWords) renderFolderWordCards(current, cards);
    setElementVisible(document.getElementById('empty-library-hint'), !current && !state.words.length && children.length <= 1);
    const letters = document.getElementById('library-letter-grid');
    letters.replaceChildren();
    if (!current && !state.isEditing) {
        const initials = new Set(state.words.map(word => word.english[0]?.toUpperCase()));
        state.categories.filter(letter => initials.has(letter)).forEach(letter => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'px-4 py-2 bg-white text-indigo-600 font-bold border rounded-lg';
            button.textContent = letter;
            button.addEventListener('click', () => openLibraryFolder(letter));
            letters.appendChild(button);
        });
    }
    setElementVisible(document.getElementById('library-letters'), letters.children.length > 0);

    children.forEach(folderId => {
        const isWrongFolder = folderId === WRONG_FOLDER;
        const childCount = Object.values(parents).filter(parent => parent === folderId).length;
        const count = state.words.filter(word => wordIsInFolder(word, folderId)).length;
        const caption = [childCount && `${childCount} 個資料夾`, (count || !childCount) ? `${count} 個單字` : ''].filter(Boolean).join(' · ');
        const style = isWrongFolder ? 'bg-red-500 text-white font-bold' : 'bg-indigo-600 text-white font-bold';
        grid.appendChild(createCatBtn(getFolderDisplayName(folderId), style, canManageFolder(folderId), folderId, caption));
    });
}

function createCatBtn(name, cls, editable, key, caption = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `${cls} folder-card w-full min-h-[80px] rounded-2xl flex flex-col gap-1 items-center justify-center shadow-sm cursor-pointer active:scale-95 transition-all text-lg text-center px-2 break-all leading-tight`;
    button.dataset.folderKey = key;

    const span = document.createElement('span');
    span.textContent = name;
    button.appendChild(span);

    if (caption) {
        const detail = document.createElement('span');
        detail.className = 'text-xs';
        detail.textContent = caption;
        button.appendChild(detail);
    }
    button.addEventListener('click', () => openLibraryFolder(key));
    if (!state.isEditing || !editable) return button;
    const wrapper = document.createElement('div');
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'w-full py-1 mt-1 rounded-lg bg-orange-100 text-orange-700 text-sm font-bold';
    edit.textContent = '管理';
    edit.setAttribute('aria-label', `管理${name}`);
    edit.addEventListener('click', () => openActionModal(key));
    wrapper.append(button, edit);
    return wrapper;
}

function renderWordList(name) {
    showView('word-list');
    const listTitle = document.getElementById('list-title');
    listTitle.innerText = getFolderDisplayName(name);
    listTitle.dataset.folderId = name;
    renderFolderWordCards(name, document.getElementById('words-container'));
}

function renderFolderWordCards(name, container) {
    container.replaceChildren();
    let filtered = state.words.map((w, i) => ({ ...w, idx: i }));
    if (name.length === 1 && state.categories.includes(name)) {
        filtered = filtered.filter(w => w.english.toUpperCase().startsWith(name));
    } else {
        filtered = filtered.filter(w => wordIsInFolder(w, name));
    }
    filtered.sort((a, b) => a.english.localeCompare(b.english));

    if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = 'text-center py-10 w-full';
        const title = document.createElement('p');
        title.className = 'text-lg font-bold text-gray-600';
        title.textContent = '這個資料夾還沒有單字';
        const description = document.createElement('p');
        description.className = 'text-sm text-gray-400 mt-2';
        description.textContent = '新增第一個單字，開始建立你的單字庫。';
        const addButton = document.createElement('button');
        addButton.type = 'button';
        addButton.className = 'mt-4 bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold shadow-md active:scale-95 transition';
        addButton.textContent = '＋ 新增單字';
        addButton.addEventListener('click', () => openAddModal());
        empty.append(title, description, addButton);
        container.appendChild(empty);
        return;
    }

    filtered.forEach(w => container.appendChild(createWordCard(w)));
}

function createWordCard(w) {
    const card = document.createElement('div');
    card.className = 'word-card w-full relative';
    card.dataset.wordId = getWordKey(w);
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', `${w.english} 單字卡`);

    const inner = document.createElement('div');
    inner.className = 'word-card-inner';

    const front = document.createElement('div');
    front.className = 'word-card-front bg-white border-2 border-indigo-50 p-6 relative flex flex-col justify-center items-center rounded-2xl';
    front.setAttribute('aria-hidden', 'false');

    const editBtn = document.createElement('button');
    editBtn.className = 'absolute top-3 left-3 text-gray-400 hover:text-indigo-600 bg-white rounded-full p-1 shadow-sm z-20';
    editBtn.type = 'button';
    editBtn.textContent = '✎';
    editBtn.setAttribute('aria-label', `編輯 ${w.english}`);
    editBtn.addEventListener('click', event => {
        event.stopPropagation();
        openAddModal(w.idx);
    });
    front.appendChild(editBtn);

    if (w.isWrong) {
        const badge = document.createElement('span');
        badge.className = 'absolute top-3 right-12 text-xs bg-red-100 text-red-500 px-2 py-1 rounded-full font-bold';
        badge.textContent = REVIEW_FOLDER_LABEL;
        front.appendChild(badge);
    }

    const english = document.createElement('span');
    english.className = 'text-3xl font-black text-indigo-900 break-all text-center cursor-pointer';
    english.title = '發音';
    english.tabIndex = 0;
    english.setAttribute('role', 'button');
    english.setAttribute('aria-label', `發音：${w.english}`);
    english.textContent = w.english;
    english.addEventListener('click', event => {
        event.stopPropagation();
        speakWord(w.english);
    });
    english.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        speakWord(w.english);
    });
    front.appendChild(english);

    const back = document.createElement('div');
    back.className = 'word-card-back p-6 bg-indigo-50 border-2 border-indigo-200 flex flex-col rounded-2xl';
    back.setAttribute('aria-hidden', 'true');
    const backTitle = document.createElement('div'); backTitle.className = 'text-xl font-black text-indigo-900 mb-3'; backTitle.textContent = w.english; back.appendChild(backTitle);
    parseMeaning(w.meanings).forEach(part => {
        const block = document.createElement('div');
        block.className = 'mb-3 text-indigo-800 font-bold text-lg';
        block.textContent = `${part.pos}：${part.text}`;
        back.appendChild(block);
    });

    inner.append(front, back);
    card.appendChild(inner);

    const flipButton = document.createElement('button');
    flipButton.type = 'button';
    flipButton.className = 'absolute top-3 right-3 text-indigo-500 hover:text-indigo-600 bg-white rounded-full p-1 shadow-sm z-20';
    flipButton.textContent = '↻';
    flipButton.setAttribute('aria-pressed', 'false');
    flipButton.setAttribute('aria-label', `翻看 ${w.english} 的字義`);
    card.appendChild(flipButton);

    const toggleCard = () => {
        const isFlipped = card.classList.toggle('is-flipped');
        front.inert = isFlipped;
        front.setAttribute('aria-hidden', String(isFlipped));
        back.setAttribute('aria-hidden', String(!isFlipped));
        flipButton.setAttribute('aria-pressed', String(isFlipped));
        flipButton.setAttribute(
            'aria-label',
            isFlipped
                ? `翻回 ${w.english}，字義：${getMeaningWithPartOfSpeech(w)}`
                : `翻看 ${w.english} 的字義`
        );
    };
    card.addEventListener('click', toggleCard);
    flipButton.addEventListener('click', event => {
        event.stopPropagation();
        toggleCard();
    });
    flipButton.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        toggleCard();
    });
    return card;
}

function parseMeaning(meanings) {
    return meanings.map(group => ({ pos: PART_OF_SPEECH_OPTIONS[group.partOfSpeech].label, text: group.definitions.join('；') }));
}
function getMeaningWithPartOfSpeech(word) { return formatMeaning(word.meanings); }

// Browsing and selection are independent. Keep each explicit source separately,
// while the effective question pool remains a deduplicated set of word IDs.
const selectedPracticeWordIds = new Set();
const practiceScopeSelections = new Map();
const individuallySelectedPracticeWordIds = new Set();
// Session-local exclusions are independent of selection sources. Each explicit
// folder exclusion is also independent of other overlapping exclusion sources.
const excludedPracticeWordIds = new Set();
const practiceScopeExclusions = new Map();
const individuallyExcludedPracticeWordIds = new Set();
let currentPracticeFolder = '';

function rebuildPracticeSelection() {
    selectedPracticeWordIds.clear();
    for (const id of individuallySelectedPracticeWordIds) selectedPracticeWordIds.add(id);
    for (const ids of practiceScopeSelections.values()) {
        for (const id of ids) selectedPracticeWordIds.add(id);
    }
}

function clearPracticeSelectionSources() {
    individuallySelectedPracticeWordIds.clear();
    practiceScopeSelections.clear();
    selectedPracticeWordIds.clear();
}

function resetPracticeSelection() {
    clearPracticeSelectionSources();
    clearPracticeExclusionSources();
    currentPracticeFolder = '';
}

function getPracticePool(scopes = new Set([currentPracticeFolder || 'all'])) {
    if (scopes.has('all')) return state.words;
    if (!scopes.size) return [];
    return state.words.filter(word => {
        if (word.isWrong && scopes.has(WRONG_FOLDER)) return true;
        const groups = getWordSourceFolderIds(word);
        if (!groups.length) return scopes.has(UNFILED_FOLDER);
        return groups.some(key => getFolderPath(key).some(parent => scopes.has(parent)));
    });
}

function getSelectedPracticeWords() {
    return state.words.filter(word => selectedPracticeWordIds.has(word.id) && !excludedPracticeWordIds.has(word.id));
}

function getEligibleChoiceWords() {
    return state.words.filter(word => !excludedPracticeWordIds.has(word.id));
}

function rebuildPracticeExclusions() {
    excludedPracticeWordIds.clear();
    for (const id of individuallyExcludedPracticeWordIds) excludedPracticeWordIds.add(id);
    for (const ids of practiceScopeExclusions.values()) {
        for (const id of ids) excludedPracticeWordIds.add(id);
    }
}

function clearPracticeExclusionSources() {
    individuallyExcludedPracticeWordIds.clear();
    practiceScopeExclusions.clear();
    excludedPracticeWordIds.clear();
}

function togglePracticeWordExcluded(id) {
    if (excludedPracticeWordIds.has(id)) {
        // Explicitly restoring one word creates an exception in every source.
        individuallyExcludedPracticeWordIds.delete(id);
        for (const [scope, ids] of practiceScopeExclusions) {
            ids.delete(id);
            if (!ids.size) practiceScopeExclusions.delete(scope);
        }
    } else {
        individuallyExcludedPracticeWordIds.add(id);
    }
    rebuildPracticeExclusions();
    renderPracticeWordSelection();
}

function setPracticeScopeExcluded(scope, excluded) {
    const key = scope || 'all';
    if (excluded) {
        const ids = new Set(getPracticePool(new Set([key])).map(word => word.id));
        if (ids.size) practiceScopeExclusions.set(key, ids);
    } else {
        // Removing a folder exclusion must not remove independently excluded
        // words, or words excluded via another overlapping folder.
        practiceScopeExclusions.delete(key);
    }
    rebuildPracticeExclusions();
    renderPracticeWordSelection();
}

function clearPracticeExclusions() {
    clearPracticeExclusionSources();
    renderPracticeWordSelection();
}

function setPracticeWordChecked(id, checked) {
    if (checked) {
        // Selecting a word directly is independent of any selected folder.
        individuallySelectedPracticeWordIds.add(id);
        selectedPracticeWordIds.add(id);
    } else {
        // Explicit word deselection applies everywhere this same word appears.
        individuallySelectedPracticeWordIds.delete(id);
        for (const [scope, ids] of practiceScopeSelections) {
            ids.delete(id);
            if (!ids.size) practiceScopeSelections.delete(scope);
        }
        selectedPracticeWordIds.delete(id);
    }
}

function changePracticeScope(scope, checked) {
    const key = scope || 'all';
    if (checked) {
        // Keep a separate snapshot of the words chosen by this scope,
        // including words already covered by an earlier selection.
        const ids = new Set(getPracticePool(new Set([key])).map(word => word.id));
        if (ids.size) practiceScopeSelections.set(key, ids);
    } else if (key === 'all') {
        // Root "select all" also provides a genuine clear-all operation.
        clearPracticeSelectionSources();
    } else if (practiceScopeSelections.has(key)) {
        // Remove only this explicit selection, not another folder's words.
        practiceScopeSelections.delete(key);
    } else {
        // A scope without its own selection can still explicitly exclude its
        // inherited/partially selected words.
        for (const word of getPracticePool(new Set([key]))) {
            setPracticeWordChecked(word.id, false);
        }
    }
    rebuildPracticeSelection();
    renderPracticeWordSelection();
}

function prunePracticeSelection(availableIds, availableScopes) {
    for (const id of individuallyExcludedPracticeWordIds) {
        if (!availableIds.has(id)) individuallyExcludedPracticeWordIds.delete(id);
    }
    for (const [scope, ids] of practiceScopeExclusions) {
        for (const id of ids) if (!availableIds.has(id)) ids.delete(id);
        if (scope !== 'all' && !availableScopes.has(scope)) {
            // Keep still-visible exclusions if their original folder disappears.
            for (const id of ids) individuallyExcludedPracticeWordIds.add(id);
            practiceScopeExclusions.delete(scope);
        } else if (!ids.size) {
            practiceScopeExclusions.delete(scope);
        }
    }
    rebuildPracticeExclusions();
    for (const id of individuallySelectedPracticeWordIds) {
        if (!availableIds.has(id)) individuallySelectedPracticeWordIds.delete(id);
    }
    for (const [scope, ids] of practiceScopeSelections) {
        for (const id of ids) if (!availableIds.has(id)) ids.delete(id);
        if (scope !== 'all' && !availableScopes.has(scope)) {
            // Preserve still-visible picks if a selected folder disappears.
            for (const id of ids) individuallySelectedPracticeWordIds.add(id);
            practiceScopeSelections.delete(scope);
        } else if (!ids.size) {
            practiceScopeSelections.delete(scope);
        }
    }
    rebuildPracticeSelection();
}

function openPracticeFolder(key = '') {
    refreshFolders();
    const exists = !key || state.folderIds.includes(key);
    currentPracticeFolder = exists ? key : '';
    renderPracticeOptions();
    document.getElementById('practice-folder-heading').focus();
    return exists;
}

function renderPracticeOptions() {
    refreshFolders();
    const availableIds = new Set(state.words.map(word => word.id));
    prunePracticeSelection(availableIds, new Set(state.folderIds));
    if (currentPracticeFolder && !state.folderIds.includes(currentPracticeFolder)) currentPracticeFolder = '';

    const breadcrumb = document.getElementById('practice-breadcrumb');
    breadcrumb.replaceChildren();
    ['', ...getFolderPath(currentPracticeFolder)].forEach((key, index) => {
        if (index) {
            const separator = document.createElement('span');
            separator.textContent = '›';
            separator.setAttribute('aria-hidden', 'true');
            breadcrumb.appendChild(separator);
        }
        const crumb = document.createElement(key === currentPracticeFolder ? 'span' : 'button');
        crumb.textContent = key ? getFolderDisplayName(key) : '全部資料夾';
        if (key === currentPracticeFolder) crumb.setAttribute('aria-current', 'location');
        else {
            crumb.type = 'button';
            crumb.className = 'text-indigo-600 underline break-all';
            crumb.addEventListener('click', () => openPracticeFolder(key));
        }
        breadcrumb.appendChild(crumb);
    });
    setElementVisible(document.getElementById('btn-practice-back'), !!currentPracticeFolder);
    document.getElementById('practice-folder-heading').textContent = currentPracticeFolder
        ? getFolderDisplayName(currentPracticeFolder) : '全部資料夾';
    document.getElementById('practice-select-all-label').textContent = currentPracticeFolder
        ? '全選此資料夾（含所有子資料夾與單字）' : '全選所有資料夾與單字';

    const children = state.folderIds.filter(key => (state.folderParents[key] || '') === currentPracticeFolder);
    const container = document.getElementById('practice-scope');
    container.replaceChildren();
    setElementVisible(document.getElementById('practice-subfolders-heading'), children.length > 0);
    for (const scope of children) {
        const name = getFolderDisplayName(scope);
        const row = document.createElement('div');
        row.className = 'flex flex-col gap-2 rounded-xl border border-indigo-100 bg-white p-2';
        const mainRow = document.createElement('div');
        mainRow.className = 'flex items-center gap-2';
        const label = document.createElement('label');
        label.className = 'flex items-center justify-center flex-none w-10 h-10 cursor-pointer';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'practice-scope-checkbox w-5 h-5 text-indigo-600 rounded';
        checkbox.value = scope;
        checkbox.setAttribute('aria-label', `全選${name}內的資料夾與單字`);
        checkbox.addEventListener('change', () => changePracticeScope(scope, checkbox.checked));
        label.appendChild(checkbox);

        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'practice-folder-open flex items-center gap-2 flex-1 min-w-0 p-2 rounded-lg text-left hover:bg-indigo-50';
        open.dataset.folderKey = scope;
        open.setAttribute('aria-label', `開啟資料夾 ${name}`);
        open.addEventListener('click', () => openPracticeFolder(scope));
        const info = document.createElement('span');
        info.className = 'flex-1 min-w-0';
        const title = document.createElement('span');
        title.className = 'block font-bold text-indigo-900 break-all';
        title.textContent = `📁 ${name}`;
        const detail = document.createElement('span');
        detail.className = 'practice-folder-count block text-xs text-gray-500 mt-1';
        detail.dataset.folderKey = scope;
        info.append(title, detail);
        const arrow = document.createElement('span');
        arrow.className = 'text-xl text-indigo-400';
        arrow.textContent = '›';
        arrow.setAttribute('aria-hidden', 'true');
        open.append(info, arrow);
        mainRow.append(label, open);
        const actions = document.createElement('div');
        actions.className = 'flex flex-wrap justify-end gap-2';
        for (const excluded of [true, false]) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = (excluded ? 'practice-exclude-scope text-red-600' : 'practice-restore-scope text-gray-600') +
                ' text-xs bg-gray-100 px-3 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed';
            button.dataset.folderKey = scope;
            button.textContent = excluded ? '整個資料夾不入題' : '取消整批排除';
            button.setAttribute('aria-label', `${name}：${button.textContent}`);
            button.addEventListener('click', () => setPracticeScopeExcluded(scope, excluded));
            actions.appendChild(button);
        }
        row.append(mainRow, actions);
        container.appendChild(row);
    }
    renderPracticeWordSelection();
}

function getVisiblePracticeWords() {
    if (!currentPracticeFolder) return [];
    return state.words.filter(word => wordIsInFolder(word, currentPracticeFolder));
}

function renderPracticeWordSelection() {
    const container = document.getElementById('practice-word-selection');
    container.replaceChildren();
    const pool = [...getVisiblePracticeWords()].sort((a, b) => a.english.localeCompare(b.english));
    setElementVisible(document.getElementById('practice-word-section'), !!currentPracticeFolder);
    document.getElementById('practice-words-heading').textContent = `此資料夾的單字（${pool.length}）`;

    if (!pool.length && currentPracticeFolder) {
        const empty = document.createElement('p');
        empty.className = 'text-gray-500 text-sm text-center py-4';
        const hasChildren = state.folderIds.some(key => state.folderParents[key] === currentPracticeFolder);
        empty.textContent = hasChildren ? '此層沒有直接收錄的單字，請點上方子資料夾查看。' : '這個資料夾還沒有單字。';
        container.appendChild(empty);
    }

    for (const word of pool) {
        const row = document.createElement('div');
        row.className = 'flex flex-wrap items-center gap-2 p-2 border-b border-gray-100 last:border-0 hover:bg-white transition';
        const label = document.createElement('label');
        label.className = 'flex items-center flex-1 min-w-0 cursor-pointer';
        const excluded = excludedPracticeWordIds.has(word.id);
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'practice-checkbox w-5 h-5 text-indigo-600 rounded mr-3 flex-none';
        checkbox.checked = !excluded && selectedPracticeWordIds.has(word.id);
        checkbox.disabled = excluded;
        checkbox.dataset.wordId = word.id;
        checkbox.setAttribute('aria-label', `選取 ${word.english}`);
        checkbox.addEventListener('change', () => {
            setPracticeWordChecked(word.id, checkbox.checked);
            updateSelectionCount();
        });

        const info = document.createElement('span');
        info.className = 'flex-1 min-w-0';
        const en = document.createElement('span');
        en.className = 'block font-bold text-gray-800 break-all';
        en.textContent = word.english;
        const mean = document.createElement('span');
        mean.className = 'block text-xs text-gray-500 break-all';
        mean.textContent = getMeaningWithPartOfSpeech(word);
        info.append(en, mean);
        label.append(checkbox, info);
        const exclude = document.createElement('button');
        exclude.type = 'button';
        exclude.className = 'practice-exclude-word text-xs px-3 py-2 rounded-lg flex-none ' +
            (excluded ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-600');
        exclude.dataset.wordId = word.id;
        exclude.textContent = excluded ? '恢復入題' : '不入題';
        exclude.setAttribute('aria-pressed', String(excluded));
        exclude.setAttribute('aria-label', `${excluded ? '恢復入題' : '不入題'} ${word.english}`);
        exclude.addEventListener('click', () => togglePracticeWordExcluded(word.id));
        row.append(label, exclude);
        container.appendChild(row);
    }
    updateSelectionCount();
}

function setPracticeCheckboxState(input, pool, scope = 'all') {
    const eligible = pool.filter(word => !excludedPracticeWordIds.has(word.id));
    const count = eligible.filter(word => selectedPracticeWordIds.has(word.id)).length;
    const explicit = scope === 'all' || practiceScopeSelections.has(scope);
    // An inherited full selection is mixed rather than independently checked:
    // one click can select this folder separately even when all words are covered.
    input.checked = explicit && eligible.length > 0 && count === eligible.length;
    input.indeterminate = count > 0 && !input.checked;
    input.disabled = eligible.length === 0;
    input.setAttribute('aria-checked', input.indeterminate ? 'mixed' : String(input.checked));
    return count;
}

function practiceCoverageNote(scope, count, total) {
    return scope !== 'all' && total > 0 && count === total && !practiceScopeSelections.has(scope)
        ? ' · 已由其他範圍涵蓋，可再勾選獨立保留' : '';
}

function updatePracticeExclusionControls(scope, pool, excludeButton, restoreButton) {
    const own = practiceScopeExclusions.get(scope || 'all');
    const excludedCount = pool.filter(word => excludedPracticeWordIds.has(word.id)).length;
    if (excludeButton) excludeButton.disabled = !pool.length || pool.every(word => own?.has(word.id));
    if (restoreButton) restoreButton.disabled = !own?.size;
    return excludedCount;
}

function practiceExclusionNote(count) {
    return count ? ` · 不入題 ${count} 個` : '';
}

function updateSelectionCount() {
    const count = getSelectedPracticeWords().length;
    document.getElementById('selection-count').innerText = `合計已選 ${count} 個單字`;
    const excludedCount = excludedPracticeWordIds.size;
    document.getElementById('practice-exclusion-count').textContent = `本次不入題：${excludedCount} 個單字`;
    document.getElementById('btn-practice-clear-exclusions').disabled = excludedCount === 0;
    const pool = getPracticePool();
    const localScope = currentPracticeFolder || 'all';
    const localCount = setPracticeCheckboxState(document.getElementById('practice-select-all'), pool, localScope);
    const localExcluded = updatePracticeExclusionControls(localScope, pool,
        document.getElementById('btn-practice-exclude-scope'), document.getElementById('btn-practice-restore-scope'));
    document.getElementById('practice-folder-summary').textContent = `目前範圍已選 ${localCount} / ${pool.length} 個單字${practiceCoverageNote(localScope, localCount, pool.length)}${practiceExclusionNote(localExcluded)}`;
    const container = document.getElementById('practice-scope');
    const details = container.querySelectorAll('.practice-folder-count');
    const excludeButtons = Array.from(container.querySelectorAll('.practice-exclude-scope'));
    const restoreButtons = Array.from(container.querySelectorAll('.practice-restore-scope'));
    container.querySelectorAll('.practice-scope-checkbox').forEach(input => {
        const words = getPracticePool(new Set([input.value]));
        const selected = setPracticeCheckboxState(input, words, input.value);
        const excluded = updatePracticeExclusionControls(input.value, words,
            excludeButtons.find(button => button.dataset.folderKey === input.value),
            restoreButtons.find(button => button.dataset.folderKey === input.value));
        const childCount = state.folderIds.filter(key => state.folderParents[key] === input.value).length;
        const detail = Array.from(details).find(node => node.dataset.folderKey === input.value);
        if (detail) detail.textContent = `${childCount ? `${childCount} 個子資料夾 · ` : ''}已選 ${selected} / ${words.length} 個單字${practiceCoverageNote(input.value, selected, words.length)}${practiceExclusionNote(excluded)}`;
    });
    document.getElementById('btn-practice-exclude-review').disabled = !pool.some(word => word.isWrong && !excludedPracticeWordIds.has(word.id) && selectedPracticeWordIds.has(word.id));
    updatePracticeStartButtons(count);
}

function updatePracticeStartButtons(selectedCount) {
    const polysemyCount = getPolysemyWords().length;
    document.querySelectorAll('#view-practice [data-start-mode]').forEach(button => {
        const disabled = button.dataset.startMode === 'choice-polysemy' ? polysemyCount === 0 : selectedCount <= 0;
        button.disabled = disabled;
        button.setAttribute('aria-disabled', String(disabled));
    });
    const hint = document.getElementById('polysemy-practice-summary');
    if (hint) hint.textContent = polysemyCount ? `自動使用「一字多義」資料夾：${polysemyCount} 個單字（已扣除不入題）` : '「一字多義」資料夾目前沒有可出題的單字。';
}

function toggleAllPracticeWords(checked) {
    changePracticeScope(currentPracticeFolder, checked);
}

function excludeReviewPracticeWords() {
    for (const word of getPracticePool()) {
        if (word.isWrong) setPracticeWordChecked(word.id, false);
    }
    renderPracticeWordSelection();
}

function shuffleArray(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function startGame(mode) {
    const pool = mode === 'choice-polysemy' ? getPolysemyWords() : getSelectedPracticeWords();
    if (!pool.length) {
        return;
    }

    if (mode === 'choice-polysemy' && getEligibleChoiceWords().length < 5) {
        alert('一字多義測驗需要至少 5 個未排除的單字作為選項。');
        return;
    }
    if (mode.startsWith('choice') && mode !== 'choice-polysemy' && pool.length < 5) {
        if (getEligibleChoiceWords().length >= 5) alert('選擇題至少需要 5 個選項，將從未排除的單字補足選項。');
        else {
            alert('未排除的單字至少需要 5 個才能進行選擇題，請恢復部分不入題單字或改用拼字練習。');
            return;
        }
    }

    gameGeneration += 1;
    state.game.mode = mode;
    state.game.isFinished = false;
    state.game.currentWords = shuffleArray(pool);
    state.game.index = 0;
    state.game.wrongWords = new Set();
    state.game.reviewSelection = [];
    state.game.answeredHistory = [];
    state.game.viewingHistoryIndex = null;
    state.game.currentChoiceOptions = [];
    state.game.polysemyQuestion = null;
    state.game.polysemySelected = new Set();
    state.game.currentHadMistake = false;
    state.game.spellingDrafts = {};

    showView(mode === 'spelling' ? 'game-spelling' : 'game-choice');
    if (mode === 'spelling') loadSpellingWord();
    else loadChoiceQuestion();
}

function quitGameAndSave() {
    if (!state.game.currentWords.length) {
        showView('practice');
        return;
    }
    endGame(true);
}

function isReviewingHistory() {
    return state.game.viewingHistoryIndex !== null;
}

function getCurrentWord() {
    return state.game.currentWords[state.game.index];
}

function canAnswerCurrentQuestion() {
    return !state.game.isFinished && !isReviewingHistory() && !!getCurrentWord()
        && !state.game.answeredHistory[state.game.index];
}

function captureCurrentSpellingDraft() {
    if (state.game.mode !== 'spelling' || isReviewingHistory()) return;
    const input = document.getElementById('spelling-input');
    if (input) state.game.spellingDrafts[state.game.index] = input.value;
}

function setGameplayInputsEnabled(enabled) {
    const spellingInput = document.getElementById('spelling-input');
    if (spellingInput) spellingInput.disabled = !enabled;
    ['btn-spelling-submit', 'btn-spelling-skip', 'btn-choice-skip'].forEach(id => {
        const button = document.getElementById(id);
        if (button) button.disabled = !enabled;
    });
    document.querySelectorAll('#choice-options button').forEach(btn => {
        btn.disabled = !enabled;
    });
    const submit = document.getElementById('btn-polysemy-submit');
    if (submit) submit.disabled = !enabled || !state.game.polysemySelected.size;
}

function setProgressForIndex(prefix, index, total, isReview = false) {
    if (!Number.isFinite(total) || total <= 0) return;
    const text = document.getElementById(`${prefix}-progress-text`);
    const bar = document.getElementById(`${prefix}-progress-bar`);
    if (text) text.innerText = `${index + 1} / ${total}${isReview ? '（查看）' : ''}`;
    if (bar) bar.style.width = `${((index + 1) / total) * 100}%`;
}

function updateHistoryControls() {
    const history = state.game.answeredHistory;
    const viewing = state.game.viewingHistoryIndex;
    document.querySelectorAll('[data-game-nav="prev"]').forEach(btn => {
        const target = viewing === null ? history.length - 1 : viewing - 1;
        btn.disabled = target < 0;
    });
    document.querySelectorAll('[data-game-nav="current"]').forEach(btn => {
        const isViewingHistory = viewing !== null;
        btn.disabled = !isViewingHistory;
        btn.textContent = `回到第 ${state.game.index + 1} 題`;
        btn.classList.toggle('invisible', !isViewingHistory);
        btn.toggleAttribute('inert', !isViewingHistory);
        btn.setAttribute('aria-hidden', String(!isViewingHistory));
    });
    document.querySelectorAll('[data-game-nav="next"]').forEach(btn => {
        btn.disabled = viewing === null || viewing + 1 >= history.length;
    });
}

function createAnswerRecord({ word, result, userAnswer = '', choices = [] }) {
    return {
        index: state.game.index,
        mode: state.game.mode,
        word,
        result,
        userAnswer,
        correctAnswer: word.english,
        meanings: cloneWord(word.meanings),
        choices: choices.map(choice => ({
            text: choice.text,
            isCorrect: !!choice.isCorrect,
            isSelected: !!choice.isSelected
        }))
    };
}

function recordAnsweredQuestion(record) {
    state.game.answeredHistory[state.game.index] = record;
}

function loadSpellingWord() {
    const word = getCurrentWord();
    const total = state.game.currentWords.length;
    if (!word || total <= 0) {
        showView('practice');
        return;
    }
    state.game.viewingHistoryIndex = null;
    setProgressForIndex('spelling', state.game.index, total);

    const defArea = document.getElementById('spelling-definition-area');
    defArea.replaceChildren();
    parseMeaning(word.meanings).forEach(part => {
        const wrap = document.createElement('div');
        wrap.className = 'flex flex-col items-center mb-3';
        const text = document.createElement('div');
        text.className = 'text-2xl font-extrabold text-gray-800 text-center';
        text.textContent = `${part.pos}：${part.text}`;
        wrap.append(text);
        defArea.appendChild(wrap);
    });

    const eng = word.english;
    const hint = eng.length > 2
        ? eng[0] + '_'.repeat(eng.length - 2) + eng[eng.length - 1]
        : eng[0] + '_'.repeat(Math.max(0, eng.length - 1));
    document.getElementById('spelling-hint').innerText = hint.split('').join(' ');
    document.getElementById('spelling-input').value = state.game.spellingDrafts[state.game.index] || '';
    document.getElementById('spelling-feedback').innerText = '';
    document.getElementById('spelling-review-answer').classList.add('hidden');
    setGameplayInputsEnabled(true);
    updateHistoryControls();
}

function checkSpellingAnswer() {
    if (state.game.mode !== 'spelling' || !canAnswerCurrentQuestion()) return;
    const input = document.getElementById('spelling-input');
    const word = getCurrentWord();
    const correct = word.english.toLowerCase();
    if (input.value.trim().toLowerCase() === correct) {
        const feedback = document.getElementById('spelling-feedback');
        feedback.className = 'mt-4 text-green-500 font-bold';
        feedback.innerText = '答對了！';
        setGameplayInputsEnabled(false);
        recordAnsweredQuestion(createAnswerRecord({
            word,
            result: state.game.currentHadMistake ? 'correct-after-wrong' : 'correct',
            userAnswer: input.value.trim()
        }));
        scheduleGameAdvance(600);
    } else {
        handleWrongAnswer(input.parentElement);
    }
}

function skipSpellingWord() {
    if (state.game.mode !== 'spelling' || !canAnswerCurrentQuestion()) return;
    const word = getCurrentWord();
    state.game.wrongWords.add(word);
    document.getElementById('spelling-input').value = word.english;
    const feedback = document.getElementById('spelling-feedback');
    feedback.className = 'mt-4 text-orange-500 font-bold';
    feedback.innerText = `已跳過，答案：${word.english}`;
    setGameplayInputsEnabled(false);
    recordAnsweredQuestion(createAnswerRecord({
        word,
        result: 'skipped',
        userAnswer: ''
    }));
    scheduleGameAdvance(1500);
}

function skipChoiceQuestion() {
    if (!state.game.mode.startsWith('choice') || !canAnswerCurrentQuestion()) return;
    if (state.game.mode === 'choice-polysemy') { finishPolysemyQuestion(true); return; }
    const word = getCurrentWord();
    const isEnToCh = state.game.mode === 'choice-en-ch';
    const options = state.game.currentChoiceOptions;
    setGameplayInputsEnabled(false);
    state.game.wrongWords.add(word);
    document.querySelectorAll('#choice-options button').forEach((button, index) => {
        if (options[index] === word) button.classList.add('choice-correct');
    });
    const feedback = document.getElementById('choice-feedback');
    feedback.className = 'mt-4 text-orange-500 font-bold';
    feedback.innerText = `已跳過，答案：${isEnToCh ? formatMeaning(word.meanings) : word.english}`;
    recordAnsweredQuestion(createAnswerRecord({
        word,
        result: 'skipped',
        choices: options.map(choice => ({
            text: isEnToCh ? formatMeaning(choice.meanings) : choice.english,
            isCorrect: choice === word,
            isSelected: false
        }))
    }));
    scheduleGameAdvance(1500);
}

// The named public lesson is the automatic quiz source. Manual practice picks
// are not changed; explicit session-wide exclusions still apply.
function getPolysemyWords() {
    return getPracticePool(new Set(['lesson:一字多義']))
        .filter(word => !excludedPracticeWordIds.has(word.id) && getPolysemyMeanings(word).length);
}

function getPolysemyMeanings(word) {
    const meanings = new Map();
    for (const group of word.meanings || []) {
        for (const definition of group.definitions || []) {
            const text = definition.trim();
            if (!text) continue;
            const key = text.normalize('NFKC').replace(/\s+/g, '');
            if (!meanings.has(key)) meanings.set(key, { key, text });
        }
    }
    return [...meanings.values()];
}

function samplePolysemyQuestion(word, preferredPool, fallbackPool, random = Math.random) {
    // A new independent draw of both direction and subset size for every word.
    const shuffle = items => {
        const result = [...items];
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    };
    const all = getPolysemyMeanings(word);
    if (!all.length) return null;
    const direction = random() < 0.5 ? 'ch-en' : 'en-ch';
    const picked = shuffle(all).slice(0, 1 + Math.floor(random() * all.length));
    const allKeys = new Set(all.map(m => m.key));
    const candidates = [...new Map([...preferredPool, ...fallbackPool]
        .filter(w => w.id !== word.id).map(w => [w.id, w])).values()];
    const preferredIds = new Set(preferredPool.map(w => w.id));
    const ranked = items => [...shuffle(items.filter(w => preferredIds.has(w.id))),
        ...shuffle(items.filter(w => !preferredIds.has(w.id)))];
    if (direction === 'ch-en') {
        // Do not offer another English word that also matches every shown clue.
        const distractors = ranked(candidates.filter(other => {
            const keys = new Set(getPolysemyMeanings(other).map(m => m.key));
            return !picked.every(m => keys.has(m.key));
        })).slice(0, 4);
        if (distractors.length === 4) {
            return { direction, prompt: picked.map(m => m.text).join('；'), multiple: false,
                options: shuffle([{text: word.english, isCorrect: true},
                    ...distractors.map(w => ({text: w.english, isCorrect: false}))]) };
        }
    }
    // English-to-Chinese: draw distractors only from meanings which are NOT
    // valid meanings of this word, even if a valid meaning wasn't sampled.
    const falseMeanings = new Map();
    for (const other of ranked(candidates)) {
        for (const meaning of shuffle(getPolysemyMeanings(other))) {
            if (!allKeys.has(meaning.key) && !falseMeanings.has(meaning.key)) falseMeanings.set(meaning.key, meaning);
        }
    }
    const distractors = [...falseMeanings.values()].slice(0, Math.max(2, 5 - picked.length));
    return { direction: 'en-ch', prompt: word.english, multiple: picked.length > 1,
        options: shuffle([...picked.map(m => ({text: m.text, isCorrect: true})),
            ...distractors.map(m => ({text: m.text, isCorrect: false}))]) };
}

function setPolysemyChrome(question = null, history = false) {
    const label = document.getElementById('polysemy-question-type');
    const submit = document.getElementById('btn-polysemy-submit');
    setElementVisible(label, !!question);
    setElementVisible(submit, !!question && question.multiple && !history);
    if (question && label) label.textContent = question.direction === 'ch-en'
        ? '一字多義｜中選英・單選'
        : question.multiple ? '一字多義｜英選中・多選（選出所有正確選項）' : '一字多義｜英選中・單選';
    else if (label) label.textContent = '';
    if (submit) submit.disabled = true;
}

function renderPolysemyQuestion() {
    const word = getCurrentWord();
    if (!word) return;
    // Keep the generated question and in-progress selection when browsing history.
    if (!state.game.polysemyQuestion) {
        state.game.polysemyQuestion = samplePolysemyQuestion(word, state.game.currentWords, getEligibleChoiceWords());
        state.game.polysemySelected = new Set();
    }
    const question = state.game.polysemyQuestion;
    if (!question) { endGame(true); return; }
    setProgressForIndex('choice', state.game.index, state.game.currentWords.length);
    document.getElementById('choice-question').innerText = question.prompt;
    document.getElementById('choice-feedback').innerText = '';
    setPolysemyChrome(question);
    const container = document.getElementById('choice-options');
    container.replaceChildren();
    question.options.forEach((option, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn w-full bg-white border-2 border-indigo-100 text-gray-700 font-bold py-4 rounded-xl text-lg shadow-sm hover:border-indigo-300';
        const paint = () => {
            const selected = state.game.polysemySelected.has(i);
            btn.innerText = (question.multiple ? (selected ? '☑ ' : '☐ ') : '') + option.text;
            if (question.multiple) btn.setAttribute('aria-pressed', String(selected));
        };
        paint();
        btn.addEventListener('click', () => {
            if (!canAnswerCurrentQuestion() || state.game.polysemyQuestion !== question || getCurrentWord() !== word) return;
            if (!question.multiple) {
                state.game.polysemySelected = new Set([i]);
                finishPolysemyQuestion();
                return;
            }
            if (state.game.polysemySelected.has(i)) state.game.polysemySelected.delete(i);
            else state.game.polysemySelected.add(i);
            paint();
            document.getElementById('btn-polysemy-submit').disabled = !state.game.polysemySelected.size;
        });
        container.appendChild(btn);
    });
    setGameplayInputsEnabled(true);
    updateHistoryControls();
}

function markPolysemyChoice(button, isCorrect, isSelected) {
    // Both missed correct choices and incorrectly selected choices are errors.
    if (isCorrect && isSelected) button.classList.add('choice-correct');
    else if (isCorrect || isSelected) button.classList.add('choice-wrong');
}

function finishPolysemyQuestion(skipped = false) {
    if (state.game.mode !== 'choice-polysemy' || !canAnswerCurrentQuestion()) return;
    const word = getCurrentWord(), question = state.game.polysemyQuestion;
    if (!question || (!skipped && !state.game.polysemySelected.size)) return;
    const selected = state.game.polysemySelected;
    const correct = !skipped && question.options.every((option, i) => option.isCorrect === selected.has(i));
    const answer = question.options.filter(o => o.isCorrect).map(o => o.text).join('；');
    const result = skipped ? 'skipped' : correct ? 'correct' : 'wrong';
    if (!correct) state.game.wrongWords.add(word);
    setGameplayInputsEnabled(false);
    document.querySelectorAll('#choice-options button').forEach((button, i) => {
        const option = question.options[i];
        if (!option) return;
        markPolysemyChoice(button, option.isCorrect, selected.has(i));
    });
    const feedback = document.getElementById('choice-feedback');
    feedback.className = correct ? 'mt-4 text-green-500 font-bold' : skipped ? 'mt-4 text-orange-500 font-bold' : 'mt-4 text-red-500 font-bold';
    feedback.innerText = (skipped ? '已跳過' : correct ? '答對了！' : '答錯了') + '，答案：' + answer;
    const record = createAnswerRecord({word, result,
        userAnswer: question.options.filter((_, i) => selected.has(i)).map(o => o.text).join('；'),
        choices: question.options.map((o, i) => ({...o, isSelected: selected.has(i)}))});
    record.correctAnswer = answer;
    record.polysemy = {prompt: question.prompt, direction: question.direction, multiple: question.multiple};
    recordAnsweredQuestion(record);
    scheduleGameAdvance(correct ? 800 : 1500);
}

function loadChoiceQuestion() {
    const word = getCurrentWord();
    const total = state.game.currentWords.length;
    if (!word || total <= 0) {
        showView('practice');
        return;
    }
    state.game.viewingHistoryIndex = null;
    if (state.game.mode === 'choice-polysemy') { renderPolysemyQuestion(); return; }
    setPolysemyChrome();
    setProgressForIndex('choice', state.game.index, total);
    document.getElementById('choice-feedback').innerText = '';

    const isEnToCh = state.game.mode === 'choice-en-ch';
    document.getElementById('choice-question').innerText = isEnToCh ? word.english : formatMeaning(word.meanings);

    const pool = state.game.currentWords.length >= 5 ? state.game.currentWords : getEligibleChoiceWords();
    const candidates = pool.filter(candidate => candidate.id !== word.id && !excludedPracticeWordIds.has(candidate.id));
    const options = [word, ...shuffleArray(candidates).slice(0, 4)];
    state.game.currentChoiceOptions = shuffleArray(options);
    renderChoiceOptions(word, state.game.currentChoiceOptions, isEnToCh);
    setGameplayInputsEnabled(true);
    updateHistoryControls();
}

function renderChoiceOptions(word, options, isEnToCh) {
    const optionsContainer = document.getElementById('choice-options');
    optionsContainer.replaceChildren();
    options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'choice-btn w-full bg-white border-2 border-indigo-100 text-gray-700 font-bold py-4 rounded-xl text-lg shadow-sm hover:border-indigo-300';
        btn.innerText = isEnToCh ? formatMeaning(opt.meanings) : opt.english;
        btn.addEventListener('click', () => {
            if (!canAnswerCurrentQuestion() || getCurrentWord() !== word) return;
            setGameplayInputsEnabled(false);
            const allBtns = document.querySelectorAll('.choice-btn');
            allBtns.forEach(b => {
                b.disabled = true;
            });

            if (opt === word) {
                btn.classList.add('choice-correct');
                const feedback = document.getElementById('choice-feedback');
                feedback.className = 'mt-4 text-green-500 font-bold';
                feedback.innerText = '答對了！';
                recordAnsweredQuestion(createAnswerRecord({
                    word,
                    result: 'correct',
                    userAnswer: btn.innerText,
                    choices: options.map(choice => ({
                        text: isEnToCh ? formatMeaning(choice.meanings) : choice.english,
                        isCorrect: choice === word,
                        isSelected: choice === opt
                    }))
                }));
                scheduleGameAdvance(800);
            } else {
                btn.classList.add('choice-wrong');
                allBtns.forEach(b => {
                    if ((isEnToCh && b.innerText === formatMeaning(word.meanings)) ||
                        (!isEnToCh && b.innerText === word.english)) {
                        b.classList.add('choice-correct');
                    }
                });
                state.game.wrongWords.add(word);
                const feedback = document.getElementById('choice-feedback');
                feedback.className = 'mt-4 text-red-500 font-bold';
                feedback.innerText = '答錯了';
                recordAnsweredQuestion(createAnswerRecord({
                    word,
                    result: 'wrong',
                    userAnswer: btn.innerText,
                    choices: options.map(choice => ({
                        text: isEnToCh ? formatMeaning(choice.meanings) : choice.english,
                        isCorrect: choice === word,
                        isSelected: choice === opt
                    }))
                }));
                scheduleGameAdvance(1500);
            }
        });
        optionsContainer.appendChild(btn);
    });
}

function showHistoryEntry(entryIndex) {
    const entry = state.game.answeredHistory[entryIndex];
    if (!entry) return;
    captureCurrentSpellingDraft();
    state.game.viewingHistoryIndex = entryIndex;

    if (entry.mode === 'spelling') {
        showView('game-spelling');
        setProgressForIndex('spelling', entry.index, state.game.currentWords.length, true);
        const defArea = document.getElementById('spelling-definition-area');
        defArea.replaceChildren();
        parseMeaning(entry.meanings).forEach(part => {
            const wrap = document.createElement('div');
            wrap.className = 'flex flex-col items-center mb-3';
            const text = document.createElement('div');
            text.className = 'text-2xl font-extrabold text-gray-800 text-center';
            text.textContent = `${part.pos}：${part.text}`;
            wrap.append(text);
            defArea.appendChild(wrap);
        });
        document.getElementById('spelling-hint').innerText = entry.correctAnswer.split('').join(' ');
        document.getElementById('spelling-input').value = entry.userAnswer || '';
        document.getElementById('spelling-feedback').className = 'mt-4 text-gray-500 font-bold';
        document.getElementById('spelling-feedback').innerText = describeAnswerResult(entry.result);
        const answer = document.getElementById('spelling-review-answer');
        answer.textContent = `答案：${entry.correctAnswer}`;
        answer.classList.remove('hidden');
        setGameplayInputsEnabled(false);
    } else {
        showView('game-choice');
        setProgressForIndex('choice', entry.index, state.game.currentWords.length, true);
        const isEnToCh = entry.mode === 'choice-en-ch';
        setPolysemyChrome(entry.polysemy || null, true);
        document.getElementById('choice-question').innerText = entry.polysemy ? entry.polysemy.prompt : isEnToCh
            ? entry.word.english
            : formatMeaning(entry.word.meanings);
        const container = document.getElementById('choice-options');
        container.replaceChildren();
        entry.choices.forEach(choice => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.disabled = true;
            btn.className = 'choice-btn w-full bg-white border-2 border-indigo-100 text-gray-700 font-bold py-4 rounded-xl text-lg shadow-sm';
            btn.innerText = (entry.polysemy?.multiple ? (choice.isSelected ? '☑ ' : '☐ ') : '') + choice.text;
            if (entry.polysemy) {
                markPolysemyChoice(btn, choice.isCorrect, choice.isSelected);
            } else {
                if (choice.isCorrect) btn.classList.add('choice-correct');
                if (choice.isSelected && !choice.isCorrect) btn.classList.add('choice-wrong');
            }
            container.appendChild(btn);
        });
        document.getElementById('choice-feedback').className = 'mt-4 text-gray-500 font-bold';
        document.getElementById('choice-feedback').innerText = `${describeAnswerResult(entry.result)}，答案：${entry.correctAnswer}`;
    }
    setGameplayInputsEnabled(false);
    updateHistoryControls();
}

function describeAnswerResult(result) {
    if (result === 'correct') return '這題答對';
    if (result === 'correct-after-wrong') return '這題曾答錯，最後答對';
    if (result === 'skipped') return '這題跳過';
    return '這題答錯';
}

function showCurrentQuestion() {
    if (state.game.isFinished) return;
    state.game.viewingHistoryIndex = null;
    if (state.game.index >= state.game.currentWords.length) {
        endGame(false);
        return;
    }
    if (state.game.answeredHistory[state.game.index]) {
        showHistoryEntry(state.game.index);
        return;
    }
    if (state.game.mode === 'spelling') {
        showView('game-spelling');
        loadSpellingWord();
        return;
    }
    showView('game-choice');
    if (state.game.mode === 'choice-polysemy') { renderPolysemyQuestion(); return; }
    setPolysemyChrome();
    const word = getCurrentWord();
    if (!state.game.currentChoiceOptions.length) {
        loadChoiceQuestion();
        return;
    }
    setProgressForIndex('choice', state.game.index, state.game.currentWords.length);
    document.getElementById('choice-question').innerText = state.game.mode === 'choice-en-ch'
        ? word.english
        : formatMeaning(word.meanings);
    document.getElementById('choice-feedback').innerText = '';
    renderChoiceOptions(word, state.game.currentChoiceOptions, state.game.mode === 'choice-en-ch');
    setGameplayInputsEnabled(true);
    updateHistoryControls();
}

function navigateHistory(direction) {
    if (state.game.isFinished) return;
    if (direction === 'current') {
        showCurrentQuestion();
        return;
    }
    const history = state.game.answeredHistory;
    const current = state.game.viewingHistoryIndex;
    const target = direction === 'prev'
        ? (current === null ? history.length - 1 : current - 1)
        : (current === null ? null : current + 1);
    if (target === null || target < 0 || target >= history.length || !history[target]) return;
    showHistoryEntry(target);
}

function formatMeaning(meanings) {
    return parseMeaning(meanings).map(group => `${group.pos}：${group.text}`).join('\n');
}

function handleWrongAnswer(element) {
    const fbId = state.game.mode.startsWith('choice') ? 'choice-feedback' : 'spelling-feedback';
    const feedback = document.getElementById(fbId);
    feedback.className = 'mt-4 text-red-500 font-bold';
    feedback.innerText = '答錯了';
    element.classList.add('shake');
    setTimeout(() => element.classList.remove('shake'), 400);
    state.game.currentHadMistake = true;
    state.game.wrongWords.add(state.game.currentWords[state.game.index]);
}

// A delayed answer can advance its question only once, within the same live session.
function scheduleGameAdvance(delay) {
    const generation = gameGeneration;
    const session = authSessionGeneration;
    const index = state.game.index;
    setTimeout(() => {
        if (generation === gameGeneration && session === authSessionGeneration
            && index === state.game.index && !state.game.isFinished) nextQuestion();
    }, delay);
}

function nextQuestion() {
    if (state.game.isFinished) return;
    const viewingHistory = isReviewingHistory();
    state.game.currentChoiceOptions = [];
    state.game.polysemyQuestion = null;
    state.game.polysemySelected = new Set();
    state.game.currentHadMistake = false;
    state.game.index++;
    if (state.game.index < state.game.currentWords.length) {
        if (viewingHistory) {
            updateHistoryControls();
            return;
        }
        if (state.game.mode === 'spelling') loadSpellingWord();
        else loadChoiceQuestion();
    } else {
        endGame(false);
    }
}

function endGame(isAborted = false) {
    gameGeneration += 1;
    state.game.isFinished = true;
    setGameplayInputsEnabled(false);
    if (!state.game.currentWords.length) {
        showView('practice');
        return;
    }
    setElementVisible(document.getElementById('view-game-spelling'), false);
    setElementVisible(document.getElementById('view-game-choice'), false);
    setElementVisible(document.getElementById('view-game-result'), true);

    document.getElementById('result-title').innerText = isAborted ? '練習已結算' : '練習完成！';
    document.getElementById('result-icon').innerText = isAborted ? '📌' : '🎉';

    const newFolderInput = document.getElementById('result-new-folder-name');
    if (newFolderInput) newFolderInput.value = '';
    renderResultFolderOptions();
    renderResultWordList();
}

// Keep results mutually exclusive. An incorrect first attempt (including a
// later correct spelling), a skip, or a pending mistake remains a wrong item.
function getResultWordGroups() {
    const current = new Map(state.words.map(word => [getWordKey(word), word]));
    const wrongIds = new Set(Array.from(state.game.wrongWords, getWordKey));
    const correctIds = new Set();
    for (const entry of state.game.answeredHistory) {
        if (!entry?.word) continue;
        const id = getWordKey(entry.word);
        if (entry.result === 'correct') correctIds.add(id);
        else if (['wrong', 'skipped', 'correct-after-wrong'].includes(entry.result)) wrongIds.add(id);
    }
    return {
        wrong: [...wrongIds].map(id => current.get(id)).filter(Boolean),
        correct: [...correctIds].filter(id => !wrongIds.has(id)).map(id => current.get(id)).filter(Boolean)
    };
}

function getSelectedResultIds() {
    return new Set(state.game.reviewSelection.map(getWordKey));
}

function getSelectedWrongResultIds() {
    const selected = getSelectedResultIds();
    return new Set(getResultWordGroups().wrong.map(getWordKey).filter(id => selected.has(id)));
}

function renderResultWordList(selectedWordIds = null) {
    const groups = getResultWordGroups();
    const checkedIds = selectedWordIds || new Set(groups.wrong.map(getWordKey));
    state.game.reviewSelection = [];
    document.getElementById('result-stat').innerText = `錯誤/跳過：${groups.wrong.length} 個`;
    document.getElementById('result-correct-stat').innerText = `答對：${groups.correct.length} 個`;
    for (const [group, listId, emptyText] of [
        ['correct', 'result-correct-items', '本次沒有答對的單字。'],
        ['wrong', 'result-skipped-items', '本次沒有答錯或跳過的單字。']
    ]) {
        const list = document.getElementById(listId);
        list.replaceChildren();
        if (!groups[group].length) {
            const li = document.createElement('li');
            li.className = 'p-4 text-center text-gray-500';
            li.textContent = emptyText;
            list.appendChild(li);
        } else {
            groups[group].forEach((word, idx) => {
                const checked = checkedIds.has(getWordKey(word));
                if (checked) state.game.reviewSelection.push(word);
                list.appendChild(createReviewItem(word, idx, checked, group));
            });
        }
    }
    updateResultActionButtons();
}

function setResultGroupChecked(group, checked) {
    const groups = getResultWordGroups();
    const words = group === 'all' ? [...groups.correct, ...groups.wrong] : groups[group] || [];
    const selected = getSelectedResultIds();
    for (const word of words) {
        const id = getWordKey(word);
        if (checked) selected.add(id);
        else selected.delete(id);
    }
    renderResultWordList(selected);
}

function canAssignWordsToFolder(key) {
    return typeof key === 'string' && (key.startsWith('folder:') || key.startsWith('lesson:'));
}

function getAssignableResultFolderIds() {
    return state.folderIds.filter(canAssignWordsToFolder);
}

function renderResultFolderOptions(selectedFolderId = '') {
    refreshFolders();
    const select = document.getElementById('result-folder-select');
    if (!select) return;

    const folderIds = getAssignableResultFolderIds();
    const placeholder = new Option(folderIds.length ? '選擇現有資料夾' : '目前沒有可選資料夾', '');
    select.replaceChildren(placeholder);
    folderIds.forEach(folderId => {
        select.appendChild(new Option(getFolderPathLabel(folderId), folderId));
    });
    select.disabled = folderIds.length === 0;
    if (selectedFolderId && folderIds.includes(selectedFolderId)) select.value = selectedFolderId;
    updateResultActionButtons();
}

function updateResultActionButtons() {
    const groups = getResultWordGroups();
    const selected = getSelectedResultIds();
    const hasSelection = selected.size > 0;
    const saveReviewButton = document.getElementById('btn-save-review');
    if (saveReviewButton) saveReviewButton.disabled = !getSelectedWrongResultIds().size;
    const summary = document.getElementById('result-selection-summary');
    if (summary) summary.textContent = `已選 ${selected.size} 個單字（答對 ${groups.correct.filter(w => selected.has(getWordKey(w))).length}／答錯 ${groups.wrong.filter(w => selected.has(getWordKey(w))).length}）`;
    for (const [group, words] of Object.entries({ ...groups, all: [...groups.correct, ...groups.wrong] })) {
        const count = words.filter(word => selected.has(getWordKey(word))).length;
        const select = document.getElementById('btn-result-select-' + group);
        const clear = document.getElementById('btn-result-clear-' + group);
        if (select) select.disabled = count === words.length;
        if (clear) clear.disabled = count === 0;
    }

    const folderSelect = document.getElementById('result-folder-select');
    const newFolderInput = document.getElementById('result-new-folder-name');
    const saveFolderButton = document.getElementById('btn-save-result-folder');
    const hasDestination = !!folderSelect?.value || !!newFolderInput?.value.trim();
    if (saveFolderButton) saveFolderButton.disabled = !hasSelection || !hasDestination;
}

function handleResultFolderSelectChange() {
    const select = document.getElementById('result-folder-select');
    const input = document.getElementById('result-new-folder-name');
    if (select?.value && input) input.value = '';
    updateResultActionButtons();
}

function handleResultNewFolderInput() {
    const select = document.getElementById('result-folder-select');
    const input = document.getElementById('result-new-folder-name');
    if (input?.value.trim() && select) select.value = '';
    updateResultActionButtons();
}

function syncResultWordReferences() {
    const currentWordsById = new Map(state.words.map(word => [getWordKey(word), word]));
    state.game.wrongWords = new Set(Array.from(state.game.wrongWords)
        .map(word => currentWordsById.get(getWordKey(word)))
        .filter(Boolean));
    state.game.reviewSelection = state.game.reviewSelection
        .map(word => currentWordsById.get(getWordKey(word)))
        .filter(Boolean);
}

function createReviewItem(w, idx, checked = true, group = 'wrong') {
    const li = document.createElement('li');
    li.className = 'bg-white p-3 rounded-xl border border-gray-100 shadow-sm';
    li.dataset.wordId = getWordKey(w);

    const rowWrap = document.createElement('div');
    rowWrap.className = 'flex items-center gap-3';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `${group === 'wrong' ? 'review-chk' : 'correct-chk'}-${idx}`;
    checkbox.className = 'w-6 h-6 text-indigo-600 rounded flex-none';
    checkbox.checked = checked;
    checkbox.setAttribute('aria-label', `選取 ${w.english}`);
    checkbox.addEventListener('change', () => toggleResultItem(w, checkbox.checked));

    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col flex-1 min-w-0';
    const row = document.createElement('div');
    row.className = 'flex items-center gap-2 flex-wrap';
    const en = document.createElement('span');
    en.className = 'text-indigo-600 font-black text-lg break-all';
    en.textContent = w.english;
    row.appendChild(en);

    if (w.isWrong) {
        const badge = document.createElement('span');
        badge.dataset.reviewFolderBadge = 'wrong';
        badge.className = 'text-xs bg-red-100 text-red-500 px-1 rounded flex-none';
        badge.textContent = '已在待複習';
        row.appendChild(badge);
    }

    const mean = document.createElement('span');
    mean.className = 'text-gray-500 text-sm truncate';
    mean.textContent = getMeaningWithPartOfSpeech(w);
    wrap.append(row, mean);

    rowWrap.append(checkbox, wrap);
    li.append(rowWrap);
    return li;
}

function toggleResultItem(word, checked) {
    const id = getWordKey(word);
    state.game.reviewSelection = state.game.reviewSelection.filter(w => getWordKey(w) !== id);
    if (checked) state.game.reviewSelection.push(word);
    updateResultActionButtons();
}

async function saveReviewWords() {
    if (!requireLoginForChange()) return;
    const selectedWordIds = getSelectedWrongResultIds();
    if (!selectedWordIds.size) {
        alert('請至少選擇一個答錯或跳過的單字。');
        return;
    }
    const allSelectedIds = getSelectedResultIds();
    const alreadyApplied = new Set(state.words
        .filter(word => selectedWordIds.has(getWordKey(word)) && word.isWrong)
        .map(getWordKey));
    const ok = await commitUserMutation(model => {
        selectedWordIds.forEach(id => updatePersonalWord(model, id, { isWrong: true }));
    });
    if (!ok) return;
    syncResultWordReferences();
    renderResultWordList(allSelectedIds);
    const count = state.words.filter(word =>
        selectedWordIds.has(getWordKey(word)) &&
        word.isWrong &&
        !alreadyApplied.has(getWordKey(word))
    ).length;

    alert(count > 0
        ? `已將 ${count} 個單字加入待複習。`
        : '所選單字已在待複習中。');
}

async function saveResultWordsToFolder() {
    if (!requireLoginForChange()) return;
    if (!state.game.reviewSelection.length) {
        alert('請至少選擇一個單字。');
        return;
    }

    const folderSelect = document.getElementById('result-folder-select');
    const newFolderInput = document.getElementById('result-new-folder-name');
    const selectedFolderId = folderSelect?.value || '';
    const newFolderName = newFolderInput?.value.trim() || '';

    if (!selectedFolderId && !newFolderName) {
        alert('請選擇現有資料夾，或輸入新資料夾名稱。');
        return;
    }
    if (selectedFolderId && newFolderName) {
        alert('請選擇現有資料夾或建立新資料夾，二選一。');
        return;
    }

    let targetFolderId = selectedFolderId;
    let createdFolder = false;
    if (newFolderName) {
        const validation = validateFolderName(newFolderName);
        if (!validation.valid) {
            alert(validation.message);
            return;
        }
        targetFolderId = validation.name;
        createdFolder = true;
    } else if (!getAssignableResultFolderIds().includes(selectedFolderId)) {
        alert('所選資料夾已不存在，請重新選擇。');
        renderResultFolderOptions();
        return;
    }

    const selectedWordIds = new Set(state.game.reviewSelection.map(getWordKey));
    const addedCount = state.words.filter(word =>
        selectedWordIds.has(getWordKey(word)) && !getWordSourceFolderIds(word).includes(targetFolderId)
    ).length;
    const ok = await commitUserMutation(model => {
        if (createdFolder) targetFolderId = createPersonalFolder(model, targetFolderId);
        selectedWordIds.forEach(id => {
            const word = model.getEffectiveWord(id);
            if (word) setWordGroups(model, id, [...getWordGroupIds(word), targetFolderId]);
        });
    });
    if (!ok) return;

    syncResultWordReferences();
    renderResultWordList(selectedWordIds);
    if (newFolderInput) newFolderInput.value = '';
    renderResultFolderOptions(targetFolderId);

    const displayName = getFolderDisplayName(targetFolderId);
    if (createdFolder) {
        alert(`已建立「${displayName}」，並將 ${addedCount} 個單字加入此資料夾。`);
    } else if (addedCount > 0) {
        alert(`已將 ${addedCount} 個單字加入「${displayName}」，原有資料夾不變。`);
    } else {
        alert(`所選單字已在「${displayName}」中。`);
    }
}

function openSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;

    const bgmEnabledEl = document.getElementById('settings-bgm-enabled');
    const bgmVolumeEl = document.getElementById('settings-bgm-volume');
    const bgmVolumeLabel = document.getElementById('settings-bgm-volume-value');
    const speechVolumeEl = document.getElementById('settings-speech-volume');
    const speechVolumeLabel = document.getElementById('settings-speech-volume-value');
    const bgmSelectEl = document.getElementById('settings-bgm-select');

    if (bgmSelectEl && !bgmSelectEl.options.length) {
        BGM_TRACKS.forEach(track => bgmSelectEl.appendChild(new Option(track.name, track.id)));
    }
    if (bgmEnabledEl) bgmEnabledEl.checked = !!state.settings.bgmEnabled;
    if (bgmVolumeEl) {
        const v = Math.round(clamp01(state.settings.bgmVolume) * 100);
        bgmVolumeEl.value = v;
        if (bgmVolumeLabel) bgmVolumeLabel.textContent = v + '%';
    }
    if (speechVolumeEl) {
        const v = Math.round(clamp01(state.settings.speechVolume) * 100);
        speechVolumeEl.value = v;
        if (speechVolumeLabel) speechVolumeLabel.textContent = v + '%';
    }
    if (bgmSelectEl) bgmSelectEl.value = state.settings.selectedBgmId;
    const recovery = document.getElementById('btn-export-recovery');
    setElementVisible(recovery, !!state.recovery?.backupId);
    const recoveryNote = document.getElementById('recovery-note');
    if (recoveryNote) recoveryNote.textContent = state.recovery?.conflictCount
        ? `有 ${state.recovery.conflictCount} 項舊資料合併或不確定紀錄，原始內容已保留，可下載備份檢查。`
        : '舊資料的原始內容已保留，可下載備份。';
    setElementVisible(recoveryNote, !!state.recovery?.backupId);
    openModal(modal, '#settings-bgm-enabled');
}

async function exportMigrationRecovery() {
    if (!requireLoginForChange()) return;
    const user = currentUser, generation = authSessionGeneration;
    try {
        const backup = await getPersistence().exportRecovery(user, { assertCurrent: () => assertCurrentUserSession(user, generation) });
        assertCurrentUserSession(user, generation);
        if (!backup) { alert('目前沒有需要下載的遷移備份。'); return; }
        const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url; link.download = 'wordking-personal-recovery.json'; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
        if (isCurrentUserSession(user, generation)) alert(publicErrorMessage(error, '下載備份失敗，請稍後再試。'));
    }
}

async function closeSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (!modal || modal.dataset.busy === 'true') return;
    modal.dataset.busy = 'true';
    try {
        await saveSettingsFromUI();
    } finally {
        modal.dataset.busy = 'false';
        closeModal(modal);
    }
}

function getSettingsDraftFromUI() {
    const bgmEnabledEl = document.getElementById('settings-bgm-enabled');
    const bgmVolumeEl = document.getElementById('settings-bgm-volume');
    const speechVolumeEl = document.getElementById('settings-speech-volume');
    const bgmSelectEl = document.getElementById('settings-bgm-select');

    const nextSettings = cloneSettings(state.settings);
    if (bgmEnabledEl) nextSettings.bgmEnabled = !!bgmEnabledEl.checked;
    if (bgmVolumeEl) nextSettings.bgmVolume = clamp01((parseInt(bgmVolumeEl.value, 10) || 0) / 100);
    if (speechVolumeEl) nextSettings.speechVolume = clamp01((parseInt(speechVolumeEl.value, 10) || 0) / 100);
    if (bgmSelectEl && bgmSelectEl.value) nextSettings.selectedBgmId = bgmSelectEl.value;
    return nextSettings;
}

async function saveSettingsFromUI() {
    const nextSettings = getSettingsDraftFromUI();
    const ok = await commitUserMutation(model => model.setSettings(nextSettings), {
        requireAuth: false,
        afterRollback: applyBgmSettingsToElement
    });
    applyBgmSettingsToElement();
    return ok;
}

function updateBgmVolumeFromSlider(value) {
    const v = Math.max(0, Math.min(100, parseInt(value, 10) || 0));
    const previewVolume = clamp01(v / 100);
    const label = document.getElementById('settings-bgm-volume-value');
    if (label) label.textContent = v + '%';

    const audio = state.audio && state.audio.bgmElement;
    if (audio) {
        audio.volume = bgmDucking.isDucking
            ? clamp01(previewVolume * bgmDucking.ratio)
            : previewVolume;
    }
}

function updateSpeechVolumeFromSlider(value) {
    const v = Math.max(0, Math.min(100, parseInt(value, 10) || 0));
    const label = document.getElementById('settings-speech-volume-value');
    if (label) label.textContent = v + '%';
}

function toggleBgmEnabledFromCheckbox() {
    applyBgmSettingsToElement(getSettingsDraftFromUI());
}

function changeBgmTrackFromSelect() {
    applyBgmSettingsToElement(getSettingsDraftFromUI());
}

async function confirmReset() {
    if (!requireLoginForChange()) return;
    if (!confirm('確定要重置全部雲端個人資料？這會清除新增單字、待複習狀態、資料夾與設定。')) return;
    const ok = await commitUserMutation(model => model.reset({ settings: cloneSettings(DEFAULT_SETTINGS) }));
    if (!ok) return;
    resetPracticeSelection();
    clearPracticeSession();
    applyBgmSettingsToElement();
    showView(new URL(window.location).searchParams.get('page') || 'home');
}

function updateAuthUI(user) {
    const loginBtn = document.getElementById('btn-login');
    const logoutBtn = document.getElementById('btn-logout');
    const syncBtn = document.getElementById('btn-sync');
    const userSpan = document.getElementById('user-email');
    const homeSyncStatus = document.getElementById('home-sync-status');
    if (homeSyncStatus) {
        homeSyncStatus.textContent = offlinePublicMode
            ? '目前僅使用公用單字；登入與個人資料同步需恢復連線並重新載入。'
            : user
            ? (pendingRemoteRevision > cloudRevision
                ? '雲端有其他分頁或裝置的新資料，請重新載入。'
                : '你的自訂單字、資料夾與待複習狀態會自動同步至雲端。')
            : '登入後即可新增單字，並同步你的資料夾與待複習狀態。';
    }
    if (!loginBtn || !logoutBtn || !syncBtn || !userSpan) return;

    if (user) {
        setElementVisible(loginBtn, false);
        setElementVisible(logoutBtn, true);
        setElementVisible(syncBtn, true);
        setElementVisible(userSpan, true);
        userSpan.textContent = user.email || user.displayName || '已登入';
        logoutBtn.disabled = isLoggingOut || isSyncing || isCloudLoading || activeCloudWrites > 0;
        logoutBtn.textContent = isLoggingOut ? '登出中...' : '登出';
        syncBtn.disabled = isSyncing || isLoggingOut || isCloudLoading || activeCloudWrites > 0;
        syncBtn.textContent = isSyncing
            ? '☁ 重新載入中...'
            : (isCloudLoading
                ? '☁ 載入中...'
                : (pendingRemoteRevision > cloudRevision ? '☁ 有新資料' : '☁ 重新載入'));
    } else {
        setElementVisible(loginBtn, true);
        setElementVisible(logoutBtn, false);
        setElementVisible(syncBtn, false);
        setElementVisible(userSpan, false);
        userSpan.textContent = '';
        loginBtn.disabled = offlinePublicMode || browserIsOffline() || isLoggingIn || isLoggingOut;
        loginBtn.textContent = offlinePublicMode ? '離線練習中' : (isLoggingIn ? '登入中...' : '登入');
    }
}

async function firebaseLogin() {
    if (offlinePublicMode || browserIsOffline()) {
        alert(SAFE_ERROR_MESSAGES['offline-public-mode']);
        return;
    }
    if (currentUser || auth.currentUser || isLoggingIn || isLoggingOut) return;
    isLoggingIn = true;
    updateAuthUI(null);
    let popupCompleted = false;
    try {
        await signInWithPopup(auth, provider);
        popupCompleted = true;
    } catch (err) {
        if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err?.code)) {
            logAppError('sign-in', err);
            alert(publicErrorMessage(err, '登入未完成，請稍後重試。'));
        }
    } finally {
        if (!popupCompleted) isLoggingIn = false;
        updateAuthUI(currentUser);
    }
}

async function firebaseLogout() {
    if (!currentUser || isLoggingOut || isLoggingIn || isSyncing || isCloudLoading || activeCloudWrites > 0) return;
    isLoggingOut = true;
    updateAuthUI(currentUser);
    let logoutCompleted = false;
    try {
        await signOut(auth);
        logoutCompleted = true;
    } catch (err) {
        logAppError('sign-out', err);
        alert(publicErrorMessage(err, '登出未完成，請重試。'));
    } finally {
        if (!logoutCompleted) isLoggingOut = false;
        updateAuthUI(currentUser);
    }
}

function withTimeout(promise, timeoutMs, timeoutMessage) {
    let timeoutId;
    const timeout = new Promise((resolve, reject) => {
        timeoutId = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}

async function syncCloudNow() {
    if (isSyncing || isLoggingOut || isLoggingIn || activeCloudWrites > 0) return;
    if (!requireLoginForChange()) return;
    if (isCloudLoading) {
        alert('雲端資料仍在載入，請稍候再同步。');
        return;
    }
    isSyncing = true;
    const syncUser = currentUser;
    const sessionGeneration = authSessionGeneration;
    updateAuthUI(currentUser);
    try {
        const loaded = await loadFromCloud(syncUser);
        if (!isCurrentUserSession(syncUser, sessionGeneration)) return;
        if (loaded) {
            applyBgmSettingsToElement();
            rerenderVisibleView();
            finishAppLoading();
            alert('已重新載入雲端最新資料。');
        }
    } catch (err) {
        if (!isCurrentUserSession(syncUser, sessionGeneration)) return;
        logAppError('reload-user-data', err);
    } finally {
        if (isCurrentUserSession(syncUser, sessionGeneration)) {
            isSyncing = false;
            updateAuthUI(currentUser);
        }
    }
}

function rerenderVisibleView() {
    const visible = Array.from(document.querySelectorAll('main > div')).find(div => !div.classList.contains('hidden'));
    if (!visible) return;
    if (visible.id === 'view-library') renderLibrary();
    if (visible.id === 'view-word-list') {
        const listTitle = document.getElementById('list-title');
        renderWordList(listTitle.dataset.folderId || listTitle.innerText);
    }
    if (visible.id === 'view-practice') renderPracticeOptions();
}

function bindStaticEvents() {
    document.getElementById('app-loading-retry')?.addEventListener('click', retryAppLoading);
    document.getElementById('app-loading-offline')?.addEventListener('click', () => void enterOfflinePublicMode());
    document.getElementById('btn-home-brand')?.addEventListener('click', () => navigateTo('home'));
    document.getElementById('btn-settings')?.addEventListener('click', openSettingsModal);
    const searchInput = document.getElementById('search-input');
    searchInput?.addEventListener('input', handleSearchInput);
    searchInput?.addEventListener('keydown', handleSearchKeydown);
    searchInput?.addEventListener('focus', handleSearchFocus);
    searchInput?.addEventListener('compositionstart', handleSearchCompositionStart);
    searchInput?.addEventListener('compositionend', handleSearchCompositionEnd);
    searchInput?.addEventListener('transitionend', positionSearchSuggestions);
    document.getElementById('btn-search')?.addEventListener('click', searchWord);
    document.addEventListener('pointerdown', handleSearchOutsidePointerDown);
    window.addEventListener('resize', positionSearchSuggestions);

    document.getElementById('btn-login')?.addEventListener('click', firebaseLogin);
    document.getElementById('btn-logout')?.addEventListener('click', firebaseLogout);
    document.getElementById('btn-sync')?.addEventListener('click', syncCloudNow);

    const navButtons = document.querySelectorAll('nav .grid button');
    navButtons[0]?.addEventListener('click', () => navigateTo('home'));
    navButtons[1]?.addEventListener('click', () => navigateTo('library'));
    navButtons[2]?.addEventListener('click', () => navigateTo('practice'));

    document.getElementById('btn-reset-all')?.addEventListener('click', confirmReset);
    document.getElementById('btn-restore-hidden')?.addEventListener('click', restoreHiddenWords);
    document.getElementById('btn-export-recovery')?.addEventListener('click', exportMigrationRecovery);

    document.getElementById('btn-home-library')?.addEventListener('click', () => navigateTo('library'));
    document.getElementById('btn-home-practice')?.addEventListener('click', () => navigateTo('practice'));

    document.getElementById('btn-library-back')?.addEventListener('click', () => {
        if (!state.currentLibraryFolder) return navigateTo('home');
        openLibraryFolder(getResolvedFolderParents()[state.currentLibraryFolder] || '');
    });
    document.getElementById('btn-word-list-back')?.addEventListener('click', () => navigateTo('library'));

    document.getElementById('btn-edit-folders')?.addEventListener('click', toggleEditMode);
    document.getElementById('btn-add-word')?.addEventListener('click', () => openAddModal());
    document.getElementById('btn-empty-add-word')?.addEventListener('click', () => openAddModal());

    document.getElementById('btn-create-folder')?.addEventListener('click', openNewFolderModal);
    document.getElementById('btn-finish-folder-edit')?.addEventListener('click', toggleEditMode);

    document.getElementById('btn-practice-back')?.addEventListener('click', () => {
        openPracticeFolder(state.folderParents[currentPracticeFolder] || '');
    });
    document.getElementById('practice-select-all')?.addEventListener('change', event => toggleAllPracticeWords(event.target.checked));
    document.getElementById('btn-practice-exclude-review')?.addEventListener('click', excludeReviewPracticeWords);
    document.getElementById('btn-practice-clear-exclusions')?.addEventListener('click', clearPracticeExclusions);
    document.getElementById('btn-practice-exclude-scope')?.addEventListener('click', () => setPracticeScopeExcluded(currentPracticeFolder, true));
    document.getElementById('btn-practice-restore-scope')?.addEventListener('click', () => setPracticeScopeExcluded(currentPracticeFolder, false));

    document.querySelectorAll('#view-practice [data-start-mode]').forEach(button => {
        button.addEventListener('click', () => startGame(button.dataset.startMode));
    });

    document.querySelectorAll('#view-game-spelling button, #view-game-choice button').forEach(btn => {
        if (btn.textContent.includes('離開並結算')) btn.addEventListener('click', quitGameAndSave);
    });
    document.querySelectorAll('[data-game-nav]').forEach(btn => {
        btn.addEventListener('click', () => navigateHistory(btn.dataset.gameNav));
    });
    document.getElementById('spelling-input')?.addEventListener('keydown', event => {
        if (event.key === 'Enter') checkSpellingAnswer();
    });
    document.getElementById('btn-spelling-submit')?.addEventListener('click', checkSpellingAnswer);
    document.getElementById('btn-spelling-skip')?.addEventListener('click', skipSpellingWord);
    document.getElementById('btn-choice-skip')?.addEventListener('click', skipChoiceQuestion);
    document.getElementById('btn-polysemy-submit')?.addEventListener('click', () => finishPolysemyQuestion());

    document.getElementById('btn-save-review')?.addEventListener('click', saveReviewWords);
    for (const group of ['correct', 'wrong', 'all']) {
        document.getElementById('btn-result-select-' + group)?.addEventListener('click', () => setResultGroupChecked(group, true));
        document.getElementById('btn-result-clear-' + group)?.addEventListener('click', () => setResultGroupChecked(group, false));
    }
    document.getElementById('result-folder-select')?.addEventListener('change', handleResultFolderSelectChange);
    document.getElementById('btn-add-meaning-group')?.addEventListener('click', () => addMeaningGroup());
    document.getElementById('btn-add-word-folder')?.addEventListener('click', stageNewWordFolder);
    document.getElementById('result-new-folder-name')?.addEventListener('input', handleResultNewFolderInput);
    document.getElementById('btn-save-result-folder')?.addEventListener('click', saveResultWordsToFolder);
    document.getElementById('btn-result-return')?.addEventListener('click', () => navigateTo('practice'));

    const addButtons = document.querySelectorAll('#add-modal .grid button');
    addButtons[0]?.addEventListener('click', closeAddModal);
    addButtons[1]?.addEventListener('click', saveNewWord);

    document.getElementById('btn-rename-folder')?.addEventListener('click', prepareRenameFolder);
    document.getElementById('btn-move-folder')?.addEventListener('click', moveLibraryFolder);
    document.getElementById('btn-delete-folder')?.addEventListener('click', () => prepareDeleteFolder(false));
    document.getElementById('btn-delete-folder-words')?.addEventListener('click', () => prepareDeleteFolder(true));
    document.getElementById('btn-close-folder-action')?.addEventListener('click', closeActionModal);

    const renameButtons = document.querySelectorAll('#rename-modal .grid button');
    renameButtons[0]?.addEventListener('click', closeRenameModal);
    renameButtons[1]?.addEventListener('click', executeRename);

    const confirmButtons = document.querySelectorAll('#confirm-modal .grid button');
    confirmButtons[0]?.addEventListener('click', closeConfirmModal);
    confirmButtons[1]?.addEventListener('click', executeDelete);

    const newFolderButtons = document.querySelectorAll('#new-folder-modal .grid button');
    newFolderButtons[0]?.addEventListener('click', closeNewFolderModal);
    newFolderButtons[1]?.addEventListener('click', confirmNewFolder);

    document.getElementById('settings-bgm-enabled')?.addEventListener('change', event => toggleBgmEnabledFromCheckbox(event.currentTarget.checked));
    document.getElementById('settings-bgm-select')?.addEventListener('change', event => changeBgmTrackFromSelect(event.currentTarget.value));
    document.getElementById('settings-bgm-volume')?.addEventListener('input', event => updateBgmVolumeFromSlider(event.currentTarget.value));
    document.getElementById('settings-speech-volume')?.addEventListener('input', event => updateSpeechVolumeFromSlider(event.currentTarget.value));
    document.querySelector('#settings-modal .space-y-6 > button:last-child')?.addEventListener('click', closeSettingsModal);
}

function ensurePublicDataLoaded() {
    if (publicDataReady) return Promise.resolve();
    if (!publicDataPromise) {
        publicDataPromise = withTimeout(
            loadDefaultWordDatabase(),
            SYNC_TIMEOUT_MS,
            '公用單字資料載入逾時，請確認網路後重試。'
        ).then(() => {
            publicDataReady = true;
        }).catch(error => {
            publicDataPromise = null;
            throw error;
        });
    }
    return publicDataPromise;
}

async function handleAuthStateChanged(user) {
    if (browserIsOffline()) setOfflinePublicMode();
    if (offlinePublicMode) user = null;
    const sessionGeneration = ++authSessionGeneration;
    cloudLoadGeneration += 1;
    stopUserRevisionListener();
    authReady = true;
    currentUser = user;
    cloudRevision = 0;
    pendingRemoteRevision = 0;
    activeCloudWrites = 0;
    isCloudLoading = true;
    isSyncing = false;
    isLoggingIn = false;
    isLoggingOut = false;
    isFolderDeleting = false;
    beginAppLoading('正在確認公用單字與個人資料，請稍等。');
    clearPersonalSessionData();
    updateAuthUI(user);
    try {
        // Both requests may start early, but personal migration always waits for the catalog.
        await ensurePublicDataLoaded();
        if (!isCurrentUserSession(user, sessionGeneration)) return;
        if (user) {
            const loaded = await loadFromCloud(user);
            if (!loaded || !isCurrentUserSession(user, sessionGeneration)) return;
            startUserRevisionListener(user);
        } else {
            resetToDefaultState();
            isUserDataReady = true;
            isCloudLoading = false;
        }
        if (!isCurrentUserSession(user, sessionGeneration)) return;
        applyBgmSettingsToElement();
        const query = new URL(window.location).searchParams;
        const requestedPage = query.get('page') || 'home';
        const page = !hasDisplayedSession && ['home', 'library', 'practice'].includes(requestedPage)
            ? requestedPage : 'home';
        hasDisplayedSession = true;
        const folder = page === 'library' ? query.get('folder') || '' : '';
        if (folder) {
            const exists = openLibraryFolder(folder, { pushHistory: false });
            writeNavigationHistory(page, exists ? folder : '', true);
        } else {
            showView(page);
            writeNavigationHistory(page, '', true);
        }
        updateAuthUI(currentUser);
        finishAppLoading();
    } catch (error) {
        if (!isCurrentUserSession(user, sessionGeneration)) return;
        isCloudLoading = false;
        clearPersonalSessionData();
        updateAuthUI(currentUser);
        logAppError('load-account', error);
        failAppLoading((publicDataReady && user ? '個人資料未能載入，尚未完成同步。' : '公用單字資料未能載入。') +
            publicErrorMessage(error, '請確認網路後重試。'));
    }
}

function retryAppLoading() {
    if (offlinePublicMode && !browserIsOffline()) {
        window.location.reload();
        return;
    }
    if (!authReady) {
        window.location.reload();
        return;
    }
    if (isCloudLoading) return;
    void handleAuthStateChanged(auth.currentUser);
}

async function bootstrap() {
    try {
        if (isEmbeddedContext()) {
            const notice = document.createElement('main');
            notice.className = 'p-6 text-center text-indigo-900';
            const message = document.createElement('p');
            message.textContent = '為保護登入與個人資料，請直接開啟單字王。';
            const link = document.createElement('a');
            link.href = new URL('./', window.location).href;
            link.target = '_top';
            link.rel = 'noopener';
            link.textContent = '開啟單字王';
            notice.append(message, link);
            document.body.replaceChildren(notice);
            document.body.setAttribute('aria-busy', 'false');
            return;
        }
        initializeModalAccessibility();
        bindStaticEvents();
        window.addEventListener('offline', () => void enterOfflinePublicMode());
        setupAudioSystem();
        setupBgmAutoplayUnlock();
        beginAppLoading('正在載入公用單字並確認登入狀態，請稍等。');
        void ensurePublicDataLoaded().catch(() => {});
        if (offlinePublicMode || browserIsOffline()) {
            setOfflinePublicMode();
            await handleAuthStateChanged(null);
            return;
        }
        // Shared-device protection: tokens are kept for this window, not indefinitely.
        try {
            await setPersistence(auth, browserSessionPersistence);
        } catch {
            await setPersistence(auth, inMemoryPersistence);
        }
        if (offlinePublicMode || browserIsOffline()) {
            await enterOfflinePublicMode();
            return;
        }
        onAuthStateChanged(auth, user => {
            if (!offlinePublicMode) void handleAuthStateChanged(user);
        }, error => {
            if (offlinePublicMode) return;
            authSessionGeneration += 1;
            cloudLoadGeneration += 1;
            stopUserRevisionListener();
            authReady = false;
            currentUser = null;
            isCloudLoading = false;
            clearPersonalSessionData();
            updateAuthUI(null);
            logAppError('confirm-auth', error);
            failAppLoading('無法確認登入狀態，請確認網路後重試。');
        });
    } catch (error) {
        logAppError('bootstrap', error);
        failAppLoading('網站初始化失敗，請重試載入。');
    }
}

window.addEventListener('wordking-public-catalog', receivePublicCatalogUpdate);
document.addEventListener('DOMContentLoaded', bootstrap);
