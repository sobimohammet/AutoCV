/* ═══════════════════════════════════════════════════════════
   AutoCV — api/generate.js
   Vercel Serverless Function
   Prompts Claude to produce a structured CV as clean HTML,
   streams it back as SSE.
   ═══════════════════════════════════════════════════════════ */

const Anthropic = require('@anthropic-ai/sdk');

const TEMPLATE_INSTRUCTIONS = {
  classic:   'Classic single-column layout. Contact info at top, then sections in order: Summary, Experience, Education, Skills. Clean and traditional.',
  modern:    'Modern layout with a subtle left accent bar. Bold name, teal section dividers, slightly more visual hierarchy.',
  minimal:   'Ultra-minimal. No decorative elements. Maximum white space. Sections separated only by thin lines.',
  executive: 'Executive style. Prominent name header, emphasis on leadership and achievements, formal language throughout.',
};

const TONE_INSTRUCTIONS = {
  professional: 'Professional and polished. Clear, concise language. Confident but not boastful.',
  creative:     'Creative and distinctive. More personality in the summary. Slightly bolder phrasing while staying professional.',
  technical:    'Technical and precise. Emphasise tools, technologies, and measurable outcomes. Use technical terminology correctly.',
  executive:    'Executive and authoritative. Strategic language. Focus on leadership, vision, and high-level impact.',
};

function buildPrompt({ raw, role, skills, template, tone, options, refine, previousCv }) {
  const isRefine = refine && previousCv;

  const baseInstructions = `You are an expert CV writer and HTML developer.
${isRefine
  ? `You previously generated this CV:\n\n${previousCv}\n\nThe user wants the following refinements: ${refine}\n\nApply these changes to the CV.`
  : `Generate a complete, polished CV from this raw experience:\n\n${raw}`
}

${role    ? `TARGET ROLE: ${role}` : ''}
${skills  ? `KEY SKILLS TO HIGHLIGHT: ${skills}` : ''}
TEMPLATE STYLE: ${TEMPLATE_INSTRUCTIONS[template] || TEMPLATE_INSTRUCTIONS.classic}
TONE: ${TONE_INSTRUCTIONS[tone] || TONE_INSTRUCTIONS.professional}
ATS OPTIMISED: ${options.ats ? 'Yes — use standard section headings, no tables, no columns' : 'No'}
PROFESSIONAL SUMMARY: ${options.summary ? 'Include a 2-3 sentence summary at the top' : 'Omit the summary'}
ACTION VERB BULLETS: ${options.bullets ? 'Start every bullet point with a strong action verb (Built, Led, Designed, Implemented...)' : 'Use natural language in bullets'}

OUTPUT RULES — READ CAREFULLY:
1. Output ONLY raw HTML. No markdown, no backticks, no explanation, nothing outside the HTML.
2. Do NOT include <!doctype>, <html>, <head>, or <body> tags — output only the inner CV content.
3. Use ONLY these CSS classes (they are pre-styled in the app):
   - .cv-contact (flex container for email · phone · location · linkedin · github)
   - .cv-section (wraps each section)
   - .cv-section-title (section heading: EXPERIENCE, EDUCATION, SKILLS etc.)
   - .cv-summary (professional summary paragraph)
   - .cv-entry (individual job/project/education item)
   - .cv-entry-header (flex row: title left, date right)
   - .cv-entry-title (job title or degree name)
   - .cv-entry-date (date range)
   - .cv-entry-org (company or institution name, italicised)
   - .cv-bullets > li (achievement bullet points)
   - .cv-skills-grid (2-column grid for skills)
   - .cv-skill-cat (skill category wrapper)
   - .cv-skill-cat-name (category name e.g. "Languages")
   - .cv-skill-tags > .cv-skill-tag (individual skill pill)
4. Start with an <h1> containing the person's full name.
5. Immediately after <h1>, add a <div class="cv-contact"> with their contact details.
6. Write realistic, compelling copy. Do NOT use Lorem Ipsum or placeholder text.
7. If information is missing (e.g. no phone number provided), omit that field entirely — do not invent data.
8. Make achievements specific and impactful — add reasonable context where the input is vague.
9. The output will be injected directly into a styled A4 paper canvas.

Generate the CV HTML now:`;

  return baseInstructions;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST')   return res.status(405).json({ error: 'Method not allowed' });

  const { raw, role, skills, template, tone, options, refine, previousCv } = req.body;

  if (!raw && !previousCv)
    return res.status(400).json({ error: 'raw experience is required' });
  if (!process.env.ANTHROPIC_API_KEY)
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY not set' });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  try {
    const stream = client.messages.stream({
      model:      'claude-sonnet-4-6',
      max_tokens: 4096,
      messages: [{
        role:    'user',
        content: buildPrompt({ raw, role, skills, template, tone, options, refine, previousCv }),
      }],
    });

    stream.on('text', text => res.write(`data: ${JSON.stringify({ text })}\n\n`));
    await stream.finalMessage();
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    console.error('[AutoCV API]', err.message);
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: err.message });
    }
  }
};