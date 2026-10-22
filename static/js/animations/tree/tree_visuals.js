import { appState } from '../../state.js';
import { renderIntermediateVars } from '../../hud_helpers.js';

export function renderTreeVisuals(state, visualContainer) {
    // SAFEGUARD 1: Prevent crash if state or container is missing
    if (!visualContainer || !state) return;

    // 1. Clear previous visuals
    visualContainer.innerHTML = "";
    let size = state.size !== undefined && state.size !== null ? Number(state.size) : 0;

    // 2. Setup the Top Bar (HUD) - Same as Linked List & Array
    let intermediateVarsEl = renderIntermediateVars(state.local_vars);
    let topWrap = document.createElement("div");
    topWrap.className = "tree-hud-wrapper";
    topWrap.style.width = "100%";
    topWrap.style.display = "flex";
    topWrap.style.justifyContent = "space-between";
    
    let statsBox = document.createElement("div");
    statsBox.innerHTML = `<strong>Nodes:</strong> ${size}`;
    topWrap.appendChild(statsBox);

    if (intermediateVarsEl) {
        topWrap.appendChild(intermediateVarsEl);
    }
    visualContainer.appendChild(topWrap);

    // 3. Setup the D3 SVG Canvas (Directly adapted from Linked List code)
    // We use a taller height (600) because trees grow downward
    let svg = d3.select(visualContainer)
                .append("svg")
                .attr("width", "100%")
                .attr("height", 600);

    let actIndices = state.active_indices || state.highlight || [];

    // Arrays to hold our computed layout
    let nodesData = [];
    let linksData = [];

    // 4. Recursive Layout Function to calculate all X, Y coordinates and connections
    function computeLayout(node, x, y, spacing, parentNode = null) {
        if (!node) return;

        // Save current node's exact position
        let currentData = { val: node.val, x: x, y: y };
        nodesData.push(currentData);

        // If there is a parent, create a line (edge) connecting them
        if (parentNode) {
            linksData.push({ source: parentNode, target: currentData });
        }

        // Prevent nodes from squishing together as we go deeper
        let nextSpacing = Math.max(spacing / 1.5, 40);

        // Recursively calculate left and right children
        if (node.left) computeLayout(node.left, x - spacing, y + 80, nextSpacing, currentData);
        if (node.right) computeLayout(node.right, x + spacing, y + 80, nextSpacing, currentData);
    }

    // 5. Build the tree data mapping
    if (state.root) {
        let startX = visualContainer.offsetWidth / 2 || 400; // Center of screen
        computeLayout(state.root, startX, 50, 160);
    }

    // 6. Draw the Lines (Edges) FIRST so they sit behind the circles
    svg.selectAll(".tree-link")
       .data(linksData)
       .enter()
       .append("line")
       .attr("class", "tree-link")
       .attr("x1", d => d.source.x)
       .attr("y1", d => d.source.y)
       .attr("x2", d => d.target.x)
       .attr("y2", d => d.target.y)
       .attr("stroke", "var(--gold, #d4af37)") // Fallback color added
       .attr("stroke-width", 2);

    // 7. Draw the Nodes (Groups containing a circle and text)
    let nodeGroups = svg.selectAll(".tree-node")
       .data(nodesData)
       .enter()
       .append("g")
       .attr("class", "tree-node")
       // Move the whole group to the computed X and Y
       .attr("transform", d => `translate(${d.x}, ${d.y})`);

    // Draw the circle
    nodeGroups.append("circle")
       .attr("r", 20)
       // Highlight node if AI backend targets it
       .attr("fill", d => actIndices.includes(d.val) ? "#fcefb4" : "#ffffff")
       .attr("stroke", "#30363d")
       .attr("stroke-width", 2);

    // Draw the text (value) inside the circle
    nodeGroups.append("text")
       .attr("text-anchor", "middle")
       .attr("dy", 5) // Vertically center the text
       .attr("fill", "var(--ink, #000)")
       .attr("font-weight", "bold")
       .attr("font-size", "14px")
       .text(d => d.val);
}