export function generateTemplate(data, role, category) {
  const target = role || category || 'your target role';
  const prompts = {
    summary: `[CG: Describe your real experience, strengths and interest in ${target.replace(/[\[\]\n]/g, '')}]`,
    experience: '[CG: Job title] | [CG: Employer] | [CG: Location] | [CG: Dates]\n• [CG: Describe a task you actually performed]\n• [CG: Describe another responsibility or verified result]',
    education: '[CG: Actual qualification] | [CG: School] | [CG: Dates]',
    skills: '[CG: List skills and tools you actually know]',
    certifications: '', projects: '', volunteer: '',
  };
  return Object.fromEntries(Object.entries(prompts).map(([key,prompt]) => [key, data[key]?.trim() ? data[key] : prompt]));
}
export function mergeTemplate(data, role, category) {
  return {...data, ...generateTemplate(data,role,category)};
}
