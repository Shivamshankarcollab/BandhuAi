import { appState } from '../../state.js';
import { renderIntermediateVars } from '../../hud_helpers.js';

export function renderArrayVisuals(state, visualContainer) {
    const SLOT_WIDTH = appState.SLOT_WIDTH;
    const capacity = state.capacity || (state.array.length < 8 ? 8 : state.array.length);
    
    let validArray = [...state.array];
    let size = state.size !== undefined && state.size !== null ? Number(state.size) : validArray.length;

    if (validArray.length === capacity && size === capacity) {
        let realEnd = validArray.length;
        while (realEnd > 0 && validArray[realEnd - 1] === 0) realEnd--;
        if (realEnd > 0 && realEnd < capacity) {
            validArray = validArray.slice(0, realEnd);
            size = realEnd;
        }
    } else if (size < validArray.length) {
        validArray = validArray.slice(0, size);
    }

    // HUD Bar Top Row
    let hudRow = document.createElement("div");
    hudRow.className = "array-hud-wrapper";

    let statsBox = document.createElement("div");
    statsBox.className = "array-hud-stats";
    statsBox.innerHTML = `
      <div class="array-hud-box">size: <span>${size}</span></div>
      <div class="array-hud-box">capacity: <span>${capacity}</span></div>
    `;
    hudRow.appendChild(statsBox);

    let intermediateVarsEl = renderIntermediateVars(state.local_vars);
    if (intermediateVarsEl) {
        hudRow.appendChild(intermediateVarsEl);
    }

    visualContainer.appendChild(hudRow);

    let viewport = document.createElement("div");
    viewport.className = "array-viewport-wrapper";

    let stage = document.createElement("div");
    stage.className = "capsule-array-stage";
    stage.style.width = `${capacity * SLOT_WIDTH}px`;

    let ptrLayer = document.createElement("div");
    ptrLayer.className = "pointers-layer";

    let gridFrame = document.createElement("div");
    gridFrame.className = "grid-frame";

    let indicesRow = document.createElement("div");
    indicesRow.className = "indices-row";

    for (let i = 0; i < capacity; i++) {
        let cell = document.createElement("div");
        cell.className = "grid-cell";
        gridFrame.appendChild(cell);

        let idx = document.createElement("div");
        idx.className = "index-label";
        idx.innerText = i;
        indicesRow.appendChild(idx);

        let pSlot = document.createElement("div");
        pSlot.className = "pointer-slot";
        if (state.pointers) {
            for (let [pName, pIdx] of Object.entries(state.pointers)) {
                if (pName.toLowerCase() !== "size" && pIdx === i) {
                    pSlot.innerText = `▼ ${pName}`;
                    
                    let prev = appState.lastPointerIndices[pName];
                    if (prev !== undefined && prev !== i) {
                        pSlot.classList.add("hop");
                        setTimeout(() => pSlot.classList.remove("hop"), 250);
                    }
                    appState.lastPointerIndices[pName] = i;
                }
            }
        }
        ptrLayer.appendChild(pSlot);
    }

    let elementsLayer = document.createElement("div");
    elementsLayer.className = "elements-layer";

    stage.appendChild(ptrLayer);
    stage.appendChild(elementsLayer);
    stage.appendChild(gridFrame);
    stage.appendChild(indicesRow);

    viewport.appendChild(stage);
    visualContainer.appendChild(viewport);

    validArray.forEach((val, i) => {
        let card = document.createElement("div");
        card.className = "array-card";
        card.innerText = val;
        card.id = `card-${i}`;
        
        card.style.opacity = "0";
        card.style.transform = `translateX(${i * SLOT_WIDTH}px) scale(0.6)`;
        card.style.transition = "transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1), opacity 0.3s ease";

        let actIndices = state.active_indices || state.highlight || [];
        if (actIndices && actIndices.includes(i)) {
            card.style.background = "#fcefb4";
        }
        elementsLayer.appendChild(card);

        setTimeout(() => {
            requestAnimationFrame(() => {
                card.style.opacity = "1";
                card.style.transform = `translateX(${i * SLOT_WIDTH}px) scale(1)`;
            });
        }, i * 160);
    });
}
