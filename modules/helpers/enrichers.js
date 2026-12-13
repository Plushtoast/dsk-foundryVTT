import DSK from "../config/config-dsk.js"
const { renderTemplate } = foundry.applications.handlebars;

export function setEnrichers() {
    const rolls = { "Rq": "roll", "Ch": "CH" }
    const icons = { "Rq": "dice", "Ch": "dice" }
    const titles = { "Rq": "", "Ch": "" }

    if (!DSK.statusRegex) {
        let effects = DSK.statusEffects.map(x => _loc(x.name).toLowerCase())
        let keywords = ["dsk.status", "dsk.condition", "dsk.level", "dsk.levels"].map(x => _loc(x)).join("|")
        DSK.statusRegex = {
            effects: effects,
            regex: new RegExp(`(${keywords}) (${effects.join('|')})`, 'gi')
        }
    }

    CONFIG.TextEditor.enrichers.push(
        {
            pattern: /@(Rq|Ch)\[([^\]]+)\]/g,
            enricher: (match) => {
                const type = match[1]
                const inner = match[2].trim()
                const modMatch = inner.match(/^(.*?)(?:\s+([+-]?\d+))?$/)
                const skill = (modMatch?.[1] || inner).trim()
                const hasMod = Boolean(modMatch?.[2])
                const mod = hasMod ? Number(modMatch[2]) : 0
                const safeSkill = foundry.utils.escapeHTML(skill)
                const modLabel = hasMod ? ` ${mod}` : ""
                return $(`<a class="roll-button request-${rolls[type]}" data-modifier="${mod}" data-name="${safeSkill}"><em class="fas fa-${icons[type]}"></em>${titles[type]}${safeSkill}${modLabel}</a>`)[0]
            }
        },
        {
            pattern: DSK.statusRegex.regex,
            enricher: (match, options) => {
                return $(conditionsMatcher(match))[0]
            }
        },
        {
            pattern: /@Info\[[a-zA-zöüäÖÜÄ&; -\.0-9]+\]/g,
            enricher: async(match, options) => {
                let uuid = match[0].match(/(?:\[)(.*?)(?=\])/)[0].slice(1)
                const item = await fromUuid(uuid)
                if(!item || item.type != "information") return $('<a class="content-link broken"><i class="fas fa-unlink"></i>info</a>')[0]
                if(!game.user.isGM) {
                    const templ = await renderTemplate("systems/dsk/templates/items/infopreview-player.hbs", {
                        uuid,
                        name: item.name,
                        skill: item.system.skill,
                        modifier: item.system.modifier
                    })
                    return $(templ)[0]
                }

                const templ = await renderTemplate("systems/dsk/templates/items/infopreview.hbs", { item })
                return $(templ)[0]
            }
        },
        {
            pattern: /@PostChat\[(.*?)\]/g,
            enricher: async(match, options) => {
                const content = match[1]
                return $(`<div class="row-section wrap maskfield postChatSection"><div class="col ninety"></div><div class="col ten center postContentChat" data-tooltip="dsk.SHEET.PostItem"><em class="far fa-comment-dots"></em></div><div class="col postChatContent">${content}</div></div>`)[0]
            }
        })
}

export function conditionsMatcher(match){
    const str = match[0]
    let parts = str.split(" ")
    const elem = parts.shift()
    parts = parts.join(" ")
    const cond = DSK.statusEffects[DSK.statusRegex.effects.indexOf(parts.toLowerCase())]
    return `<span>${elem} <a class="chatButton chat-condition" data-id="${cond.id}"><img src="${cond.img}"/>${parts}</a></span>`
}
