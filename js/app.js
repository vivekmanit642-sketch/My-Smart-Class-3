const state = {
  subjects: [],
  characters: [],
  chapter: null,
  englishChapters: [],
  character: JSON.parse(localStorage.getItem("msc-character") || "null"),
  progress: JSON.parse(localStorage.getItem("msc-progress") || '{"chaptersOpened":0,"chaptersCompleted":0,"gamesPlayed":0,"correct":0,"incorrect":0,"stars":0,"history":[],"comicPanels":0}')
};

const main = document.querySelector("#main-content");
const dialog = document.querySelector("#character-dialog");
let deferredInstallPrompt = null;

async function loadData() {
  const [subjects, characters, chapter, englishChapters] = await Promise.all([
    fetch("data/subjects.json").then(r => r.json()),
    fetch("data/characters.json").then(r => r.json()),
    fetch("data/mathematics/counting-and-addition.json").then(r => r.json()),
    fetch("data/english/chapters.json").then(r => r.json())
  ]);
  state.subjects = subjects;
  state.characters = characters;
  state.chapter = chapter;
  state.englishChapters = englishChapters;
  if (!state.character) state.character = characters[0];
  renderCharacter();
  renderRoute();
}

function saveProgress() {
  localStorage.setItem("msc-progress", JSON.stringify(state.progress));
}

function addHistory(text) {
  state.progress.history.unshift({ text, date: new Date().toISOString() });
  state.progress.history = state.progress.history.slice(0, 20);
  saveProgress();
}

function renderCharacter() {
  document.querySelector("#character-avatar").textContent = state.character.icon;
  document.querySelector("#character-name").textContent = state.character.name;
  document.querySelector("#character-grid").innerHTML = state.characters.map(c => `
    <button class="character-card ${c.id === state.character.id ? "selected" : ""}" data-character="${c.id}">
      <span>${c.icon}</span><strong>${c.name}</strong><small>${c.description}</small>
    </button>`).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c]));
}

function overallProgress() {
  const opened = Math.min(state.progress.chaptersOpened, 1);
  return opened ? 20 : 0;
}

function renderRoute() {
  const route = (location.hash.slice(1) || "home").split("/");
  document.queryAll = document.querySelectorAll;
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.route === route[0]));
  if (route[0] === "subjects") renderSubjects();
  else if (route[0] === "chapters") renderChapters(route[1]);
  else if (route[0] === "lesson") renderLesson(route[1] || "read", route[2], Number(route[3]));
  else if (route[0] === "progress") renderProgress();
  else if (route[0] === "games") renderGames();
  else renderHome();
  main.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "auto" });
}

function renderHome() {
  main.innerHTML = `
    <section class="hero">
      <div>
        <span class="eyebrow">Welcome, learner!</span>
        <h1>Learn, Play, Practice and Grow</h1>
        <p>${state.character.name} is ready to learn with you.</p>
        <button class="primary" id="continue-button">${state.progress.chaptersOpened ? "Continue Learning" : "Start Learning"}</button>
        <button class="secondary" id="install-app" hidden>Install App</button>
      </div>
      <div class="hero-art" aria-hidden="true">${state.character.icon}</div>
    </section>
    <div class="section-title"><h2>Choose a subject</h2><button class="secondary" id="view-all">View all</button></div>
    <div class="subject-grid">
      ${state.subjects.map(s => `
        <button class="subject-card" style="--accent:${s.color}" data-subject="${s.id}">
          <div class="subject-icon">${s.icon}</div><h3>${escapeHtml(s.name)}</h3>
          <p>${escapeHtml(s.short)}</p>
          <div class="progress-track"><span style="width:${s.id === "mathematics" ? overallProgress() : 0}%"></span></div>
          <small>${s.chapterCount ? (s.id === "mathematics" ? `1 sample lesson + ${s.chapterCount - 1} official chapter links` : `${s.chapterCount} official chapter links`) : "Chapter list pending verification"}</small>
        </button>`).join("")}
    </div>
    <div class="section-title"><h2>My learning</h2></div>
    <div class="stats-grid">
      <div class="stat-card"><strong>${overallProgress()}%</strong>Overall progress</div>
      <div class="stat-card"><strong>${state.progress.stars}</strong>Stars earned</div>
      <div class="stat-card"><strong>${state.progress.gamesPlayed}</strong>Games played</div>
      <div class="stat-card"><strong>${state.progress.chaptersCompleted}</strong>Chapters complete</div>
    </div>`;
  document.querySelector("#continue-button").onclick = () => location.hash = "#chapters/mathematics";
  document.querySelector("#view-all").onclick = () => location.hash = "#subjects";
  document.querySelectorAll("[data-subject]").forEach(b => b.onclick = () => location.hash = `#chapters/${b.dataset.subject}`);
  const installButton = document.querySelector("#install-app");
  if (installButton && deferredInstallPrompt) installButton.hidden = false;
  if (installButton) installButton.onclick = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installButton.hidden = true;
  };
}

function renderSubjects() {
  main.innerHTML = `<div class="section-title"><h2>Subjects</h2></div><div class="subject-grid">${state.subjects.map(s => `
    <button class="subject-card" style="--accent:${s.color}" data-subject="${s.id}">
      <div class="subject-icon">${s.icon}</div><h3>${escapeHtml(s.name)}</h3><p>${escapeHtml(s.textbook)}</p>
      <div class="progress-track"><span style="width:${s.id === "mathematics" ? overallProgress() : 0}%"></span></div>
      <small>${escapeHtml(s.status)}</small>
    </button>`).join("")}</div>`;
  document.querySelectorAll("[data-subject]").forEach(b => b.onclick = () => location.hash = `#chapters/${b.dataset.subject}`);
}

function renderChapters(subjectId) {
  const subject = state.subjects.find(s => s.id === subjectId) || state.subjects[0];
  let content;
  if (subjectId === "mathematics") {
    content = `<div class="chapter-grid"><button class="chapter-card" id="open-chapter">
      <span class="chapter-number">SAMPLE CHAPTER</span><h3>${escapeHtml(state.chapter.title)}</h3>
      <span class="status-pill">${escapeHtml(state.chapter.status)}</span>
      <p><small>Reusable original learning sample</small></p>
    </button>${Array.from({length: subject.chapterCount - 1}, (_, i) => i + 1).map(number => `
      <article class="chapter-card">
        <span class="chapter-number">OFFICIAL CHAPTER ${number + 1}</span>
        <h3>Chapter ${number + 1}</h3>
        <span class="status-pill">Title pending verification</span>
        <p><a class="secondary" href="https://ncert.nic.in/textbook/pdf/${subject.pdfPrefix}${String(number + 1).padStart(2,"0")}.pdf" target="_blank" rel="noopener">Open official PDF</a></p>
      </article>`).join("")}</div>`;
  } else if (subjectId === "english") {
    content = `<div class="chapter-grid">${state.englishChapters.map(chapter => `
      <article class="chapter-card">
        <span class="chapter-number">CHAPTER ${chapter.number}</span>
        <h3>${escapeHtml(chapter.title)}</h3>
        <span class="status-pill">${escapeHtml(chapter.status)}</span>
        <p><small>Learning content: ${escapeHtml(chapter.learningContentStatus)}</small></p>
        <a class="secondary" href="${escapeHtml(chapter.officialPdf)}" target="_blank" rel="noopener">Open official chapter</a>
      </article>`).join("")}</div>`;
  } else {
    content = `<div class="chapter-grid">${Array.from({length: subject.chapterCount}, (_, i) => i + 1).map(number => `
      <article class="chapter-card">
        <span class="chapter-number">CHAPTER ${number}</span>
        <h3>${escapeHtml(subject.textbook)} — Chapter ${number}</h3>
        <span class="status-pill">Official PDF available</span>
        <p><small>Title pending; original study guide view available.</small></p>
        <a class="secondary" href="https://ncert.nic.in/textbook/pdf/${subject.pdfPrefix}${String(number).padStart(2,"0")}.pdf" target="_blank" rel="noopener">Official chapter</a>
        <button class="primary study-guide-button" data-subject="${subject.id}" data-chapter="${number}" style="margin-top:8px">Open study guide</button>
      </article>`).join("")}</div>`;
  }
  main.innerHTML = `<div class="section-title"><div><span class="eyebrow">${escapeHtml(subject.name)}</span><h2>Chapters</h2></div></div>${content}`;
  if (subjectId === "mathematics") document.querySelector("#open-chapter").onclick = openChapter;
  document.querySelectorAll(".study-guide-button").forEach(button => button.onclick = () => location.hash = `#lesson/read/${button.dataset.subject}/${button.dataset.chapter}`);
}

function openChapter() {
  if (state.progress.chaptersOpened === 0) {
    state.progress.chaptersOpened = 1;
    addHistory("Opened Counting and Addition");
  }
  location.hash = "#lesson/read";
}

function subjectStudyGuideContent(subjectId, chapterNumber) {
  const subject = state.subjects.find(s => s.id === subjectId);
  const common = {
    english: {
      title: "Read carefully",
      explanation: "Use the official chapter to observe the story or passage. Identify the main idea, important new words and supporting details.",
      hindi: "अधिकृत पाठ को ध्यान से पढ़ें। कहानी या विषय की मुख्य बात, नए शब्द और महत्वपूर्ण विवरण पहचानें।",
      objective: "Understand the chapter and answer questions using evidence from the text.",
      game: "Find three important details and arrange them in the correct order.",
      word: "main idea",
      meaning: "The most important point in a text"
    },
    hindi: {
      title: "ध्यान से पढ़ें",
      explanation: "अधिकृत पाठ पढ़कर मुख्य विचार, भाव और नए शब्द पहचानें। वाक्यों का अर्थ अपने शब्दों में लिखें।",
      hindi: "पाठ से किसी महत्वपूर्ण घटना या विचार को चुनकर अपने मित्र को सरल भाषा में सुनाएँ।",
      objective: "पाठ का अर्थ समझना और विवरणों को सही क्रम में रखना",
      game: "तीन मुख्य विचार चुनकर सही क्रम में रखें।",
      word: "मुख्य विचार",
      meaning: "पाठ में बताई गई सबसे महत्वपूर्ण बात"
    },
    mathematics: {
      title: "Understand and calculate",
      explanation: "Read the official chapter, identify the mathematical idea and represent it with objects or drawings before calculating.",
      hindi: "अधिकृत पाठ पढ़कर गणितीय विचार पहचानें और चित्र या वस्तुओं से समझें।",
      objective: "Apply the chapter concept accurately and explain the method.",
      game: "Solve a real-life problem using the chapter concept.",
      word: "concept",
      meaning: "A mathematical idea or method"
    },
    evs: {
      title: "Observe and explore",
      explanation: "Study the official chapter and connect its ideas with plants, animals, people or surroundings near you.",
      hindi: "अधिकृत पाठ से पौधों, जीव-जंतुओं, लोगों या आसपास के वातावरण के बारे में समझें।",
      objective: "Observe, classify and explain a real-life environmental idea.",
      game: "Sort three objects or observations into the correct natural or human-made group.",
      word: "observation",
      meaning: "Something learned by careful looking or watching"
    }
  };
  return { subject, ...(common[subjectId] || common.english) };
}

function renderSubjectStudyGuide(tab, subjectId, chapterNumber) {
  const guide = subjectStudyGuideContent(subjectId, chapterNumber);
  const subject = guide.subject;
  main.innerHTML = `
    <section class="lesson-header"><div><span class="eyebrow">${escapeHtml(subject.name)} • Chapter ${chapterNumber}</span><h1>${escapeHtml(subject.textbook)} — Chapter ${chapterNumber}</h1></div><strong>${state.character.icon} ${escapeHtml(state.character.name)}</strong></section>
    <div class="learning-tabs" role="tablist">
      <button class="learning-tab ${tab === "read" ? "active" : ""}" data-tab="read" role="tab"><span>📖</span>READ</button>
      <button class="learning-tab ${tab === "watch" ? "active" : ""}" data-tab="watch" role="tab"><span>💬</span>WATCH</button>
      <button class="learning-tab ${tab === "play" ? "active" : ""}" data-tab="play" role="tab"><span>🎮</span>PLAY</button>
      <button class="learning-tab ${tab === "practice" ? "active" : ""}" data-tab="practice" role="tab"><span>✏️</span>PRACTICE</button>
    </div><section id="lesson-panel"></section>`;
  document.querySelectorAll("[data-tab]").forEach(button => button.onclick = () => location.hash = `#lesson/${button.dataset.tab}/${subjectId}/${chapterNumber}`);
  const panel = document.querySelector("#lesson-panel");
  if (tab === "watch") {
    panel.innerHTML = `<section class="panel"><h2>Personalized Learning Comic</h2>
      <div class="comic-stage"><div class="speech"><strong>${escapeHtml(guide.objective)}</strong><br><span>${escapeHtml(guide.hindi)}</span></div><div class="comic-character">${state.character.icon}</div><div class="comic-object">${subject.icon}</div></div>
      <button class="primary" id="guide-speak">🔊 Listen</button></section>`;
    document.querySelector("#guide-speak").onclick = () => speak(`${guide.objective}. ${guide.hindi}`);
  } else if (tab === "play") {
    panel.innerHTML = `<section class="panel"><h2>Chapter Adventure</h2><div class="game-box"><span style="font-size:64px">${subject.icon}</span><h3>${escapeHtml(guide.game)}</h3><p>Complete the task in your copy, then explain your answer aloud.</p><button class="primary" id="guide-complete">I completed it</button><div id="guide-result"></div></div></section>`;
    document.querySelector("#guide-complete").onclick = () => {
      state.progress.gamesPlayed += 1;
      state.progress.stars += 1;
      saveProgress();
      addHistory(`Completed ${subject.name} Chapter ${chapterNumber} adventure`);
      document.querySelector("#guide-result").innerHTML = `<div class="feedback">✅ Great work! Explain your answer to verify understanding.</div>`;
    };
  } else if (tab === "practice") {
    panel.innerHTML = `<section class="panel"><h2>Chapter Practice</h2>
      <div class="concept-grid">
        <div class="concept-card"><strong>1. Recall</strong><p>Write one fact or idea you remember from this chapter.</p></div>
        <div class="concept-card"><strong>2. Understand</strong><p>Explain the main idea in your own words.</p></div>
        <div class="concept-card"><strong>3. Apply</strong><p>${escapeHtml(guide.game)}</p></div>
      </div><button class="primary" id="guide-practice">Mark practice complete</button><div id="practice-result"></div></section>`;
    document.querySelector("#guide-practice").onclick = () => {
      state.progress.correct += 1;
      saveProgress();
      addHistory(`Practised ${subject.name} Chapter ${chapterNumber}`);
      document.querySelector("#practice-result").innerHTML = `<div class="feedback">✅ Practice saved. Review in My Progress.</div>`;
    };
  } else {
    panel.innerHTML = `<article class="panel"><h2>${escapeHtml(guide.title)}</h2>
      <p>${escapeHtml(guide.explanation)}</p><p lang="hi">${escapeHtml(guide.hindi)}</p>
      <h3>Learning objective</h3><div class="concept-card">${escapeHtml(guide.objective)}</div>
      <h3>Important word</h3><div class="concept-card"><strong>${escapeHtml(guide.word)}</strong><p>${escapeHtml(guide.meaning)}</p></div>
      <a class="primary" href="https://ncert.nic.in/textbook/pdf/${subject.pdfPrefix}${String(chapterNumber).padStart(2,"0")}.pdf" target="_blank" rel="noopener">Open official chapter PDF</a>
      <button class="secondary" id="print-guide" style="margin-left:8px">Print study guide</button></article>`;
    document.querySelector("#print-guide").onclick = () => window.print();
  }
}

function renderLesson(tab, subjectId, chapterNumber) {
  if (subjectId && chapterNumber) {
    renderSubjectStudyGuide(tab, subjectId, chapterNumber);
    return;
  }
  const chapter = state.chapter;
  main.innerHTML = `
    <section class="lesson-header"><div><span class="eyebrow">Mathematics • ${escapeHtml(chapter.chapterNumber)}</span><h1>${escapeHtml(chapter.title)}</h1></div><strong>${state.character.icon} ${escapeHtml(state.character.name)}</strong></section>
    <div class="learning-tabs" role="tablist">
      <button class="learning-tab ${tab === "read" ? "active" : ""}" data-tab="read" role="tab"><span>📖</span>READ</button>
      <button class="learning-tab ${tab === "watch" ? "active" : ""}" data-tab="watch" role="tab"><span>💬</span>WATCH</button>
      <button class="learning-tab ${tab === "play" ? "active" : ""}" data-tab="play" role="tab"><span>🎮</span>PLAY</button>
      <button class="learning-tab ${tab === "practice" ? "active" : ""}" data-tab="practice" role="tab"><span>✏️</span>PRACTICE</button>
    </div><section id="lesson-panel"></section>`;
  document.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => location.hash = `#lesson/${b.dataset.tab}`);
  if (tab === "read") renderRead();
  else if (tab === "watch") renderWatch();
  else if (tab === "play") renderPlay();
  else renderPractice();
}

function renderRead() {
  const panel = document.querySelector("#lesson-panel");
  panel.innerHTML = `<article class="panel"><h2>Easy Explanation</h2>
    <p>${escapeHtml(state.chapter.englishExplanation)}</p><p lang="hi">${escapeHtml(state.chapter.hindiExplanation)}</p>
    <h3>Important concepts</h3><div class="concept-grid">${state.chapter.learningObjectives.map((x,i) => `<div class="concept-card"><strong>${i+1}. ${escapeHtml(x)}</strong></div>`).join("")}</div>
    <h3>Remember these words</h3><div class="concept-grid">${state.chapter.vocabulary.map(v => `<div class="concept-card"><strong>${escapeHtml(v.word)}</strong><p>${escapeHtml(v.meaning)}<br><span lang="hi">${escapeHtml(v.hindi)}</span></p></div>`).join("")}</div>
    <button class="primary" id="open-flashcards">Flashcards</button> <button class="secondary" id="print-notes">Print revision notes</button></article>`;
  document.querySelector("#print-notes").onclick = () => window.print();
  document.querySelector("#open-flashcards").onclick = renderFlashcards;
}

let comicIndex = 0;
function renderWatch() {
  const panel = document.querySelector("#lesson-panel");
  function draw() {
    const scene = state.chapter.comic[comicIndex];
    panel.innerHTML = `<section class="panel"><h2>Personalized Comic</h2>
      <div class="comic-stage"><div class="speech"><strong>${escapeHtml(scene.english)}</strong><br><span lang="hi">${escapeHtml(scene.hindi)}</span></div><div class="comic-character">${state.character.icon}</div><div class="comic-object">${scene.object}</div></div>
      <div class="comic-controls"><button class="secondary" id="comic-prev">Previous</button><button class="primary" id="comic-next">Next</button><button class="secondary" id="comic-restart">Restart</button><button class="secondary" id="comic-speak">🔊 Listen</button></div>
      <p>Panel ${comicIndex + 1} of ${state.chapter.comic.length}</p></section>`;
    document.querySelector("#comic-prev").onclick = () => { comicIndex = Math.max(0, comicIndex - 1); draw(); };
    document.querySelector("#comic-next").onclick = () => { comicIndex = Math.min(state.chapter.comic.length - 1, comicIndex + 1); state.progress.comicPanels += 1; saveProgress(); draw(); };
    document.querySelector("#comic-restart").onclick = () => { comicIndex = 0; draw(); };
    document.querySelector("#comic-speak").onclick = () => speak(`${scene.english}. ${scene.hindi}`);
  }
  draw();
}

function speak(text) {
  if (!("speechSynthesis" in window)) { alert("Audio narration is not supported by this browser."); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  window.speechSynthesis.speak(utterance);
}

function renderPlay() {
  const panel = document.querySelector("#lesson-panel");
  panel.innerHTML = `<section class="panel"><h2>Addition Adventure</h2><p>Collect both groups and find the total.</p>
    <div class="game-box"><label>First number <input id="number-a" type="number" min="0" max="10" value="3"></label>
      <label>Second number <input id="number-b" type="number" min="0" max="10" value="4"></label>
      <div class="object-row" id="objects-a"></div><div class="object-row" id="objects-b"></div>
      <h3 id="game-answer">3 + 4 = 7</h3><button class="secondary" id="game-reset">Reset</button></div></section>`;
  const a = document.querySelector("#number-a"), b = document.querySelector("#number-b");
  function update() {
    const x = Math.max(0, Math.min(10, Number(a.value) || 0));
    const y = Math.max(0, Math.min(10, Number(b.value) || 0));
    document.querySelector("#objects-a").textContent = "🍎 ".repeat(x);
    document.querySelector("#objects-b").textContent = "🍎 ".repeat(y);
    document.querySelector("#game-answer").textContent = `${x} + ${y} = ${x+y}`;
  }
  a.oninput = update; b.oninput = update;
  document.querySelector("#game-reset").onclick = () => { a.value = 3; b.value = 4; update(); };
  document.querySelector("#objects-a").textContent = "🍎 🍎 🍎";
  document.querySelector("#objects-b").textContent = "🍎 🍎 🍎 🍎";
  document.querySelector("#game-reset").onclick = () => { a.value = 3; b.value = 4; update(); };
  document.querySelector("#game-reset").addEventListener("click", () => { state.progress.gamesPlayed += 1; addHistory("Practised Addition Adventure"); }, { once:true });
}

let questionIndex = 0;
function renderPractice() {
  const panel = document.querySelector("#lesson-panel");
  panel.innerHTML = `<section class="panel"><h2>Practice</h2><p>Choose how you would like to practise.</p>
    <div class="practice-grid">
      <button class="practice-card" id="online-practice"><span>✏️</span><strong>Online Practice</strong><small>Immediate feedback and hints</small></button>
      <button class="practice-card" id="chapter-test"><span>📝</span><strong>Chapter Test</strong><small>5 questions, no timer</small></button>
      <button class="practice-card" id="print-workbook"><span>📄</span><strong>Printable Workbook</strong><small>A4 print-friendly activities</small></button>
    </div></section>`;
  document.querySelector("#online-practice").onclick = () => renderPracticeQuestions(false);
  document.querySelector("#chapter-test").onclick = () => renderPracticeQuestions(true);
  document.querySelector("#print-workbook").onclick = renderWorkbook;
}

function renderPracticeQuestions(isTest) {
  questionIndex = 0;
  practiceSession = { correct: 0, incorrect: 0, isTest };
  renderQuestion(isTest);
}

function renderQuestion(isTest) {
  const panel = document.querySelector("#lesson-panel");
  const q = state.chapter.practice[questionIndex];
  panel.innerHTML = `<section class="panel"><h2>${isTest ? "Chapter Test" : "Practice"} ${questionIndex + 1} of ${state.chapter.practice.length}</h2>
    <p><strong>${escapeHtml(q.question)}</strong></p><div class="quiz-options">${q.options.map(o => `<button class="quiz-option" data-answer="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join("")}</div>
    <div id="quiz-feedback"></div></section>`;
  document.querySelectorAll("[data-answer]").forEach(button => button.onclick = () => {
    const correct = button.dataset.answer === q.answer;
    document.querySelectorAll("[data-answer]").forEach(b => b.disabled = true);
    button.classList.add(correct ? "correct" : "wrong");
    if (correct) state.progress.correct += 1; else { state.progress.incorrect += 1; }
    if (practiceSession) {
      if (correct) practiceSession.correct += 1; else practiceSession.incorrect += 1;
    }
    if (correct && state.progress.correct % 5 === 0) state.progress.stars += 1;
    saveProgress();
    document.querySelector("#quiz-feedback").innerHTML = `<div class="feedback">${correct ? "✅ Correct!" : "Try again!"} ${escapeHtml(q.explanation)}<br><button class="primary" id="next-question">${questionIndex === state.chapter.practice.length-1 ? "Finish" : "Next Question"}</button></div>`;
    document.querySelector("#next-question").onclick = () => {
      if (questionIndex === state.chapter.practice.length-1) {
        if (isTest && state.progress.chaptersCompleted === 0) state.progress.chaptersCompleted = 1;
        addHistory(`${isTest ? "Completed chapter test" : "Completed practice"} for Counting and Addition`);
        const sessionCorrect = practiceSession ? practiceSession.correct : 0;
        const sessionIncorrect = practiceSession ? practiceSession.incorrect : 0;
        panel.innerHTML = `<section class="panel"><h2>${isTest ? "Test complete" : "Practice complete"} 🎉</h2>
          <p>Correct: ${sessionCorrect} · Incorrect: ${sessionIncorrect}</p>
          <p>You can retry without losing your progress history.</p>
          <button class="primary" id="retry-practice">${isTest ? "Retry Test" : "Retry Practice"}</button>
          <button class="secondary" id="review-mistakes">Review progress</button></section>`;
        document.querySelector("#retry-practice").onclick = () => renderPracticeQuestions(isTest);
        document.querySelector("#review-mistakes").onclick = () => location.hash = "#progress";
      } else { questionIndex += 1; renderQuestion(isTest); }
    };
  });
}

let flashcardIndex = 0;
let flashcardRevealed = false;
let practiceSession = null;

function renderFlashcards() {
  flashcardIndex = 0;
  flashcardRevealed = false;
  drawFlashcard();
}

function drawFlashcard() {
  const panel = document.querySelector("#lesson-panel");
  const card = state.chapter.vocabulary[flashcardIndex];
  panel.innerHTML = `<section class="panel"><h2>Remember Words</h2>
    <button class="flashcard ${flashcardRevealed ? "revealed" : ""}" id="flashcard-card" aria-label="Tap to reveal meaning">
      <span>${escapeHtml(card.word)}</span>
      ${flashcardRevealed ? `<strong>${escapeHtml(card.meaning)}</strong><b lang="hi">${escapeHtml(card.hindi)}</b><small>${escapeHtml(card.example)}</small>` : `<small>Tap to reveal</small>`}
    </button>
    <div class="comic-controls"><button class="secondary" id="flash-prev">Previous</button><button class="primary" id="flash-next">Next</button><button class="secondary" id="flash-speak">🔊 Repeat</button></div>
    <p>Card ${flashcardIndex + 1} of ${state.chapter.vocabulary.length}</p></section>`;
  document.querySelector("#flashcard-card").onclick = () => { flashcardRevealed = !flashcardRevealed; drawFlashcard(); };
  document.querySelector("#flash-prev").onclick = () => { flashcardIndex = (flashcardIndex - 1 + state.chapter.vocabulary.length) % state.chapter.vocabulary.length; flashcardRevealed = false; drawFlashcard(); };
  document.querySelector("#flash-next").onclick = () => { flashcardIndex = (flashcardIndex + 1) % state.chapter.vocabulary.length; flashcardRevealed = false; drawFlashcard(); };
  document.querySelector("#flash-speak").onclick = () => speak(`${card.word}. ${card.meaning}. ${card.example}`);
}

function renderWorkbook() {
  const panel = document.querySelector("#lesson-panel");
  panel.innerHTML = `<article class="panel printable-workbook"><header><span class="eyebrow">My Smart Class 3</span><h2>Counting and Addition Workbook</h2></header>
    <div class="student-lines"><label>Student name: ____________________</label><label>Class / Section: ________</label><label>Date: __________</label></div>
    <ol><li>Write the sum of 3 and 4: ____________________</li><li>Draw 5 apples in the box. <div class="drawing-box"></div></li><li>Circle True or False: 6 + 1 = 8 &nbsp; [ True ] [ False ]</li><li>Riya has 2 pencils. Aman gives her 3 more. How many pencils now? ____________________</li></ol>
    <button class="primary" id="print-workbook-button">Print / Save as PDF</button></article>`;
  document.querySelector("#print-workbook-button").onclick = () => window.print();
}

function renderGames() {
  main.innerHTML = `<div class="section-title"><h2>Games</h2></div><div class="chapter-grid"><button class="chapter-card" id="addition-game"><span class="chapter-number">MATHEMATICS</span><h3>Addition Adventure</h3><p>Build totals with visual objects.</p><span class="status-pill">Ready to play</span></button></div>`;
  document.querySelector("#addition-game").onclick = () => location.hash = "#lesson/play";
}

function renderProgress() {
  const avg = state.progress.correct + state.progress.incorrect ? Math.round(state.progress.correct / (state.progress.correct + state.progress.incorrect) * 100) : 0;
  main.innerHTML = `<div class="section-title"><h2>Learning Progress</h2></div>
    <div class="stats-grid"><div class="stat-card"><strong>${overallProgress()}%</strong>Overall progress</div><div class="stat-card"><strong>${avg}%</strong>Practice accuracy</div><div class="stat-card"><strong>${state.progress.stars}</strong>Stars</div><div class="stat-card"><strong>${state.progress.comicPanels}</strong>Comic panels viewed</div></div>
    <section class="panel" style="margin-top:18px"><h3>Recent activity</h3>${state.progress.history.length ? `<ul>${state.progress.history.map(x => `<li>${escapeHtml(x.text)} — ${new Date(x.date).toLocaleString()}</li>`).join("")}</ul>` : "<p>No activity yet.</p>"}
    <h3>Parent / Teacher tools</h3>
    <button class="primary" id="export-progress">Export progress</button>
    <button class="secondary" id="import-progress">Import progress</button>
    <input type="file" id="import-file" accept="application/json" hidden>
    <button class="secondary" id="reset-progress">Reset progress</button></section>`;
  document.querySelector("#export-progress").onclick = () => {
    const blob = new Blob([JSON.stringify(state.progress, null, 2)], { type:"application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = "my-smart-class-progress.json"; a.click(); URL.revokeObjectURL(url);
  };
  document.querySelector("#reset-progress").onclick = () => {
    if (!confirm("Reset all saved learning progress?")) return;
    state.progress = {chaptersOpened:0,chaptersCompleted:0,gamesPlayed:0,correct:0,incorrect:0,stars:0,history:[],comicPanels:0};
    saveProgress(); addHistory("Progress reset"); renderProgress();
  };
  document.querySelector("#import-progress").onclick = () => document.querySelector("#import-file").click();
  document.querySelector("#import-file").onchange = event => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        if (!imported || typeof imported !== "object" || !Array.isArray(imported.history)) throw new Error("Invalid progress file");
        state.progress = imported;
        saveProgress();
        addHistory("Progress imported");
        renderProgress();
      } catch (error) {
        alert(`Could not import progress: ${error.message}`);
      }
    };
    reader.readAsText(file);
  };
}

document.querySelector("#home-brand").onclick = () => location.hash = "#home";
document.querySelector("#character-chip").onclick = () => dialog.showModal();
document.querySelector("#character-grid").addEventListener("click", event => {
  const card = event.target.closest("[data-character]");
  if (!card) return;
  state.character = state.characters.find(c => c.id === card.dataset.character);
  localStorage.setItem("msc-character", JSON.stringify(state.character));
  renderCharacter(); dialog.close(); renderRoute();
});
document.querySelectorAll(".nav-item").forEach(button => button.onclick = () => location.hash = `#${button.dataset.route}`);
window.addEventListener("hashchange", renderRoute);
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  const button = document.querySelector("#install-app");
  if (button) button.hidden = false;
});

if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("service-worker.js").catch(() => {}));
loadData().catch(error => {
  main.innerHTML = `<section class="panel"><h1>Unable to load content</h1><p>${escapeHtml(error.message)}</p><p>Run this project with a local web server instead of opening index.html directly.</p></section>`;
});
