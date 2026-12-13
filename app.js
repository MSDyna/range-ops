const $ = id => document.getElementById(id);

let courses = [];
let activeCourse = null;
let activeCourseIndex = -1;
let activeStageIndex = 0;

const footerLabel = document.querySelector('footer span');
if (footerLabel) footerLabel.textContent = 'v1.0';

const sections = ['home', 'hitFactorScreen', 'shotTimerScreen', 'safetyView', 'medicalView', 'courseList', 'courseDetail', 'stageDetail', 'qualificationEditor', 'stageEditor', 'drillLibraryScreen', 'drillEditorScreen', 'drillDetailScreen', 'dryFireHome', 'dryFireLesson', 'liveFireHome', 'trainingJournal', 'trainingChallenges', 'incidentReportScreen'];

// Keep the browser's history in sync with the app's in-page navigation.
function navigationState(id) {
  return {
    rangeBuddy: true,
    section: id,
    courseIndex: activeCourseIndex,
    stageIndex: activeStageIndex
  };
}

function show(id, historyMode = 'push') {
  sections.forEach(section => $(section)?.classList.toggle('hidden', section !== id));
  const state = navigationState(id);
  if (historyMode === 'push') history.pushState(state, '', window.location.href);
  else if (historyMode === 'replace') history.replaceState(state, '', window.location.href);
  window.scrollTo(0, 0);
}

function restoreNavigationState(state) {
  const id = sections.includes(state?.section) ? state.section : 'home';

  if (Number.isInteger(state?.courseIndex) && state.courseIndex >= 0 && state.courseIndex < courses.length) {
    activeCourseIndex = state.courseIndex;
    activeCourse = courses[activeCourseIndex];
    activeStageIndex = Number.isInteger(state.stageIndex) ? state.stageIndex : 0;

    if (id === 'courseDetail') {
      if ($('courseTitle')) $('courseTitle').textContent = activeCourse.name;
      if ($('courseMeta')) $('courseMeta').textContent = activeCourse.rounds || '';
      if ($('courseStandard')) $('courseStandard').textContent = activeCourse.standard || '';
      renderStages();
    } else if (id === 'stageDetail') {
      const stage = activeCourse.stages?.[activeStageIndex];
      if (stage) {
        if ($('stageHeading')) $('stageHeading').textContent = stage.title || `Stage ${activeStageIndex + 1}`;
        if ($('stageDescriptionDisplay')) $('stageDescriptionDisplay').textContent = stage.description || 'Briefing details have not been added.';
        window.setRangeOpsStageTimerDuration?.(stage.parSeconds == null ? 0 : stage.parSeconds);
        updateStageNavigation();
      } else {
        show('courseDetail', 'replace');
        return;
      }
    }
  }

  show(id, 'none');
}

history.replaceState(navigationState('home'), '', window.location.href);
window.addEventListener('popstate', event => restoreNavigationState(event.state));

// Shared handler called by the native Android Activity for the phone Back button.
// Return true when Range Ops handled the press; false lets Android exit/minimize normally.
window.rangeOpsHandleBack = function() {
  const currentSection = sections.find(section => !$(section)?.classList.contains('hidden')) || 'home';
  if (currentSection === 'home') return false;

  // If the current entry belongs to Range Ops, move back through the app stack.
  // Otherwise return safely to Home rather than allowing Android to close the app.
  if (history.state?.rangeBuddy && history.state.section === currentSection && history.length > 1) {
    history.back();
  } else {
    show('home', 'replace');
  }
  return true;
};

// Keyboard Back/Escape fallback for devices and desktop testing.
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape' && event.key !== 'BrowserBack') return;
  const handled = window.rangeOpsHandleBack();
  if (handled) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);


// Navigation
$('courses')?.addEventListener('click', () => show('courseList'));
$('incidentReportLink')?.addEventListener('click', () => { window.initIncidentReport?.(); show('incidentReportScreen'); });
$('safety')?.addEventListener('click', () => show('safetyView'));
$('medical')?.addEventListener('click', () => show('medicalView'));
$('hitFactorLink')?.addEventListener('click', () => show('hitFactorScreen'));
$('shotTimerLink')?.addEventListener('click', () => show('shotTimerScreen'));

// Shared Hit Factor Calculator behavior for the home screen and drill detail pages.
let hitFactorCalculatorCount = 0;
window.initRangeBuddyHitFactorCalculator = function(root) {
  if (!root || root.dataset.hfInitialized === 'true') return;
  root.dataset.hfInitialized = 'true';
  const calculatorId = ++hitFactorCalculatorCount;
  const field = name => root.querySelector(`[data-hf="${name}"]`);
  const points = field('points');
  const timeStrings = root.querySelector('[data-hf-time-strings]');
  const addTimeString = field('addTimeString');
  const alpha = field('alpha');
  const charlie = field('charlie');
  const delta = field('delta');
  const misses = field('misses');
  const noShoots = field('noShoots');
  const result = field('result');
  const explanation = field('explanation');
  let nextTimeStringId = 2;
  function updateTimeStringLabels() {
    timeStrings?.querySelectorAll('[data-hf-time-row]').forEach((row, index) => {
      const input = row.querySelector('[data-hf="time"]');
      const label = row.querySelector('label');
      const removeButton = row.querySelector('[data-hf-remove-time-string]');
      if (label && input) label.textContent = `String ${index + 1} time (seconds)`;
      if (removeButton) removeButton.setAttribute('aria-label', `Remove string ${index + 1}`);
    });
  }
  function addTimeInput() {
    if (!timeStrings) return;
    const row = document.createElement('div');
    row.className = 'hf-time-row';
    row.dataset.hfTimeRow = '';
    const inputId = `hfTimeString${calculatorId}-${nextTimeStringId++}`;
    const label = document.createElement('label');
    label.htmlFor = inputId;
    const input = document.createElement('input');
    input.id = inputId;
    input.dataset.hf = 'time';
    input.type = 'number';
    input.min = '0';
    input.step = 'any';
    input.inputMode = 'decimal';
    input.placeholder = 'Example: 18.45';
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'secondary';
    removeButton.dataset.hfRemoveTimeString = '';
    removeButton.textContent = 'Remove';
    removeButton.addEventListener('click', () => {
      row.remove();
      updateTimeStringLabels();
      calculate();
    });
    row.append(label, input, removeButton);
    timeStrings.append(row);
    updateTimeStringLabels();
    calculate();
    input.focus();
  }
  function calculate() {
    const rawPoints = points?.value ?? '';
    const p = Number(rawPoints);
    const rawTimes = Array.from(root.querySelectorAll('[data-hf="time"]'), input => input.value);
    const seconds = rawTimes.reduce((total, rawTime) => total + Number(rawTime), 0);
    const missCount = misses?.value === '' || misses?.value == null ? 0 : Number(misses.value);
    const noShootCount = noShoots?.value === '' || noShoots?.value == null ? 0 : Number(noShoots.value);
    if ([missCount, noShootCount].some(count => !Number.isInteger(count) || count < 0)) {
      if (result) result.textContent = '—';
      if (explanation) explanation.textContent = 'Enter valid penalty counts.';
      return;
    }
    if (rawPoints === '' || !Number.isFinite(p)) {
      if (result) result.textContent = '—';
      if (explanation) explanation.textContent = 'Enter valid points and a time greater than zero.';
      return;
    }
    if (rawTimes.some(rawTime => rawTime === '')) {
      if (result) result.textContent = '—';
      if (explanation) explanation.textContent = 'Enter a time for each string.';
      return;
    }
    if (rawTimes.some(rawTime => !Number.isFinite(Number(rawTime)) || Number(rawTime) <= 0)) {
      if (result) result.textContent = '—';
      if (explanation) explanation.textContent = 'Each string time must be greater than zero.';
      return;
    }
    const penalty = (missCount + noShootCount) * 10;
    const adjustedPoints = p - penalty;
    if (result) result.textContent = (adjustedPoints / seconds).toFixed(3);
    if (explanation) explanation.textContent = adjustedPoints + ' points (' + p + ' − ' + penalty + ' penalty points) ÷ ' + seconds + ' total seconds';
  }
  function updatePointsFromHits() {
    const fields = [alpha, charlie, delta];
    if (!fields.some(input => input?.value !== '')) return;
    const counts = fields.map(input => input?.value === '' ? 0 : Number(input.value));
    if (counts.some(count => !Number.isInteger(count) || count < 0)) return;
    if (points) points.value = String(counts[0] * 5 + counts[1] * 3 + counts[2]);
    calculate();
  }
  [alpha, charlie, delta, misses, noShoots].forEach(input => input?.addEventListener('input', input => {
    if (input.target === misses || input.target === noShoots) calculate();
    else updatePointsFromHits();
  }));
  points?.addEventListener('input', calculate);
  timeStrings?.addEventListener('input', calculate);
  addTimeString?.addEventListener('click', addTimeInput);
  field('clear')?.addEventListener('click', () => {
    timeStrings?.querySelectorAll('[data-hf-time-row]').forEach((row, index) => { if (index > 0) row.remove(); });
    timeStrings?.querySelectorAll('[data-hf="time"]').forEach(input => { input.value = ''; });
    [points, alpha, charlie, delta, misses, noShoots].forEach(input => { if (input) input.value = ''; });
    updateTimeStringLabels();
    calculate();
  });
};
window.initRangeBuddyHitFactorCalculator(document.getElementById('hitFactorScreen'));

$('backStage')?.addEventListener('click', () => show('courseDetail', 'replace'));
document.querySelectorAll('[data-home]').forEach(button => button.addEventListener('click', () => show('home', 'replace')));

// Easter egg
let logoTapCount = 0;
let logoTapReset = null;
function triggerEasterEgg() {
  logoTapCount++;
  clearTimeout(logoTapReset);
  logoTapReset = setTimeout(() => { logoTapCount = 0; }, 3000);
  if (logoTapCount >= 3) {
    logoTapCount = 0;
    const message = $('easterEggMessage');
    if (!message) return;
    message.hidden = false;
    message.classList.add('show');
    setTimeout(() => { message.classList.remove('show'); message.hidden = true; }, 2200);
  }
}
$('easterEggTrigger')?.addEventListener('click', triggerEasterEgg);
$('easterEggTrigger')?.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    triggerEasterEgg();
  }
});

// Medical briefing: automatically persist entered information on this device.
const medicalStorageKey = 'rangeUtilityMedicalBriefing';
const medicalFields = [...document.querySelectorAll('#medicalView input:not([type="checkbox"]), #medicalView textarea')];
function saveMedicalBriefing() {
  const values = {};
  medicalFields.forEach(field => { values[field.id] = field.value; });
  try { localStorage.setItem(medicalStorageKey, JSON.stringify(values)); }
  catch (error) { console.warn('Medical briefing could not be saved on this device.', error); }
}
function restoreMedicalBriefing() {
  try {
    const saved = JSON.parse(localStorage.getItem(medicalStorageKey) || '{}');
    medicalFields.forEach(field => {
      if (Object.prototype.hasOwnProperty.call(saved, field.id)) field.value = saved[field.id];
    });
  } catch (error) {
    console.warn('Saved medical briefing could not be restored.', error);
  }
}
medicalFields.forEach(field => {
  field.addEventListener('input', saveMedicalBriefing);
  field.addEventListener('change', saveMedicalBriefing);
});
restoreMedicalBriefing();
$('newMedicalBriefing')?.addEventListener('click', () => {
  if (!window.confirm('Start a new medical briefing? This clears all entered information saved on this device.')) return;
  medicalFields.forEach(field => { field.value = ''; });
  try { localStorage.removeItem(medicalStorageKey); }
  catch (error) { console.warn('Saved medical briefing could not be cleared.', error); }
});

// Course loading and navigation
function makeTileIcon(kind) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'tile-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const paths = {
    course: ['M8 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3', 'M9 3h6v4H9z', 'M8 12h8', 'M8 16h8'],
    stage: ['M8 4H6a2 2 0 0 0-2 2v14h16V6a2 2 0 0 0-2-2h-2', 'M9 2h6v4H9z', 'M8 11h8', 'M8 15h8', 'M8 19h5']
  };
  (paths[kind] || paths.course).forEach(d => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
  });
  return svg;
}

function renderCourses() {
  const root = $('courseButtons');
  if (!root) return;
  root.replaceChildren();
  if (!courses.length) {
    const empty = document.createElement('p');
    empty.className = 'qualification-empty';
    empty.textContent = 'No qualifications yet. Create a qualification or import a .fieldops file to get started.';
    root.append(empty);
    return;
  }
  courses.forEach(course => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tile';
    const span = document.createElement('span');
    const name = document.createElement('b');
    name.textContent = course.name;
    const small = document.createElement('small');
    small.textContent = course.rounds || 'Qualification course';
    span.append(name, small);
    button.append(makeTileIcon('course'), span);
    button.append(document.createTextNode(' ›'));
    button.addEventListener('click', () => openCourse(course));
    root.append(button);
  });
}

function openCourse(course) {
  activeCourse = course;
  activeCourseIndex = courses.indexOf(course);
  activeStageIndex = 0;
  if ($('courseTitle')) $('courseTitle').textContent = course.name;
  if ($('courseMeta')) $('courseMeta').textContent = course.rounds || '';
  if ($('courseStandard')) $('courseStandard').textContent = course.standard || '';
  renderStages();
  show('courseDetail');
}

function renderStages() {
  const root = $('stages');
  if (!root || !activeCourse) return;
  root.replaceChildren();
  if (!(activeCourse.stages || []).length) {
    const empty = document.createElement('p');
    empty.className = 'qualification-empty';
    empty.textContent = 'No stages have been added yet. Select Add Stage to build this qualification.';
    root.append(empty);
    return;
  }
  (activeCourse.stages || []).forEach((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tile';
    const span = document.createElement('span');
    const title = document.createElement('b');
    title.textContent = item.title || `Stage ${index + 1}`;
    const small = document.createElement('small');
    small.textContent = 'Open stage briefing';
    span.append(title, small);
    button.append(makeTileIcon('stage'), span);
    button.append(document.createTextNode(' ›'));
    button.addEventListener('click', () => openStage(item, index));
    root.append(button);
  });
}

function openStage(item, index) {
  activeStageIndex = index;
  if ($('stageHeading')) $('stageHeading').textContent = item.title || `Stage ${index + 1}`;
  if ($('stageDescriptionDisplay')) $('stageDescriptionDisplay').textContent = item.description || 'Briefing details have not been added.';
  window.setRangeOpsStageTimerDuration?.(item.parSeconds == null ? 0 : item.parSeconds);
  updateStageNavigation();
  show('stageDetail');
}

function updateStageNavigation() {
  const list = activeCourse?.stages || [];
  const previous = $('previousStage');
  const next = $('nextStage');
  if (previous) previous.disabled = activeStageIndex <= 0;
  if (next) next.textContent = activeStageIndex >= list.length - 1 ? 'Back to Course ›' : 'Continue to Next Stage ›';
}
$('previousStage')?.addEventListener('click', () => {
  if (activeStageIndex > 0) openStage(activeCourse.stages[activeStageIndex - 1], activeStageIndex - 1);
});
$('nextStage')?.addEventListener('click', () => {
  const list = activeCourse?.stages || [];
  if (activeStageIndex < list.length - 1) openStage(list[activeStageIndex + 1], activeStageIndex + 1);
  else show('courseDetail', 'replace');
});

const qualificationsStorageKey = 'rangeOpsQualificationsV1';

function saveCourseData() {
  try {
    localStorage.setItem(qualificationsStorageKey, JSON.stringify(courses));
    return true;
  } catch (error) {
    console.warn('Qualifications could not be saved on this device.', error);
    if ($('status')) $('status').textContent = 'Storage unavailable';
    alert('Range Ops could not save your qualifications on this device. Export a backup and check available device storage.');
    return false;
  }
}

function loadCourseData() {
  try {
    const saved = localStorage.getItem(qualificationsStorageKey);
    courses = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(courses)) throw new Error('Saved qualification data is not a list.');
  } catch (error) {
    console.warn('Saved qualifications could not be loaded.', error);
    courses = [];
    if ($('status')) $('status').textContent = 'Qualifications unavailable';
  }
  renderCourses();
}

loadCourseData();

document.querySelector('[data-stage-countdown] [data-timer-duration]')?.addEventListener('change', event => {
  const stage = activeCourse?.stages?.[activeStageIndex];
  if (!stage) return;
  const value = event.target.value.trim();
  if (value === '') stage.parSeconds = null;
  else {
    const seconds = Number(value);
    if (!Number.isFinite(seconds) || seconds < 0 || seconds > 999.99) return;
    stage.parSeconds = seconds;
  }
  saveCourseData();
});

// Service worker is used by the browser/PWA build. The native APK bundles
// its assets locally and does not need a second cache layer.
const isNativeApp = window.Capacitor?.isNativePlatform?.() === true;
if (!isNativeApp && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js')
      .then(() => { if ($('status')) $('status').textContent = 'Offline ready'; })
      .catch(() => { if ($('status')) $('status').textContent = 'Offline unavailable'; });
  });
}


// Dismiss the branded launch screen after the first page has rendered.
window.addEventListener('load', () => {
  const splash = document.getElementById('appSplash');
  if (!splash) return;
  window.setTimeout(() => splash.classList.add('is-hidden'), 2000);
  window.setTimeout(() => splash.remove(), 2300);
});
