export function makeDialogContentScrollable(dialog) {
    const form = dialog?.element?.querySelector("form");
    const content = form?.querySelector(".dialog-content");
    if (!form || !content) return;
    // Set both axes. overflow-y alone turns a visible overflow-x into auto and shows a horizontal bar.
    form.style.overflow = "hidden";
    content.classList.add("scrollable");
    content.style.overflowX = "hidden";
    content.style.minWidth = "0";
}
