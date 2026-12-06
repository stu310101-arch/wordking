'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createAppHarness} = require('./helpers/app-harness.cjs');

const series = 'series:shishen-lv5', u12 = 'lesson:死神單字L5U12', u13 = 'lesson:死神單字L5U13';
const extra = 'folder:extra', nested = 'folder:nested', deep = 'folder:deep', empty = 'folder:empty';

function setup() {
    const h = createAppHarness();
    // Exercise the actual registered event handlers using the lightweight DOM harness.
    h.run(`
        const makeElement = document.createElement;
        const watch = element => {
            element.addEventListener = (name, handler) => { element['on' + name] = handler; };
            return element;
        };
        document.createElement = tag => watch(makeElement(tag));
        ['practice-select-all', 'btn-practice-exclude-review', 'btn-practice-reselect', 'btn-practice-back', 'btn-practice-clear-exclusions', 'btn-practice-exclude-scope', 'btn-practice-restore-scope']
            .forEach(id => watch(document.getElementById(id)));
        const startButtons = ['spelling', 'choice-en-ch', 'choice-ch-en'].map(mode => {
            const button = watch(document.getElementById('start-' + mode));
            button.dataset.startMode = mode;
            return button;
        });
        const queryAll = document.querySelectorAll;
        document.querySelectorAll = selector => selector === '#view-practice [data-start-mode]' ? startButtons : queryAll(selector);
        for (const mode of ['spelling', 'choice']) document.getElementById(mode + '-progress-bar').style = {};
        bindStaticEvents();
        const courses = [['死神單字L5U12'], ['死神單字L5U12', '死神單字L5U13'], ['死神單字L5U13'], [], [], [], [], []];
        publicCatalog = wordData.normalizeCatalog(courses.map((lessonIds, i) => ({
            id: 'w_00000' + (i + 1), english: 'word' + (i + 1), meanings: M('義' + i), lessonIds
        })));
        const account = {
            userFolders: {extra: {name: '自選'}, nested: {name: '延伸練習'}, deep: {name: '第三層'}, empty: {name: '空資料夾'}},
            settings: {folderParents: {'folder:nested': 'lesson:死神單字L5U12', 'folder:deep': 'folder:nested'}},
            userOverrides: {
                w_000003: {isWrong: true}, w_000004: {folderIds: ['extra']}, w_000005: {folderIds: ['extra'], isWrong: true},
                w_000007: {folderIds: ['nested']}, w_000008: {folderIds: ['deep']}
            }
        };
        applyUserData({snapshot: account});
        renderPracticeOptions();
    `);
    const el = id => h.elements.get(id);
    const select = (input, checked) => {
        assert.ok(input, 'rendered checkbox exists');
        input.checked = checked;
        input.onchange({target: input});
    };
    const scopes = () => el('practice-scope').querySelectorAll('.practice-scope-checkbox');
    const scopeInput = key => scopes().find(input => input.value === key);
    return {
        h, el, scopeInput,
        children: () => scopes().map(input => input.value),
        scope: (key, checked = true) => select(scopeInput(key), checked),
        all: (checked = true) => select(el('practice-select-all'), checked),
        open: key => {
            const button = el('practice-scope').querySelectorAll('.practice-folder-open').find(button => button.dataset.folderKey === key);
            assert.ok(button, 'only an immediate child can be opened');
            button.onclick();
        },
        back: () => el('btn-practice-back').onclick(),
        word: (index, checked) => select(el('practice-word-selection').querySelectorAll('.practice-checkbox').find(cb => cb.dataset.wordId === 'w_00000' + index), checked),
        picks: () => Array.from(h.run('getSelectedPracticeWords().map(word => word.english)')),
        shown: () => el('practice-word-selection').querySelectorAll('.practice-checkbox').map(cb => [cb.dataset.wordId.slice(-1), cb.checked])
    };
}

test('practice browses only immediate children and direct words, with breadcrumbs and back independent of selection', () => {
    const p = setup();
    assert.deepEqual(p.picks(), []);
    assert.equal(p.el('start-spelling').disabled, true);
    assert.ok(p.children().includes(series));
    assert.ok(!p.children().includes(u12));
    assert.ok(!p.children().includes(nested));
    assert.equal(p.el('practice-word-section').hidden, true);
    p.open(series);
    assert.ok(p.children().includes(u12));
    assert.ok(!p.children().includes(nested));
    assert.deepEqual(p.shown(), []);
    p.open(u12);
    assert.deepEqual(p.children(), [nested]);
    assert.deepEqual(p.shown(), [['1', false], ['2', false]]);
    assert.deepEqual(p.el('practice-breadcrumb').children.map(node => node.textContent),
        ['全部資料夾', '›', '死神單字Lv5', '›', '死神單字Lv5U12']);
    p.open(nested);
    assert.deepEqual(p.children(), [deep]);
    assert.deepEqual(p.shown(), [['7', false]]);
    p.back();
    assert.equal(p.h.run('currentPracticeFolder'), u12);
    p.el('practice-breadcrumb').children[0].onclick();
    assert.equal(p.h.run('currentPracticeFolder'), '');
    assert.deepEqual(p.picks(), []);
});

test('subtree selection includes all descendants, uses two visual states and keeps separate folder selections', () => {
    const p = setup();
    p.scope(series);
    assert.deepEqual(p.picks(), ['word1', 'word2', 'word3', 'word7', 'word8']);
    assert.equal(p.scopeInput(series).checked, true);
    p.open(series);
    p.open(u12);
    assert.equal(p.el('practice-select-all').checked, false);
    assert.equal(p.el('practice-select-all').indeterminate, false, 'Inherited full selection uses an unchecked box and remains independently selectable');
    assert.match(p.el('practice-folder-summary').textContent, /已選 4 \/ 4 個單字/);
    assert.doesNotMatch(p.el('practice-folder-summary').textContent, /獨立保留|其他範圍涵蓋/);
    p.word(2, false);
    assert.equal(p.el('practice-select-all').indeterminate, false);
    assert.equal(p.el('practice-select-all').getAttribute('aria-checked'), 'false');
    p.back();
    assert.equal(p.scopeInput(u12).indeterminate, false);
    assert.equal(p.scopeInput(u13).indeterminate, false);
    p.scope(u12, false);
    assert.deepEqual(p.picks(), ['word3']);
    p.scope(u12);
    p.back();
    p.scope(extra);
    p.open(extra);
    p.word(4, false);
    assert.deepEqual(p.picks(), ['word1', 'word2', 'word3', 'word5', 'word7', 'word8']);
    assert.equal(p.el('selection-count').innerText, '合計已選 6 個單字');
    p.back();
    assert.equal(p.el('practice-select-all').indeterminate, false);
    p.all();
    assert.equal(p.picks().length, 8);
    p.all(false);
    assert.deepEqual(p.picks(), []);
    assert.equal(p.el('start-choice-en-ch').disabled, true);
});

test('shared word checks stay in sync across lessons and all three game modes use exactly the chosen IDs', () => {
    const p = setup();
    p.open(series);
    p.scope(u12);
    p.scope(u13);
    p.open(u12);
    p.word(2, false);
    p.back();
    p.open(u13);
    assert.deepEqual(p.shown(), [['2', false], ['3', true]]);
    p.word(2, true);
    p.word(3, false);
    const expected = ['word1', 'word2', 'word7', 'word8'];
    assert.deepEqual(p.picks(), expected);
    for (const mode of ['spelling', 'choice-en-ch', 'choice-ch-en']) {
        assert.equal(p.el('start-' + mode).disabled, false);
        p.el('start-' + mode).onclick();
        assert.deepEqual(Array.from(p.h.run('state.game.currentWords.map(word => word.english).sort()')), expected);
        assert.equal(p.h.run('state.game.mode'), mode);
        if (mode !== 'spelling') assert.equal(p.h.run('state.game.currentChoiceOptions.length'), 5);
    }
});

test('review exclusion and select-all apply to the open subtree without changing other selected folders', () => {
    const p = setup();
    p.scope(series);
    p.scope(extra);
    p.open(series);
    p.el('btn-practice-exclude-review').onclick();
    assert.deepEqual(p.picks(), ['word1', 'word2', 'word4', 'word5', 'word7', 'word8']);
    assert.equal(p.el('btn-practice-exclude-review').disabled, true);
    p.all();
    assert.ok(p.picks().includes('word3'));
    p.all(false);
    assert.deepEqual(p.picks(), ['word4', 'word5']);
    p.back();
    p.open('錯題區');
    assert.deepEqual(p.shown(), [['3', false], ['5', true]]);
    p.all();
    assert.deepEqual(p.picks(), ['word3', 'word4', 'word5']);
    p.back();
    p.open('未分類');
    assert.deepEqual(p.shown(), [['6', false]]);
    p.word(6, true);
    assert.deepEqual(p.picks(), ['word3', 'word4', 'word5', 'word6']);
});

test('empty folders remain navigable, and a deleted or invalid path returns safely to the root', () => {
    const p = setup();
    assert.equal(p.scopeInput(empty).disabled, true);
    p.open(empty);
    assert.equal(p.el('practice-select-all').disabled, true);
    assert.deepEqual(p.shown(), []);
    assert.equal(p.el('practice-word-selection').children[0].textContent, '這個資料夾還沒有單字。');
    p.h.run('applyUserData({snapshot: {}});renderPracticeOptions();');
    assert.equal(p.h.run('currentPracticeFolder'), '');
    assert.equal(p.h.run("openPracticeFolder('folder:missing')"), false);
    assert.deepEqual(p.picks(), []);
});

test('same-account refresh preserves valid picks, prunes hidden words, and account reset clears private selections and paths', () => {
    const p = setup();
    p.scope(extra);
    p.open(extra);
    p.h.run('applyUserData({snapshot: account});renderPracticeOptions();');
    assert.deepEqual(p.picks(), ['word4', 'word5']);
    assert.equal(p.h.run('currentPracticeFolder'), extra);
    p.h.run("applyUserData({snapshot: {...account, hiddenWordIds: ['w_000004']}});renderPracticeOptions();");
    assert.deepEqual(p.picks(), ['word5']);
    p.h.run('applyUserData({snapshot: account});renderPracticeOptions();');
    assert.deepEqual(p.shown(), [['4', false], ['5', true]]);
    p.h.run('clearPersonalSessionData();applyUserData({snapshot: {}});renderPracticeOptions();');
    assert.deepEqual(p.picks(), []);
    assert.equal(p.h.run('currentPracticeFolder'), '');
    assert.ok(!p.children().includes(extra));
    assert.deepEqual(p.el('practice-breadcrumb').children.map(node => node.textContent), ['全部資料夾']);
});

test('selecting a covered child after its parent and removing the parent preserves the child', () => {
    const p = setup();
    p.scope(series);
    p.open(series);
    const inherited = p.scopeInput(u12);
    assert.equal(inherited.checked, false);
    assert.equal(inherited.indeterminate, false);
    assert.equal(inherited.getAttribute('aria-checked'), 'false');
    p.scope(u12);
    assert.equal(p.scopeInput(u12).checked, true);
    p.back();
    p.scope(series, false);
    assert.deepEqual(p.picks(), ['word1', 'word2', 'word7', 'word8']);
    p.open(series);
    assert.equal(p.scopeInput(u12).checked, true);
    p.scope(u12, false);
    assert.deepEqual(p.picks(), []);
});

test('review folder remains selected when the overlapping Lv5 series is selected and then deselected', () => {
    const p = setup();
    const review = 'folder:review';
    p.h.run(`applyUserData({snapshot: {...account,
        userFolders: {...account.userFolders, review: {name: '死神單字複習'}},
        userOverrides: {...account.userOverrides,
            w_000001: {folderIds: ['review']},
            w_000002: {folderIds: ['review']}}
    }});renderPracticeOptions();`);
    p.scope(review);
    const originalPicks = p.picks();
    assert.deepEqual(originalPicks, ['word1', 'word2']);
    assert.equal(p.scopeInput(review).checked, true);
    p.scope(series);
    assert.deepEqual(p.picks(), ['word1', 'word2', 'word3', 'word7', 'word8']);
    p.scope(series, false);
    assert.deepEqual(p.picks(), originalPicks);
    assert.equal(p.scopeInput(review).checked, true);
    assert.equal(p.scopeInput(series).checked, false);
    assert.equal(p.scopeInput(series).indeterminate, false);
    // Reversing the order also allows an already-covered review to be picked.
    p.scope(review, false);
    p.scope(series);
    assert.equal(p.scopeInput(review).checked, false);
    assert.equal(p.scopeInput(review).indeterminate, false);
    p.scope(review);
    p.scope(series, false);
    assert.deepEqual(p.picks(), originalPicks);
});

test('two separately selected overlapping lessons retain their shared word after either lesson is removed', () => {
    for (const [remove, expected] of [[u12, ['word2', 'word3']], [u13, ['word1', 'word2', 'word7', 'word8']]]) {
        const p = setup();
        p.open(series);
        p.scope(u12);
        p.scope(u13);
        p.scope(remove, false);
        assert.deepEqual(p.picks(), expected);
    }
});

test('a manually selected word is retained after its containing folder is removed', () => {
    const p = setup();
    p.scope(series);
    p.open(series);
    p.open(u12);
    p.word(2, false);
    p.word(2, true);
    p.back();
    p.back();
    p.scope(series, false);
    assert.deepEqual(p.picks(), ['word2']);
    p.all();
    p.all(false);
    assert.deepEqual(p.picks(), []);
});

test('select-all in an inherited child makes an independent source and survives deselecting its parent', () => {
    const p = setup();
    p.scope(series);
    p.open(series);
    p.open(u12);
    assert.equal(p.el('practice-select-all').indeterminate, false);
    p.all();
    assert.equal(p.el('practice-select-all').checked, true);
    p.back();
    p.back();
    p.scope(series, false);
    assert.deepEqual(p.picks(), ['word1', 'word2', 'word7', 'word8']);
});

test('explicit no-question exclusion survives folder reselection, is global and never leaks into distractors', () => {
    const p = setup();
    p.scope(series);
    p.open(series);
    p.open(u12);
    const exclude = () => p.el('practice-word-selection').querySelectorAll('.practice-exclude-word')
        .find(button => button.dataset.wordId === 'w_000002');
    exclude().onclick();
    assert.deepEqual(p.picks(), ['word1', 'word3', 'word7', 'word8']);
    assert.equal(exclude().getAttribute('aria-pressed'), 'true');
    assert.equal(p.el('practice-exclusion-count').textContent, '本次不入題：1 個單字');
    assert.equal(p.el('practice-word-selection').querySelectorAll('.practice-checkbox').find(cb => cb.dataset.wordId === 'w_000002').disabled, true);
    p.back();
    p.scope(u13);
    p.open(u13);
    assert.deepEqual(p.shown(), [['2', false], ['3', true]]);
    p.all();
    assert.ok(!p.picks().includes('word2'));
    for (const mode of ['spelling', 'choice-en-ch', 'choice-ch-en']) {
        p.el('start-' + mode).onclick();
        assert.ok(!p.h.run("state.game.currentWords.some(w => w.english === 'word2')"));
        assert.ok(!p.h.run("state.game.currentChoiceOptions.some(w => w.english === 'word2')"));
        if (mode !== 'spelling') assert.equal(p.h.run('state.game.currentChoiceOptions.length'), 5);
    }
    p.el('btn-practice-clear-exclusions').onclick();
    assert.ok(p.picks().includes('word2'));
    assert.equal(p.el('practice-exclusion-count').textContent, '本次不入題：0 個單字');
    p.h.run("togglePracticeWordExcluded('w_000002');resetPracticeSelection();renderPracticeOptions();");
    assert.equal(p.h.run('excludedPracticeWordIds.size'), 0);
});

test('choice mode refuses fewer than five eligible words instead of reintroducing exclusions', () => {
    const p = setup();
    p.all();
    p.h.run("['w_000001','w_000002','w_000003','w_000004'].forEach(togglePracticeWordExcluded)");
    p.el('start-choice-en-ch').onclick();
    assert.equal(p.h.run('state.game.isFinished'), true);
    assert.match(p.h.events.alerts.at(-1), /未排除的單字至少需要 5/);
    p.el('start-spelling').onclick();
    assert.equal(p.h.run('state.game.currentWords.length'), 4);
});

function folderExclusionButton(p, key, restore = false) {
    const button = p.el('practice-scope').querySelectorAll(restore ? '.practice-restore-scope' : '.practice-exclude-scope')
        .find(node => node.dataset.folderKey === key);
    assert.ok(button, 'folder exclusion control exists');
    return button;
}

test('exclude a whole folder with descendants before or after choosing it; restore only its source', () => {
    const p = setup();
    assert.equal(folderExclusionButton(p, empty).disabled, true);
    p.all();
    p.open(series);
    folderExclusionButton(p, u12).onclick();
    assert.deepEqual(p.picks(), ['word3', 'word4', 'word5', 'word6']);
    assert.equal(p.el('practice-exclusion-count').textContent, '本次不入題：4 個單字');
    assert.equal(folderExclusionButton(p, u12).disabled, true);
    p.open(u12);
    assert.deepEqual(p.shown(), [['1', false], ['2', false]]);
    assert.equal(p.el('btn-practice-restore-scope').disabled, false);
    p.open(nested);
    assert.deepEqual(p.shown(), [['7', false]]);
    p.open(deep);
    assert.deepEqual(p.shown(), [['8', false]]);
    p.back(); p.back(); p.back();
    p.scope(u13);
    assert.ok(!p.picks().includes('word2'));
    folderExclusionButton(p, u12, true).onclick();
    assert.equal(p.picks().length, 8);
    assert.equal(p.el('practice-exclusion-count').textContent, '本次不入題：0 個單字');
});

test('independent overlapping folder exclusions and individual exclusions survive another folder restoration', () => {
    const p = setup();
    p.all();
    p.open(series);
    p.open(u12);
    p.el('practice-word-selection').querySelectorAll('.practice-exclude-word')
        .find(button => button.dataset.wordId === 'w_000001').onclick();
    p.el('btn-practice-exclude-scope').onclick();
    p.back();
    folderExclusionButton(p, u13).onclick();
    assert.deepEqual(p.picks(), ['word4', 'word5', 'word6']);
    folderExclusionButton(p, u12, true).onclick();
    assert.deepEqual(p.picks(), ['word4', 'word5', 'word6', 'word7', 'word8']);
    folderExclusionButton(p, u13, true).onclick();
    assert.deepEqual(p.picks(), ['word2', 'word3', 'word4', 'word5', 'word6', 'word7', 'word8']);
    p.el('btn-practice-clear-exclusions').onclick();
    assert.equal(p.picks().length, 8);
});

test('exclude an entire series before selecting everything; individually restore an exception', () => {
    const p = setup();
    folderExclusionButton(p, series).onclick();
    p.all();
    assert.deepEqual(p.picks(), ['word4', 'word5', 'word6']);
    p.open(series);
    p.open(u12);
    p.el('practice-word-selection').querySelectorAll('.practice-exclude-word')
        .find(button => button.dataset.wordId === 'w_000002').onclick();
    assert.deepEqual(p.picks(), ['word2', 'word4', 'word5', 'word6']);
    p.h.run('clearPersonalSessionData();applyUserData({snapshot: {}});renderPracticeOptions();');
    assert.equal(p.h.run('excludedPracticeWordIds.size'), 0);
    assert.equal(p.h.run('practiceScopeExclusions.size'), 0);
});

test('whole-folder exclusions also block choice distractors and can be restored from the current scope', () => {
    const p = setup();
    p.all();
    p.open(extra);
    p.el('btn-practice-exclude-scope').onclick();
    for (const mode of ['spelling', 'choice-en-ch', 'choice-ch-en']) {
        p.el('start-' + mode).onclick();
        assert.ok(!p.h.run("state.game.currentWords.some(w => ['word4','word5'].includes(w.english))"));
        assert.ok(!p.h.run("state.game.currentChoiceOptions.some(w => ['word4','word5'].includes(w.english))"));
        if (mode !== 'spelling') assert.equal(p.h.run('state.game.currentChoiceOptions.length'), 5);
    }
    p.el('btn-practice-restore-scope').onclick();
    assert.equal(p.picks().length, 8);
});

test('reselect clears every selection and exclusion source, returns to root and keeps catalog intact', () => {
    const p = setup();
    p.scope(series);
    p.scope(extra);
    p.open(series);
    p.scope(u12);
    folderExclusionButton(p, u12).onclick();
    p.open(u13);
    p.word(3, true);
    p.el('practice-word-selection').querySelectorAll('.practice-exclude-word')
        .find(button => button.dataset.wordId === 'w_000003').onclick();
    assert.ok(p.h.run('excludedPracticeWordIds.size') > 0);
    assert.ok(p.h.run('selectedPracticeWordIds.size') > 0);
    p.el('btn-practice-reselect').onclick();
    assert.deepEqual(p.picks(), []);
    assert.equal(p.h.run('currentPracticeFolder'), '');
    for (const name of ['selectedPracticeWordIds','practiceScopeSelections','individuallySelectedPracticeWordIds',
        'excludedPracticeWordIds','practiceScopeExclusions','individuallyExcludedPracticeWordIds']) {
        assert.equal(p.h.run(name + '.size'), 0);
    }
    assert.equal(p.el('selection-count').innerText, '合計已選 0 個單字');
    assert.equal(p.el('practice-exclusion-count').textContent, '本次不入題：0 個單字');
    assert.equal(p.el('start-spelling').disabled, true);
    assert.ok(p.children().includes(series));
    p.all();
    assert.equal(p.picks().length, 8);
});

test('review folder exclusions apply globally to shared Lv5 words, even before selecting the series', () => {
    const p = setup();
    const review = 'folder:review';
    p.h.run(`applyUserData({snapshot: {...account,
        userFolders: {...account.userFolders, review: {name: '死神單字複習'}},
        userOverrides: {...account.userOverrides,
            w_000001: {folderIds: ['review']},
            w_000002: {folderIds: ['review']}}
    }});renderPracticeOptions();`);
    folderExclusionButton(p, review).onclick();
    p.scope(series);
    assert.deepEqual(p.picks(), ['word3', 'word7', 'word8']);
    p.open(series);
    p.open(u12);
    assert.deepEqual(p.shown(), [['1', false], ['2', false]]);
    assert.ok(p.el('practice-word-selection').querySelectorAll('.practice-checkbox').every(cb => cb.disabled));
    p.back();
    p.open(u13);
    assert.deepEqual(p.shown(), [['2', false], ['3', true]]);
    for (const mode of ['spelling','choice-en-ch','choice-ch-en']) {
        p.el('start-' + mode).onclick();
        assert.ok(!p.h.run("state.game.currentWords.some(w => ['word1','word2'].includes(w.english))"));
        assert.ok(!p.h.run("state.game.currentChoiceOptions.some(w => ['word1','word2'].includes(w.english))"));
    }
    p.back(); p.back();
    folderExclusionButton(p, review, true).onclick();
    assert.deepEqual(p.picks(), ['word1','word2','word3','word7','word8']);
    p.open(review);
    p.el('practice-word-selection').querySelectorAll('.practice-exclude-word')
        .find(button => button.dataset.wordId === 'w_000002').onclick();
    p.back(); p.open(series); p.open(u13);
    assert.deepEqual(p.shown(), [['2', false], ['3', true]]);
    assert.ok(p.el('practice-word-selection').querySelectorAll('.practice-checkbox').find(cb => cb.dataset.wordId === 'w_000002').disabled);
});
