// Browser-local transfers into the existing, versioned career-tool drafts.
import { hasPrompts, toResumeText } from '../../src/utils/resumeText.js';

export const KEYS = Object.freeze({
  target: 'cg_career_suite_target_v1',
  resume: 'cg_resume_builder_draft_v2',
  ats: 'cg_ats_checker_draft_v2',
  cover: 'cg.coverLetter.draft.v3',
});
const clean = value => typeof value === 'string' ? value.trim() : '';
const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};

export function readDraft(storage, key) {
  const raw = storage.getItem(key);
  if (raw === null) return {};
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('A saved draft is not in the expected format. Open its original tool to review it.');
  }
  return parsed;
}

export function jobTarget(input) {
  const data = object(input);
  return { title: clean(data.title), company: clean(data.company), description: clean(data.description) };
}

export function getResumeData(draft) {
  const source = object(object(draft).data);
  const fields = ['name', 'position', 'email', 'phone', 'location', 'linkedin', 'website',
    'summary', 'experience', 'education', 'skills', 'certifications', 'projects', 'volunteer'];
  return Object.fromEntries(fields.map(key => [key, clean(source[key])]));
}

export function resumeStatus(draft) {
  const data = getResumeData(draft);
  const hasContent = Object.values(data).some(Boolean);
  const hasTemplatePrompts = Object.values(data).some(value => hasPrompts(value));
  return { hasContent, hasTemplatePrompts };
}

function assign(target, key, value, conflicts, label, { clear = false } = {}) {
  if (!value && !clear) return;
  if (clean(target[key]) && clean(target[key]) !== value) conflicts.push(label);
  target[key] = value;
}

export function planAtsTransfer(savedAts, savedResume, target, useResume = true) {
  const next = { ...object(savedAts) };
  const conflicts = [];
  const job = jobTarget(target);
  if (!job.description) throw new Error('Enter a job description before sending it to the ATS Checker.');
  if (useResume) {
    const status = resumeStatus(savedResume);
    if (!status.hasContent) throw new Error('Save a resume in the Resume Builder first, or turn off the resume transfer.');
    if (status.hasTemplatePrompts) throw new Error('Complete or remove the marked resume template prompts before transferring.');
    assign(next, 'resume', toResumeText(getResumeData(savedResume)), conflicts, 'resume text');
  }
  assign(next, 'jobDescription', job.description, conflicts, 'job description');
  // The ATS role selector accepts only predefined categories and roles. Use general mode for the
  // new posting and let the user pick a more specific supported role in the original checker.
  if (clean(next.category) || clean(next.role)) conflicts.push('selected ATS category / role');
  next.category = '';
  next.role = '';
  return { next, conflicts };
}

export function planCoverTransfer(savedCover, savedResume, target, useResume = true) {
  const current = object(savedCover);
  const next = {
    ...current, basics: { ...object(current.basics) }, job: { ...object(current.job) },
    fit: { ...object(current.fit) },
  };
  const conflicts = [];
  const job = jobTarget(target);
  if (!job.title || !job.company) throw new Error('Enter a job title and company before opening a tailored cover letter.');
  assign(next.job, 'title', job.title, conflicts, 'job title');
  assign(next.job, 'company', job.company, conflicts, 'company');
  assign(next.job, 'description', job.description, conflicts, 'job description', { clear: true });
  // Prior recipient and source detail may belong to a different company or opening.
  if ((clean(current.job?.title) && clean(current.job.title) !== job.title)
    || (clean(current.job?.company) && clean(current.job.company) !== job.company)) {
    assign(next.job, 'hiringManager', '', conflicts, 'old hiring manager', { clear: true });
    assign(next.job, 'source', '', conflicts, 'old job source', { clear: true });
    assign(next.fit, 'whyCompany', '', conflicts, 'old company motivation', { clear: true });
  }
  if (useResume) {
    const status = resumeStatus(savedResume);
    if (!status.hasContent) throw new Error('Save a resume first, or turn off the resume transfer.');
    if (status.hasTemplatePrompts) throw new Error('Complete or remove the marked resume template prompts before transferring.');
    const resume = getResumeData(savedResume);
    for (const key of ['name', 'email', 'phone', 'location']) {
      assign(next.basics, key, resume[key], conflicts, 'contact: ' + key);
    }
    assign(next.fit, 'skills', resume.skills, conflicts, 'skills');
    // Copy user-authored summary and experience verbatim, not inferred claims or new achievements.
    assign(next.fit, 'experience', [resume.summary, resume.experience].filter(Boolean).join('\n\n'), conflicts, 'experience');
  }
  // Preserve the user's actual letter and format. They choose when to regenerate.
  return { next, conflicts, existingLetter: Boolean(clean(next.letterText)) };
}
