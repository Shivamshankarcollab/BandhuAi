import { appState } from './state.js';
import { escapeHtml, formatCodeLineHtml } from './hud_helpers.js';
import { playStep, jumpToTurnStep, togglePlayPause, onScrubberDrag, onScrubberRelease } from './audio_engine.js';

const ws = new WebSocket("ws://localhost:8000/ws/tutor");

ws.onmessage = function(event) {
    let data = JSON.parse(event.data);
    let steps = data.execution_steps || data.steps || [];
    let codeLines = data.code_lines || data.code || [];

    appState.activeTurnId++;
    appState.turnsHistory[appState.activeTurnId] = { steps: steps, codeLines: codeLines };

    renderAiInitialFeed(codeLines, steps, appState.activeTurnId);

    document.getElementById("playback-controls").style.display = "flex";
    document.getElementById("step-scrubber").max = steps.length * 1000;
    document.getElementById("step-scrubber").value = 0;
    
    appState.isPlaying = true;
    document.getElementById("play-pause-btn").innerText = "⏸";
    playStep(appState.activeTurnId, 0); 
};

export function handleEnter(event) {
    if (event.key === "Enter") askTutor();
}

export function askTutor() {
    let queryInput = document.getElementById("query");
    let query = queryInput.value.trim();
    if (!query) return;

    if (appState.currentAudio) {
        appState.currentAudio.pause();
        appState.currentAudio = null;
    }

    let feed = document.getElementById("chat-feed");
    if (feed.querySelector("div[style*='margin: auto']")) feed.innerHTML = "";

    let userRow = document.createElement("div");
    userRow.className = "user-bubble-wrap";
    userRow.innerHTML = `<div class="user-bubble">${escapeHtml(query)}</div>`;
    feed.appendChild(userRow);
    feed.scrollTop = feed.scrollHeight;

    let loader = document.createElement("div");
    loader.id = "feed-ai-loader";
    loader.style.fontSize = "13px";
    loader.style.color = "var(--muted)";
    loader.innerText = "Generating code & compiling visualizer... 🤔";
    feed.appendChild(loader);
    feed.scrollTop = feed.scrollHeight;

    document.getElementById("visual-container").innerHTML = '<div style="color: var(--muted); font-size: 13px;">Compiling memory frame...</div>';

    queryInput.value = "";
    ws.send(query);
}

function renderAiInitialFeed(codeLines, steps, turnId) {
    let feed = document.getElementById("chat-feed");
    let loader = document.getElementById("feed-ai-loader");
    if (loader) loader.remove();

    let aiBlock = document.createElement("div");
    aiBlock.className = "ai-response-wrap";
    aiBlock.id = `ai-block-${turnId}`;

    let codeBlockHtml = `<div class="full-code-card"><div class="code-card-header"><span>&lt;/&gt; Generated Code</span></div><div class="full-code-content" id="full-code-${turnId}">`;
    codeLines.forEach((lineObj, idx) => {
        let lNum = lineObj.line !== undefined ? lineObj.line : (lineObj.line_no !== undefined ? lineObj.line_no : (idx + 1));
        let rawText = lineObj.text || lineObj.code || lineObj.statement || "";
        let formattedText = formatCodeLineHtml(rawText, lNum, turnId);
        codeBlockHtml += `<div class="feed-code-line" id="feed-line-${turnId}-${lNum}"><span class="feed-line-num">${lNum}</span><span class="feed-line-text">${formattedText}</span></div>`;
    });
    codeBlockHtml += `</div></div>`;

    let liveStepHtml = `<div class="live-step-container" id="live-step-box-${turnId}"><div class="live-step-badge-row"><div class="pulsing-live-dot"></div><span id="live-badge-title-${turnId}">Explaining Step 1 of ${steps.length}</span></div><div class="live-step-card"><div class="live-text-content" id="live-explanation-${turnId}"></div></div></div>`;

    let archiveHtml = `<div class="all-steps-archive" id="all-steps-archive-${turnId}"><div class="archive-heading"><span>Complete Execution Steps</span><span class="badge">Click any step to replay</span></div>`;
    steps.forEach((step, idx) => {
        let actLines = step.active_lines || step.lines || [];
        let snippetText = "";
        if (actLines && actLines.length > 0) {
            let matchedLines = codeLines.filter(l => actLines.includes(l.line !== undefined ? l.line : l.line_no));
            snippetText = matchedLines.map(l => `${l.line || l.line_no} | ${l.text || l.code || ""}`).join("\n");
        }
        let explanationText = step.explanation || step.desc || step.text || step.narration || "Execution step completed.";
        archiveHtml += `<div class="archive-card" id="archive-step-${turnId}-${idx}" onclick="jumpToTurnStep(${turnId}, ${idx})"><div class="archive-title-row"><span class="archive-tag">Step ${idx + 1}</span><span>${actLines.length > 0 ? 'Line ' + actLines.join(', ') : ''}</span></div>${snippetText ? `<div class="archive-snippet-box">${escapeHtml(snippetText)}</div>` : ""}<div style="font-size: 12.5px; color: #5e5361;">${escapeHtml(explanationText)}</div></div>`;
    });
    archiveHtml += `</div>`;

    aiBlock.innerHTML = codeBlockHtml + liveStepHtml + archiveHtml;
    feed.appendChild(aiBlock);
    feed.scrollTop = feed.scrollHeight;
}

// Global binding for inline HTML events
window.askTutor = askTutor;
window.handleEnter = handleEnter;
window.togglePlayPause = togglePlayPause;
window.onScrubberDrag = onScrubberDrag;
window.onScrubberRelease = onScrubberRelease;
window.jumpToTurnStep = jumpToTurnStep;
