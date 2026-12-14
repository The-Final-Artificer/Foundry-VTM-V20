// Characters hold their own copy of every discipline and path, so a fix to a
// cost, pool or difficulty in the compendium never reaches the ones made
// before it. This compares each copy with the compendium and updates it.

const FIELDS = ['primary', 'secondary', 'difficulty', 'cost'];

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const same = (a, b) => String(a ?? '') === String(b ?? '');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

async function compendiumData() {
  const out = new Map();
  for (const name of ['disciplines', 'paths']) {
    const pack = game.packs.get(`vtm-v20.${name}`);
    if (!pack) continue;
    for (const doc of await pack.getDocuments()) {
      out.set(`${doc.type}:${doc.name.toLowerCase()}`, doc.toObject().system);
    }
  }
  return out;
}

const short = k => (k ? k.split('.').pop() : '');
const poolText = p => [short(p.primary), short(p.secondary)].filter(Boolean).join(' + ') || 'none';

// The differences between an owned power and the compendium's, in words
function powerNotes(mine, now) {
  const bits = [];
  if (!same(mine.cost, now.cost)) bits.push(`cost ${mine.cost || 'none'} to ${now.cost || 'none'}`);
  if (!same(mine.difficulty, now.difficulty)) bits.push(`difficulty ${mine.difficulty} to ${now.difficulty}`);
  if (!same(mine.primary, now.primary) || !same(mine.secondary, now.secondary)) {
    bits.push(`pool ${poolText(mine)} to ${poolText(now)}`);
  }
  return bits;
}

// What bringing one owned item up to date would change: the updates for the
// numbers and, kept apart, the updates for the texts
function planFor(item, src) {
  const mineSys = item.toObject().system;
  const numbers = {}, texts = {}, notes = [];
  let textCount = 0;

  for (const [key, now] of Object.entries(src.powers || {})) {
    const mine = mineSys.powers?.[key];
    // a different power in the slot is somebody's own doing: leave it be
    if (!mine || mine.name !== now.name) continue;
    const bits = powerNotes(mine, now);
    if (bits.length) {
      notes.push(`${now.name}: ${bits.join(', ')}`);
      for (const f of FIELDS) if (!same(mine[f], now[f])) numbers[`system.powers.${key}.${f}`] = now[f];
    }
    if (!same(mine.desc, now.desc)) {
      texts[`system.powers.${key}.desc`] = now.desc;
      textCount++;
    }
  }
  if (src.description && !same(mineSys.description, src.description)) {
    texts['system.description'] = src.description;
    textCount++;
  }

  // Elder powers sit in an array, so they go back as one whole list
  if (src.elderPowers?.length) {
    const list = (mineSys.elderPowers || []).map(p => ({ ...p }));
    const listWithText = list.map(p => ({ ...p }));
    let changed = 0, added = 0, elderTexts = 0;
    for (const now of src.elderPowers) {
      const i = list.findIndex(p => (p.name || '').toLowerCase() === now.name.toLowerCase());
      if (i < 0) {
        list.push({ ...now, known: false });
        listWithText.push({ ...now, known: false });
        added++;
        continue;
      }
      const bits = powerNotes(list[i], now);
      if (bits.length) {
        notes.push(`${now.name}: ${bits.join(', ')}`);
        for (const f of FIELDS) list[i][f] = listWithText[i][f] = now[f];
        changed++;
      }
      if (!same(listWithText[i].desc, now.desc)) {
        listWithText[i].desc = now.desc;
        elderTexts++;
      }
    }
    if (added) notes.push(`${plural(added, 'elder power')} added to the list, not learned`);
    if (changed || added) numbers['system.elderPowers'] = list;
    if (elderTexts) {
      texts['system.elderPowers'] = listWithText;
      textCount += elderTexts;
    }
  }

  return { numbers, texts, notes, textCount };
}

async function findOutdated() {
  const source = await compendiumData();
  const rows = [];
  for (const actor of game.actors) {
    for (const item of actor.items) {
      if (item.type !== 'discipline' && item.type !== 'path') continue;
      const src = source.get(`${item.type}:${item.name.toLowerCase()}`);
      if (!src) continue;
      const plan = planFor(item, src);
      if (plan.notes.length || plan.textCount) rows.push({ actor, item, ...plan });
    }
  }
  return rows.sort((a, b) => a.actor.name.localeCompare(b.actor.name) || a.item.name.localeCompare(b.item.name));
}

function rowHtml(r, i) {
  const textOnly = !r.notes.length;
  const lines = r.notes.map(n => `<div>${esc(n)}</div>`).join('');
  const textNote = r.textCount ? `<div class="dr-text-note" style="display:none;">${plural(r.textCount, 'text')} replaced</div>` : '';
  return `
    <label class="dr-row" data-i="${i}" ${textOnly ? 'data-text-only="1" style="display:none;"' : ''}>
      <input type="checkbox" checked />
      <span><b>${esc(r.actor.name)}</b>: ${esc(r.item.name)}
        <small style="display:block;color:#aaa;line-height:1.4;">${lines}${textNote}</small></span>
    </label>`;
}

export async function refreshDisciplines() {
  if (!game.user.isGM) return;
  const rows = await findOutdated();
  if (!rows.length) {
    ui.notifications.info('Every discipline on every character already matches the compendium.');
    return;
  }

  const numberRows = rows.filter(r => r.notes.length).length;
  const content = `
    <div class="disc-refresh">
      <p style="margin:4px 0 8px;">${numberRows
        ? `${plural(numberRows, 'discipline')} on your characters differ from the compendium. Untick any you changed on purpose.`
        : 'All costs, pools and difficulties are current. Only texts differ.'}</p>
      <label style="display:flex;gap:6px;align-items:center;margin-bottom:8px;">
        <input type="checkbox" class="dr-with-text" />
        Also replace the descriptions (this overwrites texts edited on a character)
      </label>
      <div class="dr-list" style="max-height:420px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
        ${rows.map(rowHtml).join('')}
      </div>
    </div>`;

  const picked = await new Promise(resolve => {
    new Dialog({
      title: 'Refresh Character Disciplines',
      content,
      buttons: {
        go: {
          icon: '<i class="fas fa-sync"></i>', label: 'Refresh',
          callback: dlg => {
            const el = dlg[0];
            const withText = el.querySelector('.dr-with-text').checked;
            const chosen = Array.from(el.querySelectorAll('.dr-row'))
              .filter(row => row.querySelector('input').checked && (withText || !row.dataset.textOnly))
              .map(row => rows[Number(row.dataset.i)]);
            resolve({ chosen, withText });
          },
        },
        cancel: { icon: '<i class="fas fa-times"></i>', label: 'Cancel', callback: () => resolve(null) },
      },
      default: 'go',
      render: dlg => {
        // items that differ only in text come into play with the checkbox
        const el = dlg[0];
        const box = el.querySelector('.dr-with-text');
        box.addEventListener('change', () => {
          el.querySelectorAll('.dr-row[data-text-only]').forEach(r => { r.style.display = box.checked ? '' : 'none'; });
          el.querySelectorAll('.dr-text-note').forEach(n => { n.style.display = box.checked ? '' : 'none'; });
        });
      },
      close: () => resolve(null),
    }, { classes: ['vtm-v20', 'dialog'], width: 520 }).render(true);
  });
  if (!picked?.chosen.length) return;

  const byActor = new Map();
  for (const r of picked.chosen) {
    const update = { _id: r.item.id, ...r.numbers, ...(picked.withText ? r.texts : {}) };
    if (!byActor.has(r.actor)) byActor.set(r.actor, []);
    byActor.get(r.actor).push(update);
  }
  for (const [actor, updates] of byActor) await actor.updateEmbeddedDocuments('Item', updates);
  ui.notifications.info(`Refreshed ${plural(picked.chosen.length, 'discipline')} on ${plural(byActor.size, 'character')}.`);
}

// The settings window wants an application class to open. This one skips the
// window and goes straight to the dialog.
export class DisciplineRefreshMenu extends foundry.applications.api.ApplicationV2 {
  async render() {
    await refreshDisciplines();
    return this;
  }
}
