import { renderIntermediateVars } from '../../hud_helpers.js';

export function renderLinkedListVisuals(state, visualContainer) {
    let intermediateVarsEl = renderIntermediateVars(state.local_vars);
    if (intermediateVarsEl) {
        let topWrap = document.createElement("div");
        topWrap.style.width = "100%";
        topWrap.style.display = "flex";
        topWrap.style.justifyContent = "flex-end";
        topWrap.appendChild(intermediateVarsEl);
        visualContainer.appendChild(topWrap);
    }

    let svg = d3.select("#visual-container")
                .append("svg")
                .attr("width", "100%")
                .attr("height", 240);

    let defs = svg.append("defs");
    defs.append("marker")
       .attr("id", "arrowhead")
       .attr("viewBox", "0 -5 10 10")
       .attr("refX", 8)
       .attr("refY", 0)
       .attr("markerWidth", 6)
       .attr("markerHeight", 6)
       .attr("orient", "auto")
       .append("path")
       .attr("d", "M0,-5L10,0L0,5")
       .attr("fill", "var(--gold)");

    let nodeMap = {};
    let mainStartX = 55, spacingX = 135;
    let mainY = 95, floatingY = 195;
    let mainIdx = 0, floatIdx = 0;

    state.nodes.forEach(node => {
        let isFloating = node.row === "floating";
        let x = isFloating ? (mainStartX + floatIdx * spacingX + 45) : (mainStartX + mainIdx * spacingX);
        let y = isFloating ? floatingY : mainY;
        if (isFloating) floatIdx++; else mainIdx++;

        nodeMap[node.id] = { x, y, ...node };
        let g = svg.append("g");

        if (node.address) {
            g.append("text")
             .attr("x", x - 40)
             .attr("y", y - 28)
             .attr("fill", "var(--muted)")
             .attr("font-size", "10px")
             .attr("font-family", "monospace")
             .text(node.address);
        }

        g.append("rect")
         .attr("x", x - 40)
         .attr("y", y - 22)
         .attr("width", 50)
         .attr("height", 44)
         .attr("rx", 6)
         .attr("fill", node.state === "new" ? "#ffeef0" : (node.state === "active" ? "#fcefb4" : "#ffffff"))
         .attr("stroke", node.state === "new" ? "#f85149" : "#30363d")
         .attr("stroke-width", 2);

        g.append("text")
         .attr("x", x - 15)
         .attr("y", y + 5)
         .attr("text-anchor", "middle")
         .attr("fill", "var(--ink)")
         .attr("font-weight", "bold")
         .attr("font-size", "14px")
         .text(node.val);

        g.append("rect")
         .attr("x", x + 10)
         .attr("y", y - 22)
         .attr("width", 30)
         .attr("height", 44)
         .attr("rx", 6)
         .attr("fill", "#f5eee2")
         .attr("stroke", "#30363d")
         .attr("stroke-width", 2);

        g.append("circle")
         .attr("cx", x + 25)
         .attr("cy", y)
         .attr("r", 4)
         .attr("fill", "var(--plum)");
    });

    if (state.links) {
        state.links.forEach(link => {
            let source = nodeMap[link.from];
            let target = nodeMap[link.to];
            if (source && target) {
                let path = d3.path();
                path.moveTo(source.x + 25, source.y);
                path.lineTo(target.x - 42, target.y);
                svg.append("path")
                   .attr("d", path.toString())
                   .attr("fill", "none")
                   .attr("stroke", "var(--gold)")
                   .attr("stroke-width", 2)
                   .attr("marker-end", "url(#arrowhead)");
            }
        });
    }
}
