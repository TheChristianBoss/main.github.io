import { scoreResume, getConfidenceLabel, getResumeGrade } from '../utils/resumeUtils.js';
import { toResumeText } from '../utils/resumeText.js';
export { getConfidenceLabel };
export const getGrade = getResumeGrade;
export const SCORE_COLOR = v => v == null ? '#888888' : v >= 80 ? '#22c55e' : v >= 50 ? '#e8c547' : '#ef4444';
export function analyzeResume(data, role, jobDescription = '') {
  const r = scoreResume(toResumeText(data),role,jobDescription);
  if (!r) return null;
  return {...r,overall:r.score,foundSections:r.detectedSections,foundWeakVerbs:r.weakVerbs,foundStrongVerbs:r.strongVerbs,metricsFound:r.metrics,stuffingWarnings:r.stuffing};
}
