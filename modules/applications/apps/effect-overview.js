export default class EffectOverviewDSK {
    static windowMs = 3000

    static errors = {
        gm: "dsk.EFFECTOVERVIEW.gmOnly"
    }

    static coreName(name) {
        return String(name || "").split(" - ")[0].trim()
    }

    static parts(flags = {}) {
        const max = Number(flags.max)
        const cap = Number.isFinite(max) ? max : 8
        const hasParts = flags.manual != null || flags.auto != null
        const manual = hasParts ? Math.max(0, Number(flags.manual) || 0) : Math.max(0, Number(flags.value) || 0)
        const auto = hasParts ? Math.max(0, Number(flags.auto) || 0) : 0
        return { cap, manual, auto }
    }

    static step(flags, delta) {
        const { cap, manual, auto } = this.parts(flags)
        let nextManual = manual
        let nextAuto = auto
        const change = Math.trunc(Number(delta) || 0)
        if (change > 0) nextManual += change
        else {
            let drop = -change
            const fromManual = Math.min(nextManual, drop)
            nextManual -= fromManual
            drop -= fromManual
            nextAuto = Math.max(0, nextAuto - drop)
        }
        nextManual = Math.max(0, Math.min(cap, nextManual))
        nextAuto = Math.max(0, Math.min(cap, nextAuto))
        return {
            manual: nextManual,
            auto: nextAuto,
            value: Math.max(0, Math.min(cap, nextManual + nextAuto))
        }
    }

    static arrange(raw = [], windowMs = this.windowMs) {
        const groups = []
        for (const item of raw) {
            const core = this.coreName(item.name)
            let group = groups.find(entry =>
                entry.core === core &&
                entry.hidden === item.hidden &&
                Math.abs(entry.baseTime - item.createdTime) <= windowMs
            )
            if (!group) {
                group = {
                    id: `group-${groups.length + 1}`,
                    core,
                    hidden: Boolean(item.hidden),
                    baseTime: item.createdTime || 0,
                    items: []
                }
                groups.push(group)
            }
            group.items.push(item)
        }
        for (const group of groups) {
            const size = group.items.length
            for (const item of group.items) {
                item.groupId = size > 1 ? group.id : ""
                item.groupSize = size
            }
        }
        const tokens = new Map()
        for (const item of raw) {
            if (!tokens.has(item.tokenId)) {
                tokens.set(item.tokenId, {
                    tokenId: item.tokenId,
                    actorId: item.actorId,
                    actorName: item.actorName,
                    actorImg: item.actorImg,
                    effects: [],
                    hidden: []
                })
            }
            const bucket = tokens.get(item.tokenId)
            ;(item.hidden ? bucket.hidden : bucket.effects).push(item)
        }
        return { tokens: [...tokens.values()], groups }
    }
}
