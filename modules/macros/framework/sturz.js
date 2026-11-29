export default class SturzDSK {
    static perQuality = 2
    static diceSteps = 2
    static perQualityDamage = 3
    static controlledJump = 3
    static groundLimit = 4

    static reduction(qs) {
        return this.perQuality * Math.max(0, Math.floor(Number(qs) || 0))
    }

    static reduce(distance, qs) {
        return Math.max(0, Number(distance) - this.reduction(qs))
    }

    static heightReduction(actor) {
        return Math.max(0, Math.floor(Number(actor?.system?.fallingHeightReduction) || 0))
    }

    static effectiveHeight(height, reduction = 0) {
        return Math.max(0, Math.floor(Number(height) || 0) - Math.max(0, Math.floor(Number(reduction) || 0)))
    }

    static dice(height) {
        return Math.floor(Math.max(0, Math.floor(Number(height) || 0)) / this.diceSteps)
    }

    static ground(value) {
        return Math.max(-this.groundLimit, Math.min(this.groundLimit, Math.round(Number(value) || 0)))
    }

    static parts({ height = 0, reduction = 0, ground = 0, quality = 0, controlled = false } = {}) {
        const effective = this.effectiveHeight(height, reduction)
        return {
            effective,
            dice: this.dice(effective),
            ground: this.ground(ground),
            skill: Math.max(0, Math.floor(Number(quality) || 0)) * this.perQualityDamage,
            jump: controlled ? this.controlledJump : 0
        }
    }

    static total(rolled, parts) {
        return Math.max(0, (Number(rolled) || 0) + parts.ground - parts.skill - parts.jump)
    }
}
