import { appState } from './state.js';
import { renderVisuals } from './visual_router.js';

export function playStep(turnId, index, seekPercent = 0) {
    let turnData = appState.turnsHistory[turnId];
    if (!turnData) return;

    if (index >= turnData.steps.length) {
        document.getElementById("play-pause-btn").innerText = "▶";
        appState.isPlaying = false;
        let liveBox = document.getElementById(`live-step-box-${turnId}`);
        if (liveBox) liveBox.style.display = "none";
        let archive = document.getElementById(`all-steps-archive-${turnId}`);
        if (archive) {
            archive.style.display = "flex";
            archive.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
    }

    let liveBox = document.getElementById(`live-step-box-${turnId}`);
    if (liveBox) liveBox.style.display = "flex";

    appState.currentStepIndex = index;
    renderVisuals(turnId, index);
    if (appState.currentAudio) appState.currentAudio.pause();
    
    let step = turnData.steps[index];
    let explanationText = step.explanation || step.desc || step.text || step.narration || "";
    let audioUrl = "http://localhost:8000/audio?text=" + encodeURIComponent(explanationText);
    appState.currentAudio = new Audio(audioUrl);
    
    appState.currentAudio.addEventListener("timeupdate", function() {
        if (appState.currentAudio.duration && appState.isPlaying) {
            let progress = appState.currentAudio.currentTime / appState.currentAudio.duration;
            let sliderVal = (index + progress) * 1000;
            document.getElementById("step-scrubber").value = sliderVal;
        }
    });

    appState.currentAudio.addEventListener("loadedmetadata", function() {
        if (seekPercent > 0 && isFinite(appState.currentAudio.duration)) {
            appState.currentAudio.currentTime = appState.currentAudio.duration * seekPercent;
        }
        if (appState.isPlaying) appState.currentAudio.play().catch(e => console.log("Audio error:", e));
    });
    
    appState.currentAudio.onended = function() { playStep(turnId, index + 1); };
}

export function jumpToTurnStep(turnId, idx) {
    appState.activeTurnId = turnId;
    let turnData = appState.turnsHistory[turnId];
    if (!turnData) return;
    document.getElementById("step-scrubber").max = turnData.steps.length * 1000;
    appState.isPlaying = true;
    document.getElementById("play-pause-btn").innerText = "⏸";
    playStep(turnId, idx);
}

export function togglePlayPause() {
    let btn = document.getElementById("play-pause-btn");
    if (appState.isPlaying) {
        appState.isPlaying = false;
        btn.innerText = "▶";
        if (appState.currentAudio) appState.currentAudio.pause();
    } else {
        appState.isPlaying = true;
        btn.innerText = "⏸";
        if (appState.currentAudio) appState.currentAudio.play().catch(e => console.log(e));
        else playStep(appState.activeTurnId, appState.currentStepIndex);
    }
}

export function onScrubberDrag(val) {
    let turnData = appState.turnsHistory[appState.activeTurnId];
    if (!turnData) return;
    if (appState.currentAudio) appState.currentAudio.pause();
    appState.isPlaying = false;
    document.getElementById("play-pause-btn").innerText = "▶";
    let exactStep = Math.floor(val / 1000);
    if (exactStep < turnData.steps.length) {
        appState.currentStepIndex = exactStep;
        renderVisuals(appState.activeTurnId, appState.currentStepIndex);
    }
}

export function onScrubberRelease(val) {
    let turnData = appState.turnsHistory[appState.activeTurnId];
    if (!turnData) return;
    let targetStep = Math.floor(val / 1000);
    let progressInStep = (val % 1000) / 1000; 
    if (targetStep < turnData.steps.length) {
        appState.isPlaying = true;
        document.getElementById("play-pause-btn").innerText = "⏸";
        playStep(appState.activeTurnId, targetStep, progressInStep); 
    }
}
