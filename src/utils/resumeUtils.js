// ─── SHARED RESUME UTILITIES ─────────────────────────────────────────────────
// Single source of truth for helpers used across App.jsx tabs and analyzeResume.js
// Import from here rather than defining inline in each file.

import roleKeywords, { normalizeKeyword } from "../data/roleKeywords.js";

export { normalizeKeyword };
import { withoutPrompts } from './resumeText.js';
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const aliases = {
  packaging: ['packing','packaged','packed','packaging assembly'], palletizing: ['palletized','palletisation','palletization'],
  organization: ['organizing','organized','organisational','organisation'], sanitation: ['sanitized','sanitizing','sanitization'],
  'food preparation': ['food prep','prepared food','meal preparation'], 'beverage preparation':['prepared beverages','beverage prep'],
  'animal care':['animal caretaking','cared for cats','feline care'], restocking:['restocked','replenished'],
  'inventory organization':['organized inventory','inventory management'], 'order taking':['took orders','received orders','order intake'],
  teamwork:['team player','team collaboration','cooperation'], 'customer service':['customer support'],
};
function candidateText(text) {
  return withoutPrompts(text);
}
function evidenceText(text) {
  const lines = candidateText(text).split('\n');
  let inSection = false, draft = false;
  const hasHeading = lines.some(l=>sectionKey(l));
  return lines.filter(l=>{
    if (/^\s*(?:draft skill suggestions to review|suggested skills)\s*:?\s*$/i.test(l)) {draft=true;return false;}
    if (sectionKey(l)) {inSection=true;draft=false;return false;}
    if (draft || (hasHeading && !inSection) || /@|https?:\/\//.test(l) || (l.includes('|') && !/^[-•*·▪▸]/.test(l.trim()))) return false;
    return true;
  }).join('\n');
}
export function hasKeyword(text, keyword) {
  const forms = [keyword, ...(aliases[keyword] || Object.entries(aliases).find(([k])=>normalizeKeyword(k)===normalizeKeyword(keyword))?.[1] || [])];
  return forms.some(form=>{
    const pattern = new RegExp('(?:^|[^\\p{L}\\p{N}_])'+esc(normalizeKeyword(form))+'(?=$|[^\\p{L}\\p{N}_])','iu');
    return text.split(/[\n;!?]+|\.(?=\s|$)/).some(clause=>{
      const norm=normalizeKeyword(clause);
      const match=pattern.exec(norm);
      if (!match) return false;
      const before=norm.slice(0,match.index+match[0].length);
      return !/\b(?:no|not|never|without|lack(?:ing|s)?|unfamiliar with|learning|interested in|seeking to learn)\b[^;.!?]*$/i.test(before);
    });
  });
}
const sectionAliases = {summary:['summary','professional summary','objective','profile'],experience:['experience','work experience','professional experience','employment','employment history','work history'],education:['education','education & training','certifications/education'],skills:['skills','technical skills','additional skills','core competencies','qualifications'],projects:['projects'],certifications:['certifications','certificates','training','certifications & training'],volunteer:['volunteer','volunteer experience','volunteering','community service']};
function sectionKey(line) {
  const label=line.trim().toLowerCase().replace(/[:]+$/,'').trim();
  return Object.keys(sectionAliases).find(key=>sectionAliases[key].includes(label));
}
function populatedSections(text) {
  const found=new Set(); let current;
  for(const line of text.split('\n')) {
    if (/^\s*(?:draft skill suggestions to review|suggested skills)\s*:?\s*$/i.test(line)) {current=null;continue;}
    const key=sectionKey(line); if(key){current=key;continue;}
    if(current && /[\p{L}\p{N}]/u.test(line)) found.add(current);
  }
  return [...found];
}

// ─── SCORING HELPERS ──────────────────────────────────────────────────────────

export const getScoreColor = (v) =>
  v == null ? "#888888" : v >= 80 ? "#22c55e" : v >= 50 ? "#facc15" : "#ef4444";

export const getResumeGrade = (v) => {
  if (v >= 90) return "Excellent";
  if (v >= 75) return "Strong";
  if (v >= 60) return "Competitive";
  if (v >= 40) return "Average";
  return "Weak";
};

export const getConfidenceLabel = (s) => {
  if (s >= 85) return "Strong keyword and formatting alignment";
  if (s >= 70) return "Good alignment, with some improvement areas";
  if (s >= 55) return "Partial alignment; review keywords, sections, and formatting";
  if (s >= 40) return "Weak alignment; several important gaps need review";
  return "Very weak alignment; rebuild around the target role";
};

// ─── ANALYSIS HELPERS ─────────────────────────────────────────────────────────

export const detectMetrics = (text) => [...new Set(text.match(/\b\d+(?:[.,]\d+)*\s*%|\$\s*\d[\d,.]*|\b\d+(?:\.\d+)?x\b|\b\d[\d,]*(?:\.\d+)?\+?\s+(?:cases?|cats?|animals?|orders?|customers?|clients?|calls?|tickets?|pallets?|packages?|units?|items?|products?|projects?|hours?|meals?|patients?|deliveries|employees|students|records|reports|transactions|shipments)\b/gi) || [])];

export const detectDuplicateWords = (text) => {
  const words = normalizeKeyword(text).split(/\W+/).filter((w) => w.length > 4);
  const counts = {};
  words.forEach((w) => { counts[w] = (counts[w] || 0) + 1; });
  return Object.entries(counts)
    .filter(([, c]) => c >= 5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
};

export const detectKeywordStuffing = (text, keywords) => {
  const n = normalizeKeyword(text);
  return Object.keys(keywords).flatMap((kw) => {
    const count = (n.match(new RegExp(`\\b${esc(normalizeKeyword(kw))}\\b`, "g")) || []).length;
    return count > 8 ? [{ keyword: kw, count }] : [];
  });
};

// firstImpression is clamped to 100 here — the App.jsx inline version was missing this
export const simulateRecruiter = (text, kScore, fScore, metrics, wVerbs, sVerbs) => {
  const lines = text.split("\n").filter((l) => l.trim());
  const avgLineLen = lines.reduce((s, l) => s + l.length, 0) / (lines.length || 1);
  const scanSpeed = avgLineLen < 60 ? "Fast" : avgLineLen < 90 ? "Moderate" : "Slow";
  const keyVisibility = kScore == null ? "Not evaluated" : kScore >= 70 ? "High" : kScore >= 40 ? "Medium" : "Low";
  const readabilityScore = Math.min(100, Math.round(
    (avgLineLen < 80 ? 30 : 10) +
    (lines.length < 40 ? 30 : 15) +
    (wVerbs.length === 0 ? 20 : 5) +
    (metrics.length > 3 ? 20 : 10)
  ));
  const firstImpression = Math.min(100, Math.round(
    (kScore ?? fScore) * 0.4 + fScore * 0.3 + (sVerbs.length > 3 ? 20 : 5) + (metrics.length > 2 ? 10 : 0)
  ));
  return { scanSpeed, keyVisibility, readabilityScore, firstImpression };
};

export const parseResumeInsights = (text) => ({
  email:    text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)?.[0]          || "Not Found",
  phone:    text.match(/(\+?\d{1,2}\s?)?(\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/g)?.[0] || "Not Found",
  linkedin: text.match(/(linkedin\.com\/in\/[A-Za-z0-9-_]+)/gi)?.[0]             || "Not Found",
  github:   text.match(/(github\.com\/[A-Za-z0-9-_]+)/gi)?.[0]                   || "Not Found",
});

// ─── FORMATTING ───────────────────────────────────────────────────────────────

export const analyzeFormatting = (text) => {
  const warnings = [];
  if (text.split('\n').some(l => (l.match(/\|/g)||[]).length>4)) warnings.push('Many separators on a line; check reading order in exported file.');
  if (/[★◆]/.test(text)) warnings.push('Decorative symbols found; check exported text extraction.');
  if (text.trim().length < 300) warnings.push('Resume text appears short; check whether enough relevant detail is present.');
  if (!parseResumeInsights(text).email.includes('@') && parseResumeInsights(text).phone === 'Not Found') warnings.push('No contact email or phone detected.');
  return warnings;
};

// ─── SKILL DATABASE ───────────────────────────────────────────────────────────

export const skillDatabase = [
  "javascript", "typescript", "react", "vue", "angular", "node", "express",
  "mongodb", "sql", "postgresql", "python", "java", "aws", "docker", "git",
  "github", "excel", "leadership", "communication", "customer service",
  "project management", "sales", "marketing", "cyber security", "machine learning",
  "ci/cd", "kubernetes", "terraform", "redux", "graphql", "rest api",
];

export const detectSkills = (text) => [...new Set([...skillDatabase, ...Object.keys(aliases), 'cash handling','pos systems','animal care','palletizing','sanitation','food preparation','beverage preparation','order fulfillment','inventory organization'])].filter(s => hasKeyword(text,s));

// ─── PURE RESUME SCORER ───────────────────────────────────────────────────────
// Scores a raw resume string against a role. Used for both Resume A and B
// so comparison mode doesn't need a separate inline implementation.

import rolePhrases from "../data/phrases.js";
import { strongActionVerbs, weakActionVerbs } from "../data/actionVerbs.js";

// A transparent content-quality heuristic, not an employer ATS simulation.
export const scoreResume = (resumeText, role, jobDescription = "") => {
  if (!resumeText.trim()) return null;
  const text = candidateText(resumeText);
  const evidence = evidenceText(text);
  const general = !role || ['General Resume','General ATS Check','Entry Level','No Experience','Student Resume'].includes(role);
  const roleData = general ? {} : (roleKeywords[role] || {});
  const critKws = roleData.critical || {}, optKws = roleData.optional || {};
  const jdSkills = [...new Set([...detectSkills(jobDescription), ...Object.keys(critKws), ...Object.keys(optKws)].filter(k=>hasKeyword(jobDescription,k)))];
  const weightedKeywords = jobDescription.trim() && jdSkills.length ? Object.fromEntries(jdSkills.map(k=>[k,1])) : {...critKws,...optKws};
  const keywords = Object.keys(weightedKeywords);
  const presentKeywords = keywords.filter(k=>hasKeyword(evidence,k));
  const total = Object.values(weightedKeywords).reduce((a,b)=>a+b,0);
  const keywordScore = total ? Math.round(100*presentKeywords.reduce((a,k)=>a+weightedKeywords[k],0)/total) : null;
  const missingCritical = Object.keys(critKws).filter(k=>!hasKeyword(evidence,k));
  const missingOptional = Object.keys(optKws).filter(k=>!hasKeyword(evidence,k));
  const detectedSections = populatedSections(text);
  const required = [['summary'],['skills'],['experience','volunteer','projects'],['education','certifications']];
  const missingSections = required.filter(group=>!group.some(s=>detectedSections.includes(s))).map(group=>group.join(' / '));
  const sectionScore = Math.round(100*(required.length-missingSections.length)/required.length);
  const formatWarnings=analyzeFormatting(text);
  const formatScore=Math.max(0,100-15*formatWarnings.length);
  const strongVerbs=strongActionVerbs.filter(v=>hasKeyword(evidence,v));
  const weakVerbs=weakActionVerbs.filter(v=>hasKeyword(evidence,v));
  const metrics=detectMetrics(evidence), stuffing=detectKeywordStuffing(evidence,weightedKeywords);
  const quality = sectionScore*.45+formatScore*.35+Math.min(20,metrics.length*4);
  const score=Math.max(0,Math.min(100,Math.round((keywordScore===null?quality:keywordScore*.45+quality*.55)-Math.min(20,stuffing.length*5))));
  const phrases=rolePhrases[role]||[];
  const matchedPhrases=phrases.filter(p=>hasKeyword(evidence,p)), missingPhrases=phrases.filter(p=>!hasKeyword(evidence,p));
  const skillGaps=jdSkills.filter(k=>!hasKeyword(evidence,k));
  const suggestions=[];
  if(keywordScore===null) suggestions.push('No reliable role or job-description keyword profile available. Overall score reflects content quality only.');
  if(missingCritical.length) suggestions.push('Review these terms and add only if truthful: '+missingCritical.slice(0,3).join(', ')+'.');
  if(skillGaps.length) suggestions.push('Review job-description skills: '+skillGaps.slice(0,5).join(', ')+'.');
  if(metrics.length<3) suggestions.push('If available, include actual quantities or verified outcomes; do not invent numbers.');
  if(missingSections.length) suggestions.push('Consider relevant missing sections: '+missingSections.join(', ')+'.');
  if(formatWarnings.length) suggestions.push('Review text-readiness warnings. This check does not inspect page geometry.');
  suggestions.push('Tailor each application to the job description using only supported information.');
  return {score,keywordScore,sectionScore,formatScore,missingCritical,missingOptional,presentKeywords,missingSections,criticalKeywords:Object.keys(critKws),optionalKeywords:Object.keys(optKws),matchedPhrases,missingPhrases,detectedSections,formatWarnings,insights:parseResumeInsights(text),detectedSkills:detectSkills(evidence),strongVerbs,weakVerbs,metrics,stuffing,duplicateWords:detectDuplicateWords(evidence),skillGaps,recruiterSim:simulateRecruiter(text,keywordScore,formatScore,metrics,weakVerbs,strongVerbs),suggestions,confidenceLabel:keywordScore===null?'Content-quality estimate only; no keyword profile.':getConfidenceLabel(score),grade:getResumeGrade(score),atsPreview:text.substring(0,2500),topSkills:keywords.slice(0,5)};
};

// Conservative edits only; never add achievements or increased responsibility.
export const rewriteBullet = (line) => {
  const match=line.match(/^(\s*(?:[-•*·▪▸]\s*)?)(helped with|assisted with)\s+(.+)$/i);
  if(match && /^helped with$/i.test(match[2])) return match[1]+'Assisted with '+match[3];
  return null;
};
