/**
 * USINet Content Generator
 * ------------------------------------------------------------------
 * Takes the details of an event and produces two things:
 *   1. A LinkedIn post (hook, body, call-to-action, hashtags).
 *   2. An event poster in one of 15 selectable styles.
 *
 * It works in two modes:
 *   - Live mode : calls the Google Gemini API (needs an API key).
 *   - Demo mode : uses built-in example text (no key needed).
 *
 * The file is split into numbered sections so it is easy to scroll
 * through and find what you are looking for.
 */


/* ==================================================================
   1. POSTER STYLE DATA
   The 15 styles the user can pick from. Each one is plain data so a
   poster is just "data + a template" instead of hard-coded HTML.
   ================================================================== */

/**
 * @typedef  {Object} PosterStyle
 * @property {string} key        Short id used to pick the template + CSS class.
 * @property {string} name       Name shown on the style card.
 * @property {string} desc       Short description shown under the name.
 * @property {string} bg         CSS background (solid colour or gradient).
 * @property {string} textColor  Main text colour for that style.
 * @property {string} accent     Highlight colour (labels, dots, lines).
 */

/** @type {PosterStyle[]} */
const POSTER_STYLES = [
    { key: 'minimalist',    name: 'Minimalist',    desc: 'Clean & elegant', bg: '#ffffff', textColor: '#1a1a1a', accent: '#6366f1' },
    { key: 'bold-gradient', name: 'Bold Gradient', desc: 'Vibrant vibes',   bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', textColor: '#ffffff', accent: '#ffd700' },
    { key: 'dark-moody',    name: 'Dark Moody',    desc: 'Premium feel',    bg: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)', textColor: '#ffffff', accent: '#e94560' },
    { key: 'geometric',     name: 'Geometric',     desc: 'Modern shapes',   bg: 'linear-gradient(45deg, #00d4ff 0%, #0099ff 100%)', textColor: '#ffffff', accent: '#ffffff' },
    { key: 'card-layout',   name: 'Card Layout',   desc: 'Structured',      bg: '#ffffff', textColor: '#2d3748', accent: '#3182ce' },
    { key: 'typography',    name: 'Typography',    desc: 'Text-focused',    bg: '#ffffff', textColor: '#0a0a0a', accent: '#0a0a0a' },
    { key: 'neon-glow',     name: 'Neon Glow',     desc: 'Tech forward',    bg: 'radial-gradient(circle at 50% 120%, #1a0033 0%, #0d0221 70%)', textColor: '#00ff88', accent: '#ff006e' },
    { key: 'retro',         name: 'Retro',         desc: 'Vintage vibes',   bg: 'linear-gradient(135deg, #ffb700 0%, #ff6b6b 100%)', textColor: '#2d2d2d', accent: '#c0392b' },
    { key: 'abstract',      name: 'Abstract',      desc: 'Artistic',        bg: 'linear-gradient(135deg, #667eea 0%, #f093fb 100%)', textColor: '#1a1a1a', accent: '#7c3aed' },
    { key: 'neumorphism',   name: 'Neumorphism',   desc: 'Soft & modern',   bg: '#e0e5ec', textColor: '#3a3f4a', accent: '#6c5ce7' },
    { key: 'glassmorphism', name: 'Glassmorphism', desc: 'Frosted look',    bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', textColor: '#ffffff', accent: '#ffffff' },
    { key: 'cyber',         name: 'Cyber',         desc: 'Futuristic',      bg: 'linear-gradient(135deg, #0a0014 0%, #1a0033 100%)', textColor: '#00ffff', accent: '#ff00ff' },
    { key: 'organic',       name: 'Organic',       desc: 'Natural forms',   bg: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)', textColor: '#2d3748', accent: '#e07a5f' },
    { key: 'gradient-mesh', name: 'Gradient Mesh', desc: 'Fluid colors',    bg: 'linear-gradient(135deg, #ff6b6b 0%, #4ecdc4 100%)', textColor: '#ffffff', accent: '#ffffff' },
    { key: 'corporate',     name: 'Corporate',     desc: 'Professional',    bg: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)', textColor: '#ffffff', accent: '#ffc107' },
];


/* ==================================================================
   2. APPLICATION STATE
   A few variables that remember what the user is doing right now.
   ================================================================== */

/**
 * @typedef  {Object} EventData
 * @property {string} name        Event name.
 * @property {string} date        Event date (yyyy-mm-dd from the date input).
 * @property {string} time        Event time (hh:mm from the time input).
 * @property {string} location    Where the event happens.
 * @property {string} description Short description of the event.
 * @property {string} audience    Who the event is for.
 * @property {string} speaker     Optional speaker / host.
 */

/**
 * @typedef  {Object} GeneratedContent
 * @property {string}   hook     Attention-grabbing first line.
 * @property {string}   body     Main paragraphs of the post.
 * @property {string}   cta      Call to action.
 * @property {string[]} hashtags List of hashtags (without the # sign).
 */

/** Index of the currently selected poster style (0–14). @type {number} */
let selectedStyle = 0;

/** The details the user filled in, or null before submitting. @type {EventData|null} */
let eventData = null;

/** The post we generated, or null before generating. @type {GeneratedContent|null} */
let generatedContent = null;


/* ==================================================================
   3. CACHED DOM ELEMENTS
   Looked up once here so the rest of the file stays short.
   ================================================================== */

const form         = document.getElementById('eventForm');
const stylesGrid   = document.getElementById('stylesGrid');
const loadingState = document.getElementById('loadingState');
const errorState   = document.getElementById('errorState');
const errorMessage = document.getElementById('errorMessage');
const successState = document.getElementById('successState');
const retryBtn     = document.getElementById('retryBtn');
const createNewBtn = document.getElementById('createNewBtn');
const downloadBtn  = document.getElementById('downloadBtn');
const copyBtn      = document.getElementById('copyBtn');
const regenerateBtn = document.getElementById('regenerateBtn');


/* ==================================================================
   4. STARTUP
   ================================================================== */

/**
 * Sets up the page: draws the style cards, sets the status badge and
 * connects every button to the function it should run.
 * @returns {void}
 */
function init() {
    renderStyleCards();
    updateStatus();

    form.addEventListener('submit', handleFormSubmit);
    retryBtn.addEventListener('click', () => { if (eventData) generateContent(eventData); });
    regenerateBtn.addEventListener('click', () => { if (eventData) generateContent(eventData); });
    createNewBtn.addEventListener('click', resetApp);
    downloadBtn.addEventListener('click', downloadPoster);
    copyBtn.addEventListener('click', copyLinkedInPost);
}


/* ==================================================================
   5. STATUS BADGE
   The badge top-right must tell the truth: green "Live" only when an
   API key is saved, otherwise grey "Demo Mode".
   ================================================================== */

/**
 * Updates the badge text and colour.
 * @param {boolean} online True = API key present, false = demo mode.
 * @returns {void}
 */
function setStatus(online) {
    const badge = document.getElementById('statusBadge');
    const text  = document.getElementById('statusText');
    if (!badge || !text) return;

    badge.classList.toggle('offline', !online);
    text.textContent = online ? 'Live • Powered by Gemini' : 'Demo Mode • No API key';
}

/**
 * Reads localStorage and sets the badge to match (used on page load).
 * @returns {void}
 */
function updateStatus() {
    setStatus(Boolean(localStorage.getItem('geminiapikey')));
}


/* ==================================================================
   6. STYLE PICKER
   ================================================================== */

/**
 * Draws all 15 style cards and highlights the selected one.
 * Clicking a card selects it and redraws so the highlight moves.
 * @returns {void}
 */
function renderStyleCards() {
    stylesGrid.innerHTML = '';

    POSTER_STYLES.forEach((style, index) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'style-card' + (index === selectedStyle ? ' active' : '');
        card.innerHTML = `
            <span class="style-card-preview" style="background: ${style.bg};">
                <span class="style-card-dot" style="background: ${style.accent};"></span>
            </span>
            <span class="style-card-text">
                <strong class="style-card-title">${style.name}</strong>
                <small class="style-card-desc">${style.desc}</small>
            </span>`;

        card.addEventListener('click', () => {
            selectedStyle = index;
            renderStyleCards();
        });

        stylesGrid.appendChild(card);
    });
}


/* ==================================================================
   7. FORM + CONTENT GENERATION
   ================================================================== */

/**
 * Reads the form, stores the values in `eventData` and starts generating.
 * @param {SubmitEvent} event The form submit event.
 * @returns {void}
 */
function handleFormSubmit(event) {
    event.preventDefault();

    eventData = {
        name:        document.getElementById('eventName').value,
        date:        document.getElementById('eventDate').value,
        time:        document.getElementById('eventTime').value,
        location:    document.getElementById('eventLocation').value,
        description: document.getElementById('eventDescription').value,
        audience:    document.getElementById('eventAudience').value,
        speaker:     document.getElementById('eventSpeaker').value,
    };

    generateContent(eventData);
}

/**
 * Generates the post. Uses Gemini if a key is available, otherwise the
 * built-in demo text. Updates the badge and shows the result.
 * @param {EventData} data The event details.
 * @returns {Promise<void>}
 */
async function generateContent(data) {
    setState('loading');

    try {
        const apiKey = localStorage.getItem('geminiapikey') ||
                       prompt('Enter your Gemini API key (or press Cancel for demo mode):');

        if (apiKey) {
            localStorage.setItem('geminiapikey', apiKey);
            generatedContent = await callGeminiAPI(data, apiKey);
            setStatus(true);
        } else {
            generatedContent = generateMockContent(data);
            setStatus(false);
        }

        displaySuccess(data, generatedContent);
        setState('success');
    } catch (error) {
        showError(error.message || 'Failed to generate content. Try again.');
        setState('error');
    }
}

/**
 * Asks Google Gemini to write the LinkedIn post and returns it as an object.
 * @param {EventData} data   The event details.
 * @param {string}    apiKey The user's Gemini API key.
 * @returns {Promise<GeneratedContent>}
 * @throws  {Error} If the API responds with an error status.
 */
async function callGeminiAPI(data, apiKey) {
    const systemPrompt =
        'You are a content writer for USINet. Write compelling LinkedIn posts ' +
        'that attract alumni to events. Be energetic, professional, warm, and inspiring.';

    const userPrompt = `Write a LinkedIn post for this event:
Event: ${data.name}
Date: ${data.date}
Time: ${data.time}
Location: ${data.location}
Description: ${data.description}
Audience: ${data.audience}
${data.speaker ? 'Speaker: ' + data.speaker : ''}

Return ONLY valid JSON (no markdown):
{"hook": "opening line", "body": "3 paragraphs", "hashtags": ["tag1", "tag2"], "cta": "call to action"}`;

    const endpoint =
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + apiKey;

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [{ parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.9, maxOutputTokens: 1000 },
        }),
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err?.error?.message || 'API error: ' + response.status);
    }

    // Gemini wraps the answer in JSON, sometimes inside ```json fences. Clean and parse it.
    const result = await response.json();
    const raw = result.candidates[0].content.parts[0].text;
    const cleaned = raw.replace(/```json\n?|\n?```/g, '').trim();
    return JSON.parse(cleaned);
}

/**
 * Builds example post content without an API. Picks one of three
 * templates at random so "Regenerate" gives some variety.
 * @param {EventData} data The event details.
 * @returns {GeneratedContent}
 */
function generateMockContent(data) {
    const templates = [
        {
            hook: `🚀 The future of ${data.name.toLowerCase()} is happening soon—and you're invited.`,
            body: `We're bringing together amazing minds for a day of inspiration and connection.\n\n${data.description}\n\nWhether you've been away for a year or a decade, this is your moment to reconnect and grow.`,
            hashtags: ['USINet', 'Alumni', 'Innovation', 'TechCommunity', 'Networking'],
            cta: `Mark your calendar: ${data.date} at ${data.time}. See you there! 📍`,
        },
        {
            hook: `Your alumni network is calling. ${data.name} is here.`,
            body: `${data.description}\n\nThis event brings together ${data.audience.toLowerCase()} for real conversations, real learning, and real connections.\n\nDon't miss it.`,
            hashtags: ['Alumni', 'USINet', 'Community', 'ProudGraduate', 'Reunion'],
            cta: `RSVP now: ${data.location} on ${data.date}`,
        },
        {
            hook: `Something special is happening on ${data.date}.`,
            body: `${data.name} brings together the brightest minds in our community.\n\n${data.description}\n\nThis is where magic happens when alumni reconnect.`,
            hashtags: ['USINet', 'Innovation', 'Networking', 'Alumni', 'TechLeadership'],
            cta: `Get your spot: ${data.location} | ${data.time} | Register now! 🎯`,
        },
    ];

    return templates[Math.floor(Math.random() * templates.length)];
}


/* ==================================================================
   8. SHOWING THE RESULT
   ================================================================== */

/**
 * Fills the success screen: the poster, the LinkedIn post text,
 * the hashtags and the character count.
 * @param {EventData}        data    The event details.
 * @param {GeneratedContent} content The generated post.
 * @returns {void}
 */
function displaySuccess(data, content) {
    document.getElementById('posterContainer').innerHTML = renderPoster(data, content);

    document.getElementById('linkedinHook').textContent = content.hook;
    document.getElementById('linkedinBody').textContent = content.body;
    document.getElementById('linkedinCta').textContent  = content.cta;

    document.getElementById('hashtags').innerHTML = content.hashtags
        .map(tag => `<li class="hashtag">#${tag}</li>`)
        .join('');

    // Character count = the whole post as one block of text.
    const fullPost = buildFullPost(content);
    document.getElementById('charCount').textContent = fullPost.length;
}

/**
 * Joins hook, body, CTA and hashtags into one ready-to-paste string.
 * @param {GeneratedContent} content The generated post.
 * @returns {string}
 */
function buildFullPost(content) {
    const hashtagLine = content.hashtags.map(tag => '#' + tag).join(' ');
    return [content.hook, '', content.body, '', content.cta, '', hashtagLine].join('\n');
}


/* ==================================================================
   9. POSTER BUILDING
   A poster = the chosen style's template filled with the event text.
   Each template returns the HTML that goes *inside* the .poster box.
   ================================================================== */

/**
 * Escapes HTML special characters so user text can never break the markup.
 * @param {*} value Any value (turned into a string first).
 * @returns {string} A safe-to-insert string.
 */
function escapeHtml(value) {
    const replacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => replacements[c]);
}

/**
 * Builds the full poster HTML for the currently selected style.
 * @param {EventData}        data    The event details.
 * @param {GeneratedContent} content The generated post (currently unused, kept for future use).
 * @returns {string} HTML for one `.poster` element.
 */
function renderPoster(data, content) {
    const style = POSTER_STYLES[selectedStyle];
    const parts = buildPosterText(data);

    const buildTemplate = posterTemplates[style.key] || posterTemplates.minimalist;
    const inner = buildTemplate(parts);

    return `<div class="poster poster--${style.key}"
                 style="background:${style.bg}; color:${style.textColor};
                        --accent:${style.accent}; --text:${style.textColor};">
                ${inner}
            </div>`;
}

/**
 * Turns the raw event data into the small, escaped text pieces every
 * template needs (title, label, formatted date parts, etc.).
 * @param {EventData} data The event details.
 * @returns {Object} Ready-to-use, escaped strings keyed by name.
 */
function buildPosterText(data) {
    const date = new Date((data.date || '') + 'T00:00:00');
    const hasDate = !isNaN(date.getTime());

    // Format the time (e.g. "18:30" -> "6:30 PM").
    let time = data.time || '';
    const timeValue = new Date('2000-01-01T' + (data.time || '00:00'));
    if (data.time && !isNaN(timeValue.getTime())) {
        time = timeValue.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    }

    return {
        label:     escapeHtml(data.audience),
        title:     escapeHtml(data.name),
        desc:      escapeHtml(data.description),
        speaker:   data.speaker ? escapeHtml(data.speaker) : '',
        time:      escapeHtml(time),
        location:  escapeHtml(data.location),
        weekday:   escapeHtml(hasDate ? date.toLocaleDateString('en-US', { weekday: 'long' }) : ''),
        monthLong: escapeHtml(hasDate ? date.toLocaleDateString('en-US', { month: 'long' }) : ''),
        monthShort: escapeHtml(hasDate ? date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase() : ''),
        day:       escapeHtml(hasDate ? date.getDate() : ''),
        year:      escapeHtml(hasDate ? date.getFullYear() : ''),
        fullDate:  escapeHtml(hasDate
            ? date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
            : data.date),
    };
}

/**
 * A clean editorial layout shared by several styles. The CSS for each
 * style class is what makes them look completely different.
 * @param {Object} p Text pieces from {@link buildPosterText}.
 * @returns {string} Inner poster HTML.
 */
const editorialLayout = (p) => `
    <header class="p-head">
        <span class="p-logo"><b>USI</b>NET</span>
        <span class="p-tag">EVENT</span>
    </header>
    <div class="p-main">
        <p class="p-label">${p.label}</p>
        <h2 class="p-title">${p.title}</h2>
        <p class="p-desc">${p.desc}</p>
        ${p.speaker ? `<p class="p-speaker">with ${p.speaker}</p>` : ''}
    </div>
    <footer class="p-foot">
        <span class="p-meta"><span class="p-meta-k">Date</span><span class="p-meta-v">${p.fullDate}</span></span>
        <span class="p-meta"><span class="p-meta-k">Time</span><span class="p-meta-v">${p.time}</span></span>
        <span class="p-meta"><span class="p-meta-k">Place</span><span class="p-meta-v">${p.location}</span></span>
    </footer>`;

/**
 * Maps each style key to the function that builds its poster.
 * Ten styles reuse {@link editorialLayout}; five have a custom layout.
 * @type {Object<string, function(Object): string>}
 */
const posterTemplates = {
    // Styles that reuse the editorial layout (CSS makes each look unique).
    'minimalist':    editorialLayout,
    'bold-gradient': editorialLayout,
    'dark-moody':    editorialLayout,
    'geometric':     editorialLayout,
    'neon-glow':     editorialLayout,
    'abstract':      editorialLayout,
    'neumorphism':   editorialLayout,
    'organic':       editorialLayout,
    'gradient-mesh': editorialLayout,
    'corporate':     editorialLayout,

    // Split panel with a big date block on the side.
    'card-layout': (p) => `
        <aside class="pcl-side">
            <span class="pcl-mon">${p.monthShort}</span>
            <span class="pcl-day">${p.day}</span>
            <span class="pcl-year">${p.year}</span>
        </aside>
        <div class="pcl-main">
            <span class="p-logo"><b>USI</b>NET</span>
            <div class="pcl-mid">
                <p class="p-label">${p.label}</p>
                <h2 class="p-title">${p.title}</h2>
                <p class="p-desc">${p.desc}</p>
            </div>
            <p class="pcl-foot"><span>🕐 ${p.time}</span><span>📍 ${p.location}</span></p>
        </div>`,

    // Oversized editorial type framed by two rules.
    'typography': (p) => `
        <header class="pty-top">
            <span class="p-logo"><b>USI</b>NET</span>
            <span class="pty-date">${p.monthShort} ${p.day} · ${p.year}</span>
        </header>
        <h2 class="pty-title">${p.title}</h2>
        <footer class="pty-bottom">
            <span class="pty-label">${p.label}</span>
            <span class="pty-loc">${p.time} — ${p.location}</span>
        </footer>`,

    // Framed vintage stamp.
    'retro': (p) => `
        <div class="prt-frame">
            <p class="prt-top"><span class="prt-star">★</span><span class="prt-logo">USINET</span><span class="prt-star">★</span></p>
            <p class="prt-label">${p.label}</p>
            <h2 class="prt-title">${p.title}</h2>
            <span class="prt-rule"></span>
            <p class="prt-date">${p.weekday}, ${p.monthLong} ${p.day}</p>
            <p class="prt-meta">${p.time} · ${p.location}</p>
        </div>`,

    // Frosted glass card floating over coloured orbs.
    'glassmorphism': (p) => `
        <span class="pgl-orb pgl-orb1"></span>
        <span class="pgl-orb pgl-orb2"></span>
        <article class="pgl-card">
            <header class="pgl-head"><span class="p-logo">USINET</span><span class="p-tag">EVENT</span></header>
            <p class="p-label">${p.label}</p>
            <h2 class="p-title">${p.title}</h2>
            <p class="p-desc">${p.desc}</p>
            <footer class="pgl-foot"><span>📅 ${p.fullDate}</span><span>🕐 ${p.time}</span><span>📍 ${p.location}</span></footer>
        </article>`,

    // Futuristic HUD with grid and corner brackets.
    'cyber': (p) => `
        <span class="pcy-grid"></span>
        <span class="pcy-br pcy-tl"></span><span class="pcy-br pcy-tr"></span>
        <span class="pcy-br pcy-bl"></span><span class="pcy-br pcy-br2"></span>
        <div class="pcy-inner">
            <header class="pcy-top"><span class="p-logo">USI<b>NET</b></span><span class="pcy-sys">SYS://EVENT</span></header>
            <div class="pcy-mid">
                <p class="pcy-label">▶ ${p.label}</p>
                <h2 class="pcy-title">${p.title}</h2>
                <p class="pcy-desc">${p.desc}</p>
            </div>
            <footer class="pcy-foot"><span>[ ${p.fullDate} ]</span><span>[ ${p.time} ]</span><span>[ ${p.location} ]</span></footer>
        </div>`,
};


/* ==================================================================
   10. DOWNLOAD POSTER
   Draws a simple branded version of the poster onto a canvas and
   saves it as a PNG (canvas can't render the live HTML/CSS poster).
   ================================================================== */

/**
 * Builds a 1200x628 PNG (LinkedIn size) from the selected style and
 * triggers a download.
 * @returns {void}
 */
function downloadPoster() {
    const style = POSTER_STYLES[selectedStyle];
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 628;
    const ctx = canvas.getContext('2d');

    // Background: rebuild the gradient from the style's hex colours
    // (canvas can't read a CSS gradient string directly).
    const colors = style.bg.match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})/gi) || [style.accent];
    if (colors.length >= 2) {
        const gradient = ctx.createLinearGradient(0, 0, 1200, 628);
        gradient.addColorStop(0, colors[0]);
        gradient.addColorStop(1, colors[colors.length - 1]);
        ctx.fillStyle = gradient;
    } else {
        ctx.fillStyle = colors[0];
    }
    ctx.fillRect(0, 0, 1200, 628);

    // Logo.
    ctx.fillStyle = style.textColor;
    ctx.font = '800 36px Arial';
    ctx.fillText('USINET', 80, 90);

    // Accent bar under the logo.
    ctx.fillStyle = style.accent;
    ctx.fillRect(80, 115, 130, 8);

    // Audience label.
    ctx.fillStyle = style.accent;
    ctx.font = '700 26px Arial';
    ctx.fillText((eventData.audience || '').toUpperCase(), 80, 200);

    // Title (wrapped onto up to 3 lines).
    ctx.fillStyle = style.textColor;
    ctx.font = '800 76px Arial';
    wrapCanvasText(ctx, eventData.name || '', 80, 290, 1040, 80, 3);

    // Footer line: date | time | location.
    const date = new Date((eventData.date || '') + 'T00:00:00');
    const dateText = isNaN(date.getTime())
        ? eventData.date
        : date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    ctx.fillStyle = style.textColor;
    ctx.font = '600 27px Arial';
    ctx.fillText(`${dateText}   |   ${eventData.time}   |   ${eventData.location}`, 80, 560);

    // Save it.
    const link = document.createElement('a');
    link.download = `usinet-${(eventData.name || 'event').toLowerCase().replace(/\s+/g, '-')}-poster.png`;
    link.href = canvas.toDataURL();
    link.click();
}

/**
 * Draws text on a canvas, wrapping onto new lines so a long title
 * doesn't run off the edge.
 * @param {CanvasRenderingContext2D} ctx        The canvas context.
 * @param {string} text       The text to draw.
 * @param {number} x          Left position.
 * @param {number} y          Top (baseline) position of the first line.
 * @param {number} maxWidth   Maximum line width before wrapping.
 * @param {number} lineHeight Vertical gap between lines.
 * @param {number} maxLines   Maximum number of lines to draw.
 * @returns {void}
 */
function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text).split(' ');
    let line = '';
    let lineCount = 0;

    for (let i = 0; i < words.length; i++) {
        const testLine = line + words[i] + ' ';
        if (ctx.measureText(testLine).width > maxWidth && line !== '') {
            ctx.fillText(line.trim(), x, y);
            line = words[i] + ' ';
            y += lineHeight;
            lineCount++;
            if (lineCount >= maxLines - 1) break;
        } else {
            line = testLine;
        }
    }
    ctx.fillText(line.trim(), x, y);
}


/* ==================================================================
   11. COPY THE POST
   ================================================================== */

/**
 * Copies the full LinkedIn post to the clipboard and briefly changes
 * the button label to confirm it worked.
 * @returns {void}
 */
function copyLinkedInPost() {
    const fullPost = buildFullPost(generatedContent);

    navigator.clipboard.writeText(fullPost).then(() => {
        const original = copyBtn.textContent;
        copyBtn.textContent = '✅ Copied!';
        setTimeout(() => { copyBtn.textContent = original; }, 2000);
    });
}


/* ==================================================================
   12. SCREEN STATE
   The page shows one screen at a time: the form, a loading spinner,
   an error, or the result. These helpers switch between them.
   ================================================================== */

/**
 * Shows one screen and hides the others.
 * @param {('idle'|'loading'|'error'|'success')} newState Which screen to show.
 * @returns {void}
 */
function setState(newState) {
    const formSection   = document.querySelector('.form-section');
    const stylesSection = document.querySelector('.styles-section');

    // Hide everything first.
    formSection.style.display   = 'none';
    stylesSection.style.display = 'none';
    loadingState.style.display  = 'none';
    errorState.style.display    = 'none';
    successState.style.display  = 'none';

    // Then show only what this state needs.
    if (newState === 'idle') {
        formSection.style.display   = 'block';
        stylesSection.style.display = 'block';
    } else if (newState === 'loading') {
        loadingState.style.display = 'flex';
    } else if (newState === 'error') {
        errorState.style.display = 'block';
    } else if (newState === 'success') {
        successState.style.display = 'block';
    }
}

/**
 * Puts a message on the error screen.
 * @param {string} message The error text to show.
 * @returns {void}
 */
function showError(message) {
    errorMessage.textContent = message;
}

/**
 * Clears everything and returns to the empty form.
 * @returns {void}
 */
function resetApp() {
    form.reset();
    eventData = null;
    generatedContent = null;
    setState('idle');
    renderStyleCards();
}


/* ==================================================================
   13. RUN
   ================================================================== */

init();
