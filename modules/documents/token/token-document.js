export class DSKTokenDocument extends TokenDocument {
    _inferMovementAction() {
        if (this.hasStatusEffect("prone")) return "crawl";
        return super._inferMovementAction();
    }
}
