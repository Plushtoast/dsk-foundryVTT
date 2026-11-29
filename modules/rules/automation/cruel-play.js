export default class CruelPlayDSK {
    static floor = 5

    static allowed(targetLeP, casterLeP) {
        return Number(targetLeP) < Number(casterLeP)
    }

    static formula(qs) {
        return `2d6+${Math.max(0, Math.floor(Number(qs) || 0)) * 2}`
    }

    static dealt(current, rolled) {
        const room = Math.max(0, Math.floor(Number(current) || 0) - this.floor)
        return Math.min(room, Math.max(0, Math.floor(Number(rolled) || 0)))
    }
}
