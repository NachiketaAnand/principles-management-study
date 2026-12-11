(() => {
  'use strict';

  const bank = window.QUESTION_BANK;
  const app = document.getElementById('app');
  const letters = ['A', 'B', 'C', 'D'];
  const state = {
    screen: 'home',
    week: null,
    selectedWeeks: new Set(Array.from({ length: 12 }, (_, i) => i + 1)),
    count: 10,
    sequence: [],
    answers: [],
    index: 0,
  };

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function validateBank() {
    if (!Array.isArray(bank) || bank.length !== 120) throw new Error('Question bank is incomplete.');
    for (let week = 1; week <= 12; week++) {
      const group = bank.filter(q => q.week === week);
      if (group.length !== 10 || group.some((q, i) => q.number !== i + 1 || q.options.length !== 4 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3)) {
        throw new Error(`Question bank validation failed for Week ${week}.`);
      }
    }
    const exception = bank.find(q => q.week === 2 && q.number === 4);
    if (!exception || exception.options[exception.answer] !== 'Max Weber') throw new Error('Week 2, Question 4 answer key mismatch.');
  }

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    app.focus({ preventScroll: true });
  }

  function renderHome() {
    state.screen = 'home';
    app.innerHTML = `
      <section class="hero">
        <div>
          <p class="eyebrow">YOUR SWAYAM PRACTICE SPACE</p>
          <h1>Make management <em>make sense.</em></h1>
          <p class="hero-copy">Work through the original Principles of Management questions at your own pace. Pick a week to learn, or build a test when you’re ready.</p>
        </div>
        <div class="hero-aside" aria-label="Question bank overview">
          <div class="stat"><strong>12</strong><span>weeks</span></div>
          <div class="stat"><strong>120</strong><span>questions</span></div>
          <div class="stat"><strong>10</strong><span>per week</span></div>
          <div class="stat"><strong>2</strong><span>ways to practice</span></div>
        </div>
      </section>
      <div class="divider-title"><h2 class="section-label">CHOOSE A WEEK</h2><span class="hint">Study mode · instant feedback</span></div>
      <section class="week-grid" aria-label="Choose a week">
        ${Array.from({ length: 12 }, (_, i) => `<button class="week-card" type="button" data-action="study" data-week="${i + 1}" aria-label="Study Week ${i + 1}"><span class="card-kicker">WEEK</span><span class="card-bottom"><strong>${String(i + 1).padStart(2, '0')}</strong><span>10 questions</span></span></button>`).join('')}
      </section>
      <section class="test-promo" aria-labelledby="test-promo-title">
        <div><p class="eyebrow">READY TO CHECK YOURSELF?</p><h2 id="test-promo-title">Create a custom test.</h2><p>Choose your weeks and question count. See the answers when you finish.</p></div>
        <button type="button" class="primary" data-action="test-setup">Set up a test</button>
      </section>`;
    scrollTop();
  }

  function renderSetup() {
    state.screen = 'setup';
    const max = state.selectedWeeks.size * 10;
    state.count = Math.min(Math.max(state.count, 1), Math.max(max, 1));
    app.innerHTML = `
      <section class="page">
        <button type="button" class="back" data-action="home"><span class="chev" aria-hidden="true">‹</span> Back to weeks</button>
        <div class="page-header"><p class="eyebrow">TEST MODE</p><h1>Build your test.</h1><p>Pick the weeks you want and choose how many questions to attempt. Answers appear after you finish.</p></div>
        <div class="setup-card">
          <div class="control-row"><div><h2>Select weeks</h2><p>Questions are sampled only from these weeks.</p></div><button type="button" class="small-action" data-action="select-all">Select all</button></div>
          <div class="week-selector" role="group" aria-label="Weeks to include">
            ${Array.from({ length: 12 }, (_, i) => { const week = i + 1; return `<label class="week-toggle"><input type="checkbox" data-week-select="${week}" ${state.selectedWeeks.has(week) ? 'checked' : ''}> Week ${week}</label>`; }).join('')}
          </div>
          <button type="button" class="small-action" data-action="clear-weeks">Clear selection</button>
        </div>
        <div class="setup-card">
          <h2>How many questions?</h2><p>Every question appears at most once in a test.</p>
          <label class="count-control"><input id="question-count" type="number" min="1" max="${max}" value="${state.count}" inputmode="numeric" aria-label="Number of questions"><span id="count-limit">of ${max} available</span></label>
        </div>
        <div class="setup-actions"><button type="button" class="primary" id="start-test" data-action="start-test" ${max === 0 ? 'disabled' : ''}>Start test</button><p class="error-message" id="setup-error" role="alert"></p></div>
      </section>`;
    scrollTop();
  }

  function updateSetup() {
    const max = state.selectedWeeks.size * 10;
    const input = document.getElementById('question-count');
    input.max = String(max);
    if (max > 0 && Number(input.value) > max) input.value = String(max);
    document.getElementById('count-limit').textContent = `of ${max} available`;
    document.getElementById('start-test').disabled = max === 0;
    document.getElementById('setup-error').textContent = max === 0 ? 'Select at least one week.' : '';
  }

  function shuffleSample(items, count) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, count);
  }

  function startStudy(week) {
    state.week = week;
    state.sequence = bank.filter(q => q.week === week);
    state.answers = Array(10).fill(null);
    state.index = 0;
    state.screen = 'study';
    renderQuestion();
  }

  function startTest() {
    const input = document.getElementById('question-count');
    const max = state.selectedWeeks.size * 10;
    const count = Number(input.value);
    const error = document.getElementById('setup-error');
    if (max === 0) { error.textContent = 'Select at least one week.'; return; }
    if (!Number.isInteger(count) || count < 1 || count > max) { error.textContent = `Enter a whole number from 1 to ${max}.`; input.focus(); return; }
    state.count = count;
    state.sequence = shuffleSample(bank.filter(q => state.selectedWeeks.has(q.week)), count);
    state.answers = Array(count).fill(null);
    state.index = 0;
    state.screen = 'test';
    renderQuestion();
  }

  function exceptionNote(question) {
    return question.week === 2 && question.number === 4
      ? '<p class="answer-note"><strong>Answer key note:</strong> SWAYAM marks Max Weber as correct here, and this practice scores it that way. Frederick W. Taylor is the standard answer to “Father of Scientific Management.”</p>'
      : '';
  }

  function renderQuestion() {
    const question = state.sequence[state.index];
    const answer = state.answers[state.index];
    const study = state.screen === 'study';
    const revealed = study && answer !== null;
    const total = state.sequence.length;
    const progress = ((state.index + 1) / total) * 100;
    const heading = study ? `Week ${question.week} · Question ${state.index + 1} of 10` : `Test · Question ${state.index + 1} of ${total}`;
    app.innerHTML = `
      <section class="page">
        <button type="button" class="back" data-action="${study ? 'home' : 'test-setup'}"><span class="chev" aria-hidden="true">‹</span> ${study ? 'Back to weeks' : 'Back to test setup'}</button>
        <div class="page-header"><p class="eyebrow">${study ? 'STUDY MODE' : 'TEST MODE'}</p><h1>${study ? `Week ${String(question.week).padStart(2, '0')}` : 'Your custom test'}</h1><p>${study ? 'Choose an answer to see the course key.' : 'Choose an answer. Results appear when the test ends.'}</p></div>
        <div class="progress-row"><strong>${heading}</strong><span>${state.index + 1} / ${total}</span></div>
        <div class="progress-track" role="progressbar" aria-label="Question progress" aria-valuenow="${state.index + 1}" aria-valuemin="0" aria-valuemax="${total}"><span class="progress-fill" style="width:${progress}%"></span></div>
        <article class="question-card">
          <p class="overline">${study ? `WEEK ${question.week} · QUESTION ${question.number}` : `FROM WEEK ${question.week} · QUESTION ${question.number}`}</p>
          <h2 class="question-title">${escapeHTML(question.question)}</h2>
          <div class="options" role="group" aria-label="Answer options">
            ${question.options.map((option, i) => {
              const correct = revealed && i === question.answer;
              const wrong = revealed && i === answer && i !== question.answer;
              const chosen = !study && i === answer;
              const status = correct ? (i === answer ? 'Your answer · Correct' : 'Correct answer') : wrong ? 'Your answer · Incorrect' : chosen ? 'Your choice' : '';
              return `<button type="button" class="option ${correct ? 'correct' : wrong ? 'wrong' : ''}" data-action="answer" data-option="${i}" ${answer !== null ? 'disabled' : ''} ${chosen ? 'aria-pressed="true"' : ''}><span class="option-letter">${letters[i]}</span><span class="option-text">${escapeHTML(option)}</span>${status ? `<span class="option-status">${status}</span>` : ''}</button>`;
            }).join('')}
          </div>
          ${revealed ? exceptionNote(question) : ''}
        </article>
        ${answer !== null ? `<div class="question-actions"><button type="button" class="primary" data-action="next">${state.index === total - 1 ? 'See results' : 'Next question'}</button></div>` : ''}
      </section>`;
    scrollTop();
  }

  function answer(index) {
    if (state.answers[state.index] !== null || !Number.isInteger(index) || index < 0 || index > 3) return;
    state.answers[state.index] = index;
    renderQuestion();
  }

  function next() {
    if (state.answers[state.index] === null) return;
    if (state.index < state.sequence.length - 1) {
      state.index++;
      renderQuestion();
    } else {
      renderResults();
    }
  }

  function renderResults() {
    const study = state.screen === 'study';
    const score = state.sequence.reduce((sum, q, i) => sum + (state.answers[i] === q.answer ? 1 : 0), 0);
    const total = state.sequence.length;
    state.screen = study ? 'study-results' : 'test-results';
    app.innerHTML = `
      <section class="page">
        <button type="button" class="back" data-action="home"><span class="chev" aria-hidden="true">‹</span> Back to weeks</button>
        <div class="page-header"><p class="eyebrow">${study ? `WEEK ${state.week} COMPLETE` : 'TEST COMPLETE'}</p><h1>${study ? 'Week complete.' : 'Test complete.'}</h1><p>${study ? 'You made it through all 10 questions.' : 'Your results and answer review are below.'}</p></div>
        <div class="result-card"><p class="overline">YOUR SCORE</p><div class="result-score">${score}<span> / ${total}</span></div><p>${Math.round((score / total) * 100)}% correct</p><div class="result-actions"><button type="button" class="primary" data-action="${study ? 'retry-week' : 'retry-test'}">${study ? 'Retry this week' : 'Try another test'}</button><button type="button" class="secondary" data-action="home">Return to week picker</button></div></div>
        ${study ? '' : `<h2 class="review-heading">Review your answers</h2><div class="review-list">${state.sequence.map((q, i) => {
          const chosen = state.answers[i];
          const correct = chosen === q.answer;
          return `<article class="review-card"><p class="meta">WEEK ${q.week} · QUESTION ${q.number}</p><p class="review-status ${correct ? '' : 'incorrect'}">${correct ? 'CORRECT' : 'INCORRECT'}</p><h3>${escapeHTML(q.question)}</h3><p class="review-answer"><strong>Your answer</strong><span>${letters[chosen]}. ${escapeHTML(q.options[chosen])}</span></p><p class="review-answer"><strong>Correct answer</strong><span>${letters[q.answer]}. ${escapeHTML(q.options[q.answer])}</span></p>${exceptionNote(q)}</article>`;
        }).join('')}</div>`}
      </section>`;
    scrollTop();
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button || !app.contains(button)) return;
    const action = button.dataset.action;
    if (action === 'home') renderHome();
    else if (action === 'study') startStudy(Number(button.dataset.week));
    else if (action === 'test-setup') renderSetup();
    else if (action === 'answer') answer(Number(button.dataset.option));
    else if (action === 'next') next();
    else if (action === 'start-test') startTest();
    else if (action === 'retry-week') startStudy(state.week);
    else if (action === 'retry-test') renderSetup();
    else if (action === 'select-all' || action === 'clear-weeks') {
      state.selectedWeeks = action === 'select-all' ? new Set(Array.from({ length: 12 }, (_, i) => i + 1)) : new Set();
      document.querySelectorAll('[data-week-select]').forEach(input => { input.checked = state.selectedWeeks.has(Number(input.dataset.weekSelect)); });
      updateSetup();
    }
  });

  document.addEventListener('change', event => {
    if (event.target.matches('[data-week-select]')) {
      const week = Number(event.target.dataset.weekSelect);
      if (event.target.checked) state.selectedWeeks.add(week); else state.selectedWeeks.delete(week);
      updateSetup();
    }
  });

  document.getElementById('brand-home').addEventListener('click', renderHome);
  try { validateBank(); renderHome(); }
  catch (error) { app.innerHTML = `<section class="page"><h1>Question bank unavailable</h1><p>${escapeHTML(error.message)}</p></section>`; console.error(error); }

  // Small, side-effect-free helpers exposed for verification.
  window.StudyRoom = { shuffleSample, validateBank };
})();
