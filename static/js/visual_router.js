import { appState } from './state.js';
import { renderLoopHud } from './hud_helpers.js';
import { renderArrayVisuals } from './animations/array/array_visuals.js';
import { renderLinkedListVisuals } from './animations/linked_list/linked_list_visuals.js';
import { renderTreeVisuals } from './animations/tree/tree_visuals.js';

export function renderVisuals(turnId, index) {
    let turnData = appState.turnsHistory[turnId];
    if (!turnData || !turnData.steps[index]) return;

    let step = turnData.steps[index];
    document.getElementById("step-counter").innerText = `Step ${index + 1}/${turnData.steps.length}`;

    let liveBox = document.getElementById(`live-step-box-${turnId}`);
    let liveTitle = document.getElementById(`live-badge-title-${turnId}`);
    let liveExplanation = document.getElementById(`live-explanation-${turnId}`);

    if (liveBox && step) {
        liveTitle.innerText = `Explaining Step ${index + 1} of ${turnData.steps.length}`;
        let exp = step.explanation || step.desc || step.text || step.narration || "";
        liveExplanation.innerText = exp;
    }

    document.querySelectorAll(`#ai-block-${turnId} .code-fragment`).forEach(el => el.className = "code-fragment");
    document.querySelectorAll(`#ai-block-${turnId} .feed-code-line`).forEach(el => el.classList.remove("active-line"));
    
    let actLines = step.active_lines || step.lines || [];
    if (actLines && actLines.length > 0) {
        actLines.forEach(lineNum => {
            let activeEl = document.getElementById(`feed-line-${turnId}-${lineNum}`);
            if (activeEl) activeEl.classList.add("active-line");

            let focusFrag = step.focus_fragment || "body";
            let targetFrag = document.getElementById(`frag-${turnId}-${lineNum}-${focusFrag}`);
            if (targetFrag) {
                if (focusFrag === "cond") {
                    let isPass = step.loop_tracker ? (step.loop_tracker.condition_result !== false) : true;
                    targetFrag.className = isPass ? "code-fragment active-check-true" : "code-fragment active-check-false";
                } else if (focusFrag === "inc") {
                    targetFrag.className = "code-fragment active-inc";
                } else {
                    targetFrag.className = "code-fragment active-body";
                }
            }
        });
        let firstLine = document.getElementById(`feed-line-${turnId}-${actLines[0]}`);
        let codeContainer = document.getElementById(`full-code-${turnId}`);
        if (firstLine && codeContainer) firstLine.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    document.querySelectorAll(`#ai-block-${turnId} .archive-card`).forEach(el => el.classList.remove("active-archive-step"));
    let archiveCard = document.getElementById(`archive-step-${turnId}-${index}`);
    if (archiveCard) archiveCard.classList.add("active-archive-step");
    
    let visualContainer = document.getElementById("visual-container");
    visualContainer.innerHTML = ""; 

    let state = step.visual_state;
    if (!state) return;

    let loopHud = renderLoopHud(step.loop_tracker);
    if (loopHud) visualContainer.appendChild(loopHud);

    if (state.array) {
        renderArrayVisuals(state, visualContainer);
    } else if (state.nodes) {
        renderLinkedListVisuals(state, visualContainer);
    } else if (state.root) { // ADD THIS BLOCK
        renderTreeVisuals(state, visualContainer);
    }
}
