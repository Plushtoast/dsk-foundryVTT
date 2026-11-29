export default class BloodHealDSK {
    static formula(qs) {
        return `2d6+${Math.max(0, Math.round((Number(qs) || 0) / 2))}`
    }

    static gained(current, max, rolled) {
        const room = Math.max(0, Math.floor(Number(max) || 0) - Math.floor(Number(current) || 0))
        return Math.min(room, Math.max(0, Math.floor(Number(rolled) || 0)))
    }
}
