import { useState, useEffect, useCallback, useMemo } from "react";
import { analyzeResume } from "./engine/analyzeResume";
import { stripBrackets, hasPrompts, toResumeText, isEntryHeading } from "./utils/resumeText";
import ModePicker from "./modes/ModePicker";
import QuickMode from "./modes/QuickMode";
import GuidedMode from "./modes/GuidedMode";
import FullMode from "./modes/FullMode";
import "./ResumeBuilder.css";
import { downloadResumePdf } from "./pdf/generateResumePdf";


const DRAFT_KEY = "cg_resume_builder_draft_v2";

function readSavedDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

function hasResumeContent(data) {
  return Object.values(data || {}).some((value) => typeof value === "string" && value.trim());
}

function cleanResumeData(data) {
  return Object.fromEntries(
    Object.entries(data || {}).map(([key, value]) => [key, typeof value === "string" ? stripBrackets(value).trim() : value])
  );
}

function resumeText(data) { return toResumeText(cleanResumeData(data)); }

function validateResume(data) {
  const warnings = [];
  const clean = cleanResumeData(data);
  const text = resumeText(data);
  const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0;

  if (!clean.name) warnings.push("Add your name before exporting.");
  if (!clean.email && !clean.phone) warnings.push("Add at least one contact method: email or phone.");
  if (clean.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) warnings.push("Check that your email address is valid.");
  if (!clean.summary) warnings.push("Add a short professional summary.");
  if (!clean.experience && !clean.projects && !clean.volunteer) warnings.push("Add work experience, projects, volunteer work, or another proof-of-work section.");
  if (!clean.skills) warnings.push("Add a skills section with role-relevant keywords.");
  if (Object.values(data).some(v => typeof v === "string" && hasPrompts(v))) warnings.push("Complete or remove the marked CG prompts before exporting.");
  else if (Object.values(data).some(v => typeof v === "string" && /\[[^\]\n]+\]/.test(v))) warnings.push("Review bracketed text for old template placeholders. Legitimate brackets are preserved.");
  if (wordCount > 0 && wordCount < 180) warnings.push("Resume may be too short; most resumes need more detail and achievements.");
  if (wordCount > 850) warnings.push("Resume may be too long for a one-page version; consider trimming older or less relevant details.");
  return warnings;
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const CATEGORY_POSITIONS = {
  "General Use": "Professional",
  "Technology & IT": "Technology Professional",
  "Healthcare": "Healthcare Professional",
  "Marketing & Creative": "Marketing & Creative Professional",
  "Business & Finance": "Business Professional",
  "Sales & Customer Success": "Sales Professional",
  "Engineering & Trades": "Engineering Professional",
  "Education": "Education Professional",
  "Logistics & Transportation": "Logistics Professional",
  "Legal & Compliance": "Legal Professional",
};

const EMPTY_DATA = {
  name: "", position: "", email: "", phone: "", location: "", linkedin: "", website: "",
  summary: "", experience: "", education: "", skills: "",
  certifications: "", projects: "", volunteer: "",
};


const generatePDF = async (data, portraitDataUrl = null) => {
  try {
    await downloadResumePdf(data, portraitDataUrl);
  } catch (err) {
    alert("PDF export failed: " + err.message);
  }
};

const generateDOCX = async (data) => {
  try {
    const { Document, Packer, Paragraph, TextRun, BorderStyle, convertInchesToTwip, AlignmentType } = await import("docx");
    const FONT = "Calibri";
    const MARGIN = convertInchesToTwip(0.85);
    const children = [];

    children.push(new Paragraph({ alignment: AlignmentType.LEFT, spacing: { before: 0, after: 60 }, children: [new TextRun({ text: data.name || "Your Name", font: FONT, size: 48, bold: true, color: "141414" })] }));
    if (data.position) children.push(new Paragraph({ alignment: AlignmentType.LEFT, spacing: { before: 0, after: 40 }, children: [new TextRun({ text: data.position, font: FONT, size: 22, color: "555555" })] }));
    const contactParts = [data.email, data.phone, data.location, data.linkedin, data.website].filter(Boolean);
    if (contactParts.length > 0) children.push(new Paragraph({ alignment: AlignmentType.LEFT, spacing: { before: 0, after: 120 }, children: [new TextRun({ text: contactParts.join("  |  "), font: FONT, size: 22, color: "555555" })] }));

    const addSection = (key, title, content) => {
      if (!content || !content.trim()) return;
      children.push(new Paragraph({ keepNext: true, spacing: { before: 160, after: 60 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "bbbbbb", space: 3 } }, children: [new TextRun({ text: title.toUpperCase(), font: FONT, size: 22, bold: true, color: "1b344b" })] }));
      content.split("\n").forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) { children.push(new Paragraph({ spacing: { before: 40, after: 0 } })); return; }
        if (/^[-•*·▪▸]/.test(trimmed)) {
          children.push(new Paragraph({ spacing: { before: 20, after: 20 }, indent: { left: convertInchesToTwip(0.25), hanging: convertInchesToTwip(0.18) }, children: [new TextRun({ text: "• ", font: FONT, size: 22, color: "888888" }), new TextRun({ text: trimmed.replace(/^[-•*·▪▸]\s*/, ""), font: FONT, size: 22, color: "1a1a1a" })] }));
        } else if (isEntryHeading(key, trimmed)) {
          const parts = trimmed.split("|").map(p => p.trim());
          children.push(new Paragraph({ keepNext: true, spacing: { before: 60, after: 20 }, children: [new TextRun({ text: parts[0] || "", font: FONT, size: 22, bold: true, color: "222222" })] }));
          if(parts.length>1) children.push(new Paragraph({ keepNext: true, spacing: { after: 30 }, children: [new TextRun({ text: parts.slice(1).join(" | "), font: FONT, size: 20, color: "555555" })] }));
        } else {
          children.push(new Paragraph({ spacing: { before: 20, after: 20 }, children: [new TextRun({ text: trimmed, font: FONT, size: 22, color: "1a1a1a" })] }));
        }
      });
    };

    if (data.summary) addSection("summary", "Professional Summary", data.summary);
    if (data.experience) addSection("experience", "Work Experience", data.experience);
    if (data.education) addSection("education", "Education", data.education);
    if (data.skills) addSection("skills", "Skills", data.skills);
    if (data.certifications) addSection("certifications", "Certifications", data.certifications);
    if (data.projects) addSection("projects", "Projects", data.projects);
    if (data.volunteer) addSection("volunteer", "Volunteer", data.volunteer);

    const doc = new Document({ sections: [{ properties: { page: { size: { width: convertInchesToTwip(8.5), height: convertInchesToTwip(11) }, margin: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN } } }, children }] });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "resume.docx";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (err) { alert("DOCX export failed: " + err.message); }
};


export default function ResumeBuilder() {
  const [draftSeed] = useState(() => readSavedDraft());
  const [mode, setMode] = useState(() => draftSeed?.mode ?? null);
  const [category, setCategory] = useState(() => draftSeed?.category || "");
  const [role, setRole] = useState(() => draftSeed?.role || "");
  const [data, setData] = useState(() => ({ ...EMPTY_DATA, ...(draftSeed?.data || {}) }));
  const [skipped, setSkipped] = useState(() => draftSeed?.skipped || {});
  const [portrait, setPortrait] = useState(() => draftSeed?.portrait || null);
  const [analysis, setAnalysis] = useState(null);
  const [view, setView] = useState("form");
  const [exportLoading, setExportLoading] = useState(null);
  const [saveError, setSaveError] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(() => draftSeed?.savedAt || null);

  const exportWarnings = useMemo(() => validateResume(data), [data]);

  useEffect(() => {
    if (!hasResumeContent(data) && mode === null) return;
    const timer = setTimeout(() => {
      const savedAt = Date.now();
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ mode, category, role, data, skipped, portrait, savedAt }));
        setLastSavedAt(savedAt);
        setSaveError(false);
      } catch {
        setSaveError(true);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [mode, category, role, data, skipped, portrait]);

  const handleSwitchMode = useCallback((nextMode) => {
    if (nextMode === null && hasResumeContent(data)) {
      const ok = window.confirm("Return to the mode picker? Your current resume stays saved locally in this browser.");
      if (!ok) return;
    }
    setMode(nextMode);
  }, [data]);

  const handleStartOver = useCallback(() => {
    const ok = window.confirm("Start over and clear the current resume draft from this browser?");
    if (!ok) return;
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* Continue resetting the in-memory draft. */ }
    setMode(null);
    setCategory("");
    setRole("");
    setData(EMPTY_DATA);
    setSkipped({});
    setPortrait(null);
    setView("form");
    setLastSavedAt(null);
  }, []);

  const confirmExportIfNeeded = useCallback(() => {
    if (Object.values(data).some(v => typeof v === "string" && hasPrompts(v))) { alert("Complete or remove the marked CG prompts before exporting."); return false; }
    const serious = exportWarnings.filter((w) => !/^Resume may be/.test(w));
    if (!serious.length) return true;
    return window.confirm(`Your resume may need attention before export:\n\n- ${serious.slice(0, 5).join("\n- ")}\n\nExport anyway?`);
  }, [exportWarnings, data]);

  const handleCopyText = useCallback(async () => {
    if (Object.values(data).some(v => typeof v === "string" && hasPrompts(v))) { alert("Complete or remove marked CG prompts first."); return; }
    const text = resumeText(data);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      alert("Resume text copied.");
    } catch {
      downloadText("resume-text.txt", text);
    }
  }, [data]);

  const handleDownloadTXT = useCallback(() => {
    if (Object.values(data).some(v => typeof v === "string" && hasPrompts(v))) { alert("Complete or remove marked CG prompts first."); return; }
    const text = resumeText(data);
    if (!text) return;
    const safeName = (data.name || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "resume";
    downloadText(`${safeName}.txt`, text);
  }, [data]);

  const handlePrint = useCallback(() => {
    if (!hasResumeContent(data) || !confirmExportIfNeeded()) return;
    setView("preview");
    setTimeout(() => window.print(), 80);
  }, [data, confirmExportIfNeeded]);

  const handleRoleChange = useCallback((nextRole) => {
    setRole(nextRole);
    if (!nextRole) return;
    setData((prev) => (prev.position ? prev : { ...prev, position: nextRole }));
  }, []);

  const handleCategoryChange = useCallback((nextCategory) => {
    setCategory(nextCategory);
    const suggestedPosition = CATEGORY_POSITIONS[nextCategory] || "";
    if (!suggestedPosition) return;
    setData((prev) => (prev.position ? prev : { ...prev, position: suggestedPosition }));
  }, []);

  // Live analysis
  useEffect(() => {
    const t = setTimeout(() => {
      const effectiveRole = role || (category ? "General Resume" : "");
      if (effectiveRole || Object.values(data).some((v) => v && v.trim())) {
        setAnalysis(analyzeResume(data, effectiveRole || "General Resume"));
      } else {
        setAnalysis(null);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [data, role, category]);

  const handleExportPDF = useCallback(async () => {
    if (!confirmExportIfNeeded()) return;
    setExportLoading("pdf");
    const cleanData = cleanResumeData(data);
    try {
      await generatePDF(cleanData, portrait);
    } finally {
      setExportLoading(null);
    }
  }, [data, portrait, confirmExportIfNeeded]);

  const handleExportDOCX = useCallback(async () => {
    if (!confirmExportIfNeeded()) return;
    setExportLoading("docx");
    const cleanData = cleanResumeData(data);
    try {
      await generateDOCX(cleanData);
    } finally {
      setExportLoading(null);
    }
  }, [data, confirmExportIfNeeded]);

  const onExportDraft = () => downloadText('resume-draft.json', JSON.stringify({schemaVersion:1,mode,category,role,data,skipped,portrait,savedAt:Date.now()},null,2));
  const onImportDraft = async (file) => {
    try {
      if (!file || file.size > 12*1024*1024) throw new Error('Choose a JSON draft under 12 MB.');
      const draft=JSON.parse(await file.text());
      if(!draft || typeof draft.data!== 'object' || !draft.data || Array.isArray(draft.data)) throw new Error('Invalid resume draft.');
      const imported = Object.fromEntries(Object.entries(EMPTY_DATA).map(([key,value])=>[key,typeof draft.data[key]==='string'?draft.data[key]:value]));
      if(hasResumeContent(data) && !window.confirm('Replace the current draft? Export a backup first if needed.')) return;
      setData(imported); setCategory(typeof draft.category==='string'?draft.category:''); setRole(typeof draft.role==='string'?draft.role:'');
      setSkipped({}); setPortrait(typeof draft.portrait==='string' && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(draft.portrait) ? draft.portrait : null); setMode('full'); setView('form');
    } catch(err) { alert('Draft import failed: '+err.message); }
  };
  const sharedProps = {
    onExportDraft,onImportDraft,saveError,
    data, setData, analysis, role, category,
    onRoleChange: handleRoleChange, onCategoryChange: handleCategoryChange,
    onSwitchMode: handleSwitchMode,
    portrait, setPortrait,
    view, setView,
    skipped, setSkipped,
    onExportPDF: handleExportPDF,
    onExportDOCX: handleExportDOCX,
    exportLoading,
    lastSavedAt,
    exportWarnings,
    onStartOver: handleStartOver,
    onCopyText: handleCopyText,
    onDownloadTXT: handleDownloadTXT,
    onPrint: handlePrint,
  };

  if (mode === null) {
    return (
      <div className="rb-app">
        <header className="rb-header">
          <div className="rb-header-inner">
            <div className="rb-logo"><span className="rb-logo-cg">CG</span> Resume Builder</div>
          </div>
        </header>
        <ModePicker onSelect={handleSwitchMode} onExportDraft={onExportDraft} onImportDraft={onImportDraft} draftSavedAt={lastSavedAt} hasDraft={hasResumeContent(data)} onStartOver={handleStartOver} />
      </div>
    );
  }

  if (mode === "quick") return <QuickMode {...sharedProps} />;
  if (mode === "guided") return <GuidedMode {...sharedProps} />;
  if (mode === "full") return <FullMode {...sharedProps} />;

  return null;
}
