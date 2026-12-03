'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createAppHarness} = require('./helpers/app-harness.cjs');

function setup(mode) {
    const h = createAppHarness();
    const timers = [];
    h.context.setTimeout = (callback, delay) => {
        timers.push({callback, delay});
        return timers.length;
    };
    h.context.clearTimeout = id => { if (timers[id - 1]) timers[id - 1].cancelled = true; };
    h.run(`
        const makeElement = document.createElement;
        const watch = element => {
            element.addEventListener = (name, handler) => { element['on' + name] = handler; };
            return element;
        };
        document.createElement = tag => watch(makeElement(tag));
        ['btn-spelling-submit', 'btn-spelling-skip', 'btn-choice-skip', 'btn-polysemy-submit', 'spelling-input', 'btn-result-select-correct', 'btn-result-clear-correct', 'btn-result-select-wrong', 'btn-result-clear-wrong', 'btn-result-select-all', 'btn-result-clear-all']
            .forEach(id => watch(document.getElementById(id)));
        const queryAll = document.querySelectorAll;
        document.querySelectorAll = selector => selector === '#choice-options button' || selector === '.choice-btn'
            ? document.getElementById('choice-options').children
            : queryAll(selector);
        document.getElementById('spelling-input').parentElement = document.createElement('div');
        for (const prefix of ['spelling', 'choice']) document.getElementById(prefix + '-progress-bar').style = {};
        bindStaticEvents();
        publicCatalog = wordData.normalizeCatalog(['apple', 'banana', 'cherry', 'dragon', 'eagle'].map((english, i) => ({
            id: 'w_00000' + (i + 1), english, meanings: M('義' + i), lessonIds: ['測試課程', '一字多義']
        })));
        applyUserData({snapshot: {}});
        renderPracticeOptions();
        toggleAllPracticeWords(true);
    `);
    h.run(`startGame(${JSON.stringify(mode)});`);
    const el = id => h.elements.get(id);
    const skip = () => el(mode === 'spelling' ? 'btn-spelling-skip' : 'btn-choice-skip').onclick();
    const answer = () => {
        if (mode === 'spelling') {
            el('spelling-input').value = h.run('getCurrentWord().english');
            el('btn-spelling-submit').onclick();
        } else {
            const correct = h.run('state.game.currentChoiceOptions.indexOf(getCurrentWord())');
            el('choice-options').children[correct].onclick();
        }
    };
    const advance = () => {
        const timer = timers.shift();
        assert.ok(timer, 'an answer schedules its transition');
        if (!timer.cancelled) timer.callback();
        return timer;
    };
    const record = index => JSON.parse(h.run(`JSON.stringify(state.game.answeredHistory[${index}])`));
    return {h, el, skip, answer, advance, timers, record};
}

for (const mode of ['spelling', 'choice-en-ch', 'choice-ch-en']) {
    test(`${mode}: skip records an unanswered review item and advances only once`, () => {
        const p = setup(mode);
        const first = p.h.run('getCurrentWord().english');
        p.skip();
        assert.equal(p.record(0).result, 'skipped');
        assert.equal(p.record(0).userAnswer, '');
        assert.equal(p.h.run('state.game.wrongWords.size'), 1);
        assert.equal(p.h.run('Array.from(state.game.wrongWords)[0].english'), first);
        for (const id of ['btn-spelling-submit', 'btn-spelling-skip', 'btn-choice-skip']) {
            assert.equal(p.el(id).disabled, true);
        }
        if (mode.startsWith('choice')) {
            assert.equal(p.record(0).choices.length, 5);
            assert.equal(p.record(0).choices.filter(choice => choice.isCorrect).length, 1);
            assert.equal(p.record(0).choices.some(choice => choice.isSelected), false);
            assert.equal(p.el('choice-options').children.every(button => button.disabled), true);
            assert.equal(p.el('choice-options').children.filter(button => button.classList.contains('choice-correct')).length, 1);
            const expected = p.h.run(mode === 'choice-en-ch' ? 'formatMeaning(getCurrentWord().meanings)' : 'getCurrentWord().english');
            assert.ok(p.el('choice-feedback').innerText.includes(expected));
        }
        p.skip();
        p.answer();
        assert.equal(p.record(0).result, 'skipped', 'repeated actions cannot overwrite the record');
        assert.equal(p.timers.length, 1);
        const timer = p.advance();
        assert.equal(p.h.run('state.game.index'), 1);
        assert.equal(p.h.run('canAnswerCurrentQuestion()'), true);
        timer.callback();
        assert.equal(p.h.run('state.game.index'), 1, 'a stale callback cannot skip another question');
    });

    test(`${mode}: correct answers cannot subsequently become skipped`, () => {
        const p = setup(mode);
        p.answer();
        p.skip();
        p.answer();
        assert.equal(p.record(0).result, 'correct');
        assert.equal(p.h.run('state.game.wrongWords.size'), 0);
        assert.equal(p.timers.length, 1);
        assert.equal(p.el('btn-choice-skip').disabled, true);
        assert.equal(p.el('btn-spelling-skip').disabled, true);
    });

    test(`${mode}: pending answers and history are read-only, with a usable return to the next question`, () => {
        const p = setup(mode);
        p.skip();
        p.h.run('showCurrentQuestion();');
        assert.equal(p.h.run('state.game.viewingHistoryIndex'), 0);
        assert.equal(p.h.run('canAnswerCurrentQuestion()'), false);
        assert.equal(p.el('btn-choice-skip').disabled, true);
        assert.equal(p.el('btn-spelling-skip').disabled, true);
        p.skip();
        assert.equal(p.timers.length, 1);
        p.advance();
        assert.equal(p.h.run('state.game.index'), 1);
        assert.equal(p.h.run('state.game.viewingHistoryIndex'), 0, 'transition preserves the history being read');
        p.h.run('navigateHistory("current");');
        assert.equal(p.h.run('canAnswerCurrentQuestion()'), true);
        p.h.run('navigateHistory("prev");');
        assert.equal(p.h.run('state.game.viewingHistoryIndex'), 0);
        p.skip();
        assert.equal(p.h.run('state.game.answeredHistory.length'), 1);
        assert.equal(p.timers.length, 0);
        p.h.run('navigateHistory("current");');
        p.skip();
        assert.equal(p.record(1).result, 'skipped');
    });

    test(`${mode}: skipping the final question completes with all skipped words selected for review`, () => {
        const p = setup(mode);
        for (let i = 0; i < 5; i += 1) { p.skip(); p.advance(); }
        assert.equal(p.h.run('state.game.isFinished'), true);
        assert.equal(p.h.run('state.game.index'), 5);
        assert.equal(p.h.run('state.game.answeredHistory.every(entry => entry.result === "skipped")'), true);
        assert.equal(p.el('result-title').innerText, '練習完成！');
        assert.equal(p.el('result-stat').innerText, '錯誤/跳過：5 個');
        assert.equal(p.el('result-skipped-items').children.length, 5);
        assert.equal(p.h.run('state.game.reviewSelection.length'), 5);
        assert.equal(p.el('btn-save-review').disabled, false);
        assert.equal(p.h.run('canAnswerCurrentQuestion()'), false);
    });

    test(`${mode}: settling early invalidates pending transitions and a new game ignores old callbacks`, () => {
        const p = setup(mode);
        p.skip();
        const oldTimer = p.timers.shift();
        p.h.run('quitGameAndSave();');
        assert.equal(p.h.run('state.game.isFinished'), true);
        assert.equal(p.el('result-title').innerText, '練習已結算');
        oldTimer.callback();
        assert.equal(p.h.run('state.game.index'), 0);
        assert.equal(p.el('result-title').innerText, '練習已結算');
        p.h.run(`startGame(${JSON.stringify(mode)});`);
        oldTimer.callback();
        assert.equal(p.h.run('state.game.index'), 0);
        assert.equal(p.h.run('state.game.answeredHistory.length'), 0);
        assert.equal(p.h.run('canAnswerCurrentQuestion()'), true);
    });
}

test('spelling keeps a draft and prior mistake when returning from skipped-question history', () => {
    const p = setup('spelling');
    p.skip();
    p.advance();
    p.el('spelling-input').value = 'unfinished';
    p.el('btn-spelling-submit').onclick();
    p.h.run('navigateHistory("prev"); navigateHistory("current");');
    assert.equal(p.el('spelling-input').value, 'unfinished');
    assert.equal(p.h.run('state.game.currentHadMistake'), true);
    p.answer();
    assert.equal(p.record(1).result, 'correct-after-wrong');
});

test('both game panels expose an explicit skip button in their static markup', () => {
    const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
    for (const id of ['btn-spelling-skip', 'btn-choice-skip']) {
        assert.match(html, new RegExp(`<button[^>]*id="${id}"[^>]*>[^<]*跳過此題`));
    }
});

for (const mode of ['spelling', 'choice-en-ch', 'choice-ch-en']) {
    test(`${mode}: result sections are disjoint, independent bulk controls retain both groups`, () => {
        const p = setup(mode);
        p.answer(); p.advance();
        p.skip(); p.advance();
        p.answer(); p.advance();
        p.h.run('quitGameAndSave()');
        const correct = p.el('result-correct-items').children;
        const wrong = p.el('result-skipped-items').children;
        assert.equal(correct.length, 2);
        assert.equal(wrong.length, 1);
        assert.equal(p.el('result-correct-stat').innerText, '答對：2 個');
        assert.equal(p.el('result-stat').innerText, '錯誤/跳過：1 個');
        assert.equal(p.h.run('state.game.reviewSelection.length'), 1);
        p.el('btn-result-select-correct').onclick();
        assert.equal(p.h.run('state.game.reviewSelection.length'), 3);
        p.el('btn-result-clear-wrong').onclick();
        assert.equal(p.h.run('state.game.reviewSelection.length'), 2);
        assert.equal(p.el('btn-save-review').disabled, true);
        p.el('btn-result-select-wrong').onclick();
        assert.equal(p.el('btn-save-review').disabled, false);
        p.el('btn-result-clear-correct').onclick();
        assert.equal(p.h.run('state.game.reviewSelection.length'), 1);
        p.el('btn-result-select-all').onclick();
        assert.equal(p.h.run('state.game.reviewSelection.length'), 3);
        p.el('btn-result-clear-all').onclick();
        assert.equal(p.h.run('state.game.reviewSelection.length'), 0);
        assert.equal(p.el('btn-save-result-folder').disabled, true);
    });
}
test('correct after a spelling mistake is only in the wrong result group; unanswered words are excluded', () => {
    const p = setup('spelling');
    p.el('spelling-input').value = 'not the answer';
    p.el('btn-spelling-submit').onclick();
    p.answer();
    p.h.run('quitGameAndSave()');
    assert.equal(p.h.run('getResultWordGroups().correct.length'), 0);
    assert.equal(p.h.run('getResultWordGroups().wrong.length'), 1);
    assert.equal(p.h.run('state.game.reviewSelection.length'), 1);
});

test('polysemy generator draws both directions and every subset size independently, without ambiguous distractors', () => {
    const p = setup('choice-polysemy');
    p.h.run(`
        const target = {id:'target',english:'target',meanings:M('甲；乙；丙')};
        const other = {id:'other',english:'other',meanings:M('甲；乙；丙')};
        const candidates = [target,other,...state.words];
        const observed = { 'ch-en': new Set(), 'en-ch': new Set() };
        let seed=31;
        const seeded = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
        for(let i=0;i<300;i++){
            const q=samplePolysemyQuestion(target,candidates,candidates,seeded);
            const count=q.direction==='ch-en'?q.prompt.split('；').length:q.options.filter(o=>o.isCorrect).length;
            observed[q.direction].add(count);
            if(q.direction==='ch-en'&&(q.options.length!==5||q.options.some(o=>o.text==='other'))) throw Error('Ambiguous English distractor');
            if(q.direction==='en-ch'&&q.options.some(o=>!o.isCorrect&&['甲','乙','丙'].includes(o.text))) throw Error('Valid meaning marked incorrect');
            if(q.multiple!==(q.direction==='en-ch'&&count>1)) throw Error('Multi-select flag wrong');
        }
        if(Object.values(observed).some(s=>s.size!==3))throw Error('Missing random subset size or direction');
    `);
});

test('polysemy quiz uses its own folder and exclusion mask, not manual practice selection', () => {
    const p = setup('choice-polysemy');
    p.h.run(`
        clearPracticeSelectionSources();
        publicCatalog = wordData.normalizeCatalog([
            ...publicCatalog.map(w=>({...w,lessonIds:['一字多義']})),
            {id:'w_000006',english:'unrelated',meanings:M('額外'),lessonIds:['別的課程']}
        ]);
        applyUserData({snapshot:{}});
        togglePracticeWordExcluded('w_000002');
        startGame('choice-polysemy');
    `);
    assert.equal(p.h.run('state.game.currentWords.length'),4);
    assert.equal(p.h.run("state.game.currentWords.some(w=>['banana','unrelated'].includes(w.english))"),false);
    assert.equal(p.h.run("state.game.polysemyQuestion.options.some(o=>o.text==='banana'||o.text==='義1')"),false);
    assert.equal(p.h.run('getSelectedPracticeWords().length'),0);
});

test('polysemy multiselect requires an exact set and preserves selection and prompt while reviewing history', () => {
    const p = setup('choice-polysemy');
    p.h.run(`
        state.game.polysemyQuestion={direction:'en-ch',prompt:getCurrentWord().english,multiple:true,options:[
            {text:'甲',isCorrect:true},{text:'乙',isCorrect:true},{text:'錯',isCorrect:false}
        ]};
        renderPolysemyQuestion();
    `);
    assert.equal(p.el('polysemy-question-type').textContent.includes('多選'),true);
    p.el('choice-options').children[0].onclick();
    assert.equal(p.h.run('state.game.answeredHistory.length'),0);
    p.el('choice-options').children[1].onclick();
    p.el('btn-polysemy-submit').onclick();
    assert.equal(p.record(0).result,'correct');
    p.advance();
    p.h.run(`
        state.game.polysemyQuestion={direction:'en-ch',prompt:'保留題目',multiple:true,options:[
            {text:'甲',isCorrect:true},{text:'乙',isCorrect:true},{text:'錯',isCorrect:false}
        ]};
        renderPolysemyQuestion();
    `);
    p.el('choice-options').children[0].onclick();
    p.h.run('navigateHistory("prev");navigateHistory("current");');
    assert.equal(p.el('choice-question').innerText,'保留題目');
    assert.equal(p.el('choice-options').children[0].getAttribute('aria-pressed'),'true');
    p.el('choice-options').children[2].onclick();
    p.el('btn-polysemy-submit').onclick();
    assert.equal(p.record(1).result,'wrong');
    assert.equal(p.h.run('state.game.wrongWords.size'),1);
    p.advance();
    p.skip();
    assert.equal(p.record(2).result,'skipped');
    p.advance();
    p.h.run('quitGameAndSave()');
    assert.equal(p.h.run('getResultWordGroups().correct.length'),1);
    assert.equal(p.h.run('getResultWordGroups().wrong.length'),2);
});


test('polysemy marks omitted correct choices and selected wrong choices red in feedback and history, and scores exact matches only', () => {
    const p = setup('choice-polysemy');
    const questions = [[0,2],[0],[0,1,2],[0,1]];
    const expected = [
        ['choice-correct','choice-wrong','choice-wrong',''],
        ['choice-correct','choice-wrong','',''],
        ['choice-correct','choice-correct','choice-wrong',''],
        ['choice-correct','choice-correct','','']
    ];
    const checkColors = colors => {
        p.el('choice-options').children.forEach((button,i) => {
            assert.equal(button.classList.contains('choice-correct'), colors[i] === 'choice-correct');
            assert.equal(button.classList.contains('choice-wrong'), colors[i] === 'choice-wrong');
        });
    };
    questions.forEach((selected,index) => {
        p.h.run(`
            state.game.polysemyQuestion={direction:'en-ch',prompt:getCurrentWord().english,multiple:true,options:[
                {text:'甲',isCorrect:true},{text:'乙',isCorrect:true},
                {text:'錯一',isCorrect:false},{text:'錯二',isCorrect:false}
            ]};
            renderPolysemyQuestion();
        `);
        selected.forEach(i=>p.el('choice-options').children[i].onclick());
        p.el('btn-polysemy-submit').onclick();
        assert.equal(p.record(index).result,index===3?'correct':'wrong');
        checkColors(expected[index]);
        p.advance();
        p.h.run('navigateHistory("prev")');
        checkColors(expected[index]);
        p.h.run('navigateHistory("current")');
    });
    p.h.run('quitGameAndSave()');
    assert.equal(p.h.run('getResultWordGroups().correct.length'),1);
    assert.equal(p.h.run('getResultWordGroups().wrong.length'),3);
});
