export function escapeHtml(text) {
    if (text === null || text === undefined) return "";
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// REUSABLE HELPER: Intermediate Variable Component (Pulsing Glow)
export function renderIntermediateVars(localVars) {
    if (!localVars || typeof localVars !== "object" || Object.keys(localVars).length === 0) {
        return null;
    }

    let varsWrap = document.createElement("div");
    varsWrap.className = "local-vars-wrapper";

    for (let [varName, varVal] of Object.entries(localVars)) {
        if (varVal === null || varVal === undefined) continue;
        let card = document.createElement("div");
        card.className = "intermediate-var-card";
        card.innerHTML = `
            <span class="var-tag-label">${escapeHtml(varName)}</span>
            <div class="var-val-box">${escapeHtml(String(varVal))}</div>
        `;
        varsWrap.appendChild(card);
    }
    return varsWrap.children.length > 0 ? varsWrap : null;
}

// REUSABLE HELPER: Dual-Partition Loop HUD
export function renderLoopHud(loopTracker) {
    if (!loopTracker) return null;

    let hud = document.createElement("div");
    hud.className = "hud-box";

    let iterPart = document.createElement("div");
    iterPart.className = "hud-partition";
    
    let varPart = document.createElement("div");
    varPart.className = "hud-partition";

    let curIter = loopTracker.current_iteration || 1;
    let phase = loopTracker.phase || "CONDITION";
    let varName = loopTracker.variable_name || "i";

    if (phase === "CONDITION") {
        let isTrue = loopTracker.condition_result !== false;
        iterPart.innerHTML = `
            <span class="hud-label">Loop Iteration</span>
            <div class="hud-val">Round ${curIter} <span class="tag ${isTrue ? 'green' : 'red'}">${isTrue ? 'TRUE' : 'FALSE'}</span></div>
        `;
        varPart.innerHTML = `
            <span class="hud-label">Condition Evaluation</span>
            <div class="hud-val">${escapeHtml(loopTracker.condition_text || `${varName} check`)}</div>
        `;
    } else if (phase === "INCREMENT" || phase === "DECREMENT") {
        iterPart.innerHTML = `
            <span class="hud-label">Loop Iteration</span>
            <div class="hud-val">Round ${curIter} <span class="tag green">UPDATE</span></div>
        `;
        varPart.innerHTML = `
            <span class="hud-label">Counter Update</span>
            <div class="hud-val">${varName} : ${loopTracker.prev_val ?? '--'} &rarr; <strong>${loopTracker.updated_val ?? '--'}</strong></div>
        `;
    } else if (phase === "SKIP") {
        iterPart.innerHTML = `
            <span class="hud-label">Fast-Forward</span>
            <div class="hud-val">Bridge Step <span class="tag skip">&gt;&gt; SKIP</span></div>
        `;
        varPart.innerHTML = `
            <span class="hud-label">Skipped Bounds</span>
            <div class="hud-val">Jumping directly to final boundary ${loopTracker.updated_val ?? ''}</div>
        `;
    } else {
        iterPart.innerHTML = `
            <span class="hud-label">Loop Iteration</span>
            <div class="hud-val">Round ${curIter}</div>
        `;
        varPart.innerHTML = `
            <span class="hud-label">Variable State</span>
            <div class="hud-val">${varName} : ${loopTracker.updated_val ?? loopTracker.prev_val ?? '--'}</div>
        `;
    }

    hud.appendChild(iterPart);
    hud.appendChild(varPart);
    return hud;
}

// ROBUST SUB-LINE FRAGMENT PARSER
export function formatCodeLineHtml(lineText, lineNum, turnId) {
    let raw = String(lineText);
    
    if (/for\s*\(/.test(raw)) {
        let forIdx = raw.indexOf("for");
        let openParen = raw.indexOf("(", forIdx);
        let closeParen = raw.lastIndexOf(")");

        if (openParen !== -1 && closeParen !== -1) {
            let prefix = escapeHtml(raw.substring(0, openParen + 1));
            let inside = raw.substring(openParen + 1, closeParen);
            let suffix = escapeHtml(raw.substring(closeParen));

            let parts = inside.split(";");
            if (parts.length === 3) {
                let pInit = escapeHtml(parts[0]);
                let pCond = escapeHtml(parts[1]);
                let pInc  = escapeHtml(parts[2]);

                return `${prefix}<span class="code-fragment" id="frag-${turnId}-${lineNum}-init">${pInit}</span>;<span class="code-fragment" id="frag-${turnId}-${lineNum}-cond">${pCond}</span>;<span class="code-fragment" id="frag-${turnId}-${lineNum}-inc">${pInc}</span>${suffix}`;
            }
        }
    }
    return `<span class="code-fragment" id="frag-${turnId}-${lineNum}-body">${escapeHtml(raw)}</span>`;
}
