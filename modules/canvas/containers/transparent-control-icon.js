export class TransparentControlIcon extends foundry.canvas.containers.ControlIcon {
    /** @override */
    _refresh() {
        super._refresh();
        // v14 draws the white background and border in _refresh(), not draw()
        this.bg.clear();
        this.border.clear();
    }
}
