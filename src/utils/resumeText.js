// Never remove user-authored bracketed text. Only explicitly marked prompts are scaffolding.
export const PROMPT_PATTERN = /\[CG:\s*[^\]\n]+\]/g;
export const hasPrompts = (text = '') => /\[CG:\s*[^\]\n]+\]/.test(text);
export function stripBrackets(text) {
  return typeof text === 'string' ? text : '';
}
export const withoutPrompts = (text = '') => text.replace(PROMPT_PATTERN, '').trim();
export const sectionLabels = {summary:'Professional Summary',experience:'Work Experience',education:'Education',skills:'Skills',certifications:'Certifications',projects:'Projects',volunteer:'Volunteer'};
export function toResumeText(data, { includeTarget = true } = {}) {
  const lines = [data.name, includeTarget && data.position, [data.email,data.phone,data.location,data.linkedin,data.website].filter(Boolean).join(' | ')].filter(Boolean);
  for (const [key,label] of Object.entries(sectionLabels)) {
    const value = data[key]?.trim();
    if (value) lines.push('',label.toUpperCase(),value);
  }
  return lines.join('\n');
}
export const isEntryHeading = (key, line) => ['experience','education','certifications','projects','volunteer'].includes(key) && line.includes('|') && !/^[-•*·▪▸]/.test(line);
