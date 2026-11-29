export function outsideDirection(panelRect, innerWidth) {
    const right = innerWidth - panelRect.right;
    return right >= panelRect.left ? "RIGHT" : "LEFT";
}

/** Point on the outer edge of the sheet, level with the hovered row. */
export function outsideAnchor(panelRect, rowRect, direction) {
    const top = rowRect.top + (rowRect.height / 2);
    const left = direction === "RIGHT" ? panelRect.right : panelRect.left;
    return { left, top };
}
