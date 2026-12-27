import { KEYS, readDraft, jobTarget, resumeStatus, planAtsTransfer, planCoverTransfer } from './model.mjs';

const $ = id => document.getElementById(id);
const form = $('target-form');
const includeResume = $('transfer-resume');
let storage;
function status(message, error = false) {
  $('career-status').textContent = message;
  $('career-status').dataset.error = String(error);
}
function formTarget() {
  return jobTarget({ title: form.elements.title.value, company: form.elements.company.value, description: form.elements.description.value });
}
function showTarget(value) {
  const job = jobTarget(value);
  for (const key of ['title', 'company', 'description']) form.elements[key].value = job[key];
}
function saveTarget() {
  const job = formTarget();
  storage.setItem(KEYS.target, JSON.stringify(job));
  return job;
}
function refresh() {
  const resume = readDraft(storage, KEYS.resume);
  const ats = readDraft(storage, KEYS.ats);
  const cover = readDraft(storage, KEYS.cover);
  const result = resumeStatus(resume);
  $('resume-status').textContent = !result.hasContent ? 'No saved resume yet' : result.hasTemplatePrompts ? 'Saved draft · complete template prompts first' : 'Saved resume available';
  includeResume.disabled = !result.hasContent || result.hasTemplatePrompts;
  if (includeResume.disabled) includeResume.checked = false;
  $('ats-status').textContent = ats.resume || ats.jobDescription ? 'Saved ATS draft available' : 'Ready for a new comparison';
  $('cover-status').textContent = cover.letterText ? 'Existing letter saved' : cover.job?.title || cover.basics?.name ? 'Saved cover letter details available' : 'Ready for a new letter';
  $('import-ats').disabled = !ats.jobDescription;
  $('import-cover').disabled = !cover.job?.title && !cover.job?.company && !cover.job?.description;
  return { resume, ats, cover, result };
}
function attempt(action) {
  try { action(); } catch (error) { status(error.message || 'Browser storage is unavailable.', true); }
}
function send(destination) {
  attempt(() => {
    // Always read current destination data, not a stale copy captured when the page loaded.
    const { resume, ats, cover } = refresh();
    const job = formTarget();
    const transfer = destination === 'ats' ? planAtsTransfer(ats, resume, job, includeResume.checked)
      : planCoverTransfer(cover, resume, job, includeResume.checked);
    const targetName = destination === 'ats' ? 'ATS Checker' : 'Cover Letter Builder';
    let message = 'Transfer this job target to ' + targetName + '?';
    if (transfer.conflicts.length) message += '\n\nThis will replace these existing fields: ' + transfer.conflicts.join(', ') + '.';
    if (transfer.existingLetter) message += '\n\nYour existing letter text will remain unchanged. Review it and update it for the new job.';
    message += '\n\nClose other tabs of the destination tool before continuing.';
    if (!window.confirm(message)) return;
    saveTarget();
    storage.setItem(KEYS[destination], JSON.stringify(transfer.next));
    window.location.assign('/tools/' + (destination === 'ats' ? 'ats/' : 'cover/'));
  });
}
try {
  storage = window.localStorage;
  showTarget(readDraft(storage, KEYS.target));
  const { result } = refresh();
  includeResume.checked = result.hasContent && !result.hasTemplatePrompts;
} catch (error) {
  status('Saved drafts could not be accessed. You can still open the individual tools: ' + error.message, true);
}
form.addEventListener('submit', event => {
  event.preventDefault();
  attempt(() => { saveTarget(); status('Job target saved in this browser.'); });
});
$('clear-target').addEventListener('click', () => attempt(() => {
  if (!window.confirm('Clear the shared job target? Your original tool drafts will not be deleted.')) return;
  storage.removeItem(KEYS.target); showTarget({}); status('Shared job target cleared.');
}));
$('import-ats').addEventListener('click', () => attempt(() => {
  const ats = readDraft(storage, KEYS.ats);
  if (!ats.jobDescription || !window.confirm('Replace the shared description with the saved ATS posting?')) return;
  const current = formTarget();
  showTarget({ ...current, title: ats.role || current.title, description: ats.jobDescription });
  status('Posting loaded. Review the title and company, then save or transfer.');
}));
$('import-cover').addEventListener('click', () => attempt(() => {
  const cover = readDraft(storage, KEYS.cover);
  if (!cover.job || !window.confirm('Replace the shared job target with the saved cover letter target?')) return;
  showTarget(cover.job); status('Cover letter target loaded. Save or transfer when ready.');
}));
$('send-ats').addEventListener('click', () => send('ats'));
$('send-cover').addEventListener('click', () => send('cover'));
window.addEventListener('storage', () => attempt(refresh));
window.addEventListener('pageshow', event => { if (event.persisted) attempt(refresh); });
