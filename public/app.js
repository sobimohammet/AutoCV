/* ═══════════════════════════════════════════════════════════
   AutoCV — app.js
   Collects form config, streams CV HTML from /api/generate,
   injects into the paper canvas, handles PDF download.
   ═══════════════════════════════════════════════════════════ */

'use strict';

/* ── DOM refs ───────────────────────────────────────────── */
const rawInput       = document.getElementById('rawInput');
const targetRole     = document.getElementById('targetRole');
const keySkills      = document.getElementById('keySkills');
const templateSelect = document.getElementById('templateSelect');
const toneSelect     = document.getElementById('toneSelect');
const atsOpt         = document.getElementById('atsOpt');
const summaryOpt     = document.getElementById('summaryOpt');
const bulletOpt      = document.getElementById('bulletOpt');
const generateBtn    = document.getElementById('generateBtn');
const refineBtn      = document.getElementById('refineBtn');
const refineGroup    = document.getElementById('refineGroup');
const refineInput    = document.getElementById('refineInput');
const downloadBtn    = document.getElementById('downloadBtn');
const copyBtn        = document.getElementById('copyBtn');
const paperEmpty     = document.getElementById('paperEmpty');
const paperGenerating= document.getElementById('paperGenerating');
const paper          = document.getElementById('paper');
const paperContent   = document.getElementById('paperContent');
const titleFile      = document.getElementById('titleFile');
const statusInfo     = document.getElementById('statusInfo');
const wordCount      = document.getElementById('wordCount');
const statusSep      = document.getElementById('statusSep');
const genSteps       = [
  document.getElementById('gs1'),
  document.getElementById('gs2'),
  document.getElementById('gs3'),
  document.getElementById('gs4'),
];

/* ── State ──────────────────────────────────────────────── */
let generatedHtml = '';
let isGenerating  = false;
let hasGenerated  = false;
let stepTimer     = null;

/* ── Enable generate button when raw input has content ──── */
function syncBtn() {
  generateBtn.disabled = !rawInput.value.trim() || isGenerating;
}

rawInput.addEventListener('input', syncBtn);
rawInput.addEventListener('keyup', syncBtn);

/* ── Form submit ────────────────────────────────────────── */
generateBtn.addEventListener('click', () => {
  if (!generateBtn.disabled) generateCV(false);
});

refineBtn.addEventListener('click', () => {
  if (!isGenerating) generateCV(true);
});

/* ══════════════════════════════════════════════════════════
   Core: generate / refine CV
   ══════════════════════════════════════════════════════════ */
async function generateCV(isRefine) {
  const raw     = rawInput.value.trim();
  const role    = targetRole.value.trim();
  const skills  = keySkills.value.trim();
  const refine  = refineInput.value.trim();
  const template= templateSelect.value;
  const tone    = toneSelect.value;
  const options = {
    ats:     atsOpt.checked,
    summary: summaryOpt.checked,
    bullets: bulletOpt.checked,
  };

  if (!raw) return;

  setGeneratingState(true);
  startSteps();
  generatedHtml = '';

  try {
    const res = await fetch('/api/generate', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        raw, role, skills, template, tone, options,
        refine: isRefine ? refine : '',
        previousCv: isRefine ? generatedHtml : '',
      }),
    });

    if (!res.ok) throw new Error(`Server error ${res.status}`);

    const reader  = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer    = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data === '[DONE]') break;
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) throw new Error(parsed.error);
          if (parsed.text)  generatedHtml += parsed.text;
        } catch (_) {}
      }
    }
  } catch (err) {
    console.error('[AutoCV]', err);
    generatedHtml = `<div style="color:#ef4444;font-family:sans-serif;padding:1rem">
      <strong>Error:</strong> ${err.message}<br>
      <small>Check that ANTHROPIC_API_KEY is set in your Vercel environment variables.</small>
    </div>`;
  }

  clearSteps();
  setGeneratingState(false);
  renderCV(generatedHtml);
}

/* ── Render CV into paper ───────────────────────────────── */
function renderCV(html) {
  if (!html) return;

  /* Strip markdown fences if Claude wrapped the output */
  const clean = html
    .replace(/^```html\s*/i, '')
    .replace(/^```\s*/, '')
    .replace(/```\s*$/, '')
    .trim();

  generatedHtml = clean;
  paperContent.innerHTML = clean;

  /* Show paper, hide empty/generating */
  paperEmpty.style.display      = 'none';
  paperGenerating.style.display = 'none';
  paper.style.display           = 'block';

  /* Enable actions */
  downloadBtn.disabled = false;
  copyBtn.disabled     = false;

  /* Show refine UI */
  if (!hasGenerated) {
    refineBtn.style.display   = 'inline-flex';
    refineGroup.style.display = 'flex';
    hasGenerated = true;
  }

  /* Update status bar */
  const name = rawInput.value.trim().split(/[\n,]/)[0].trim().split(' ').slice(0,2).join('-').toLowerCase() || 'cv';
  titleFile.textContent = `${name}.pdf`;
  statusInfo.textContent = 'Generated';

  /* Word count */
  const text  = paperContent.innerText || paperContent.textContent || '';
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  wordCount.textContent = `~${words} words`;
  statusSep.style.display = '';
}

/* ── UI state ───────────────────────────────────────────── */
function setGeneratingState(on) {
  isGenerating = on;
  generateBtn.classList.toggle('generating', on);
  generateBtn.disabled = on;
  rawInput.disabled    = on;
  refineBtn.disabled   = on;

  if (on) {
    paperEmpty.style.display      = 'none';
    paper.style.display           = 'none';
    paperGenerating.style.display = 'flex';
    statusInfo.textContent        = 'Generating...';
  }
}

/* ── Step animation ─────────────────────────────────────── */
let currentStep = 0;
function startSteps() {
  currentStep = 0;
  genSteps.forEach(s => s.classList.remove('active', 'done'));
  genSteps[0].classList.add('active');
  stepTimer = setInterval(() => {
    genSteps[currentStep]?.classList.remove('active');
    genSteps[currentStep]?.classList.add('done');
    currentStep++;
    if (currentStep < genSteps.length) genSteps[currentStep].classList.add('active');
    else clearInterval(stepTimer);
  }, 4000);
}

function clearSteps() {
  clearInterval(stepTimer);
  genSteps.forEach(s => s.classList.add('done'));
}

/* ── Download as PDF ────────────────────────────────────── */
downloadBtn.addEventListener('click', () => {
  if (!generatedHtml) return;

  /* Wrap CV in a print-ready full HTML document */
  const fullDoc = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>CV</title>
  <link href="https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,400;0,600;1,400&family=Inter:wght@400;500;600;700&family=Syne:wght@700;800&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    @page { size: A4; margin: 18mm 20mm; }
    body {
      font-family: 'Crimson Pro', Georgia, serif;
      font-size: 11pt; line-height: 1.55; color: #1a1a1a;
      background: white;
    }
    h1 { font-family: 'Syne', sans-serif; font-size: 22pt; font-weight: 800; letter-spacing: -0.03em; color: #111; margin-bottom: 2pt; }
    .cv-contact { display: flex; flex-wrap: wrap; gap: 0.5rem; font-family: 'Inter', sans-serif; font-size: 9.5pt; color: #555; margin-bottom: 14pt; }
    .cv-contact a { color: #555; text-decoration: none; }
    .cv-section { margin-bottom: 14pt; }
    .cv-section-title { font-family: 'Inter', sans-serif; font-size: 8pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #7c3aed; border-bottom: 1.5px solid #ede9fe; padding-bottom: 3pt; margin-bottom: 8pt; }
    .cv-summary { font-size: 10.5pt; line-height: 1.65; color: #333; margin-bottom: 4pt; }
    .cv-entry { margin-bottom: 10pt; page-break-inside: avoid; }
    .cv-entry-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2pt; }
    .cv-entry-title { font-family: 'Inter', sans-serif; font-size: 11pt; font-weight: 600; color: #111; }
    .cv-entry-date  { font-family: 'Inter', sans-serif; font-size: 9pt; color: #777; white-space: nowrap; }
    .cv-entry-org   { font-size: 10pt; color: #555; font-style: italic; margin-bottom: 4pt; }
    .cv-bullets { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 2pt; }
    .cv-bullets li { font-size: 10pt; color: #333; padding-left: 12pt; position: relative; line-height: 1.55; }
    .cv-bullets li::before { content: '▸'; position: absolute; left: 0; color: #7c3aed; font-size: 8pt; top: 2pt; }
    .cv-skills-grid { display: grid; grid-template-columns: repeat(2,1fr); gap: 4pt; }
    .cv-skill-cat-name { font-family: 'Inter', sans-serif; font-size: 9pt; font-weight: 600; color: #333; margin-bottom: 2pt; }
    .cv-skill-tags { display: flex; flex-wrap: wrap; gap: 3pt; }
    .cv-skill-tag { font-family: 'Inter', sans-serif; font-size: 8.5pt; color: #555; background: #f5f3ff; border: 1px solid #ede9fe; border-radius: 3px; padding: 1pt 5pt; }
  </style>
</head>
<body>${generatedHtml}</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) return;
  win.document.open();
  win.document.write(fullDoc);
  win.document.close();
  win.onload = () => {
    setTimeout(() => {
      win.print();
    }, 500);
  };
});

/* ── Copy HTML ──────────────────────────────────────────── */
copyBtn.addEventListener('click', async () => {
  if (!generatedHtml) return;
  try {
    await navigator.clipboard.writeText(generatedHtml);
    const orig = copyBtn.innerHTML;
    copyBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
    setTimeout(() => { copyBtn.innerHTML = orig; }, 2000);
  } catch {
    copyBtn.textContent = 'Failed';
    setTimeout(() => { copyBtn.textContent = 'Copy HTML'; }, 2000);
  }
});