// Kolekcja odznak, drabina poziomów, łupy i pokonane bossy.
import { GET } from '../api.js';
import { fmtDate, h, tone } from '../util.js';

export async function render(root, params, opts = {}) {
  const b = await GET('/api/badges');
  const L = b.level;
  const got = b.badges.filter((x) => x.unlocked).length;
  root.append(h(opts.embedded ? 'h2' : 'h1', { class: opts.embedded ? 'view-title sec-title' : 'view-title' }, 'Odznaki i poziomy', h('span', { class: 'sub' }, `${got}/${b.badges.length} odblokowanych`)),
    h('div', { class: 'card' },
      h('div', { class: 'row' }, h('div', { style: { fontFamily: 'var(--mono)', fontSize: '2rem', color: 'var(--accent-text)' } }, `Lv ${L.level}`),
        h('div', { style: { flex: 1 } }, h('div', { style: { fontWeight: 800, fontSize: '1.15rem' } }, L.title),
          h('div', { class: 'pill-progress', style: { '--c': 'var(--accent)', margin: '.3rem 0' } }, h('div', { style: { width: `${Math.round(L.progress * 100)}%` } })),
          h('div', { class: 'tiny muted' }, `${L.xp} XP · ${L.level_xp}/${L.level_span} do poziomu ${L.level + 1}`))),
      h('div', { class: 'ladder', style: { marginTop: '1rem' } }, b.ladder.map((r) => h('div', { class: `rung ${L.level >= r.level ? 'on' : ''}` }, h('b', {}, r.title), `od poziomu ${r.level}`, h('div', { class: 'tiny muted' }, `${r.xp} XP`))))),
    h('h2', { style: { fontSize: '1rem', margin: '1.5rem 0 .8rem' } }, 'Kolekcja odznak'),
    h('div', { class: 'badges' }, b.badges.map((x) => h('div', { class: `badge ${x.unlocked ? 'got' : 'locked'}`, title: x.unlocked ? `Zdobyta ${fmtDate(x.unlocked)}` : 'Zablokowana' },
      h('span', { class: 'i' }, x.unlocked ? x.icon : '🔒'), h('div', { class: 'n' }, x.name), h('div', { class: 'd' }, x.desc),
      x.unlocked ? h('div', { class: 'tiny', style: { color: 'var(--yellow)', marginTop: '.3rem' } }, fmtDate(x.unlocked)) : null))),
    h('div', { class: 'grid cols-2', style: { marginTop: '1.5rem' } },
      h('div', { class: 'card' }, h('h3', {}, '⚔️ Bossy etapów'),
        b.bosses.map((x) => h('div', { class: 'row', style: { margin: '.3rem 0' } }, h('span', { class: 'chip', style: { '--c': tone(x.color) } }, `ETAP ${x.num}`), h('span', { style: { flex: 1 } }, x.boss),
          x.defeated ? h('span', { style: { color: 'var(--green)' } }, `💀 pokonany ${fmtDate(x.defeated)}`) : h('span', { class: 'muted small' }, 'żyje')))),
      h('div', { class: 'card' }, h('h3', {}, `🎁 Łupy (${b.loot.length})`),
        b.loot.length ? h('div', { class: 'loot-list' }, b.loot.map((l) => h('span', { class: `chip r-${l.rarity}`, title: `${l.rarity} · ${fmtDate(l.ts, true)}` }, `${l.name} +${l.xp}`)))
          : h('div', { class: 'muted small' }, 'Odhaczaj kroki — co piąty (średnio) wypada łup z bonusowym XP.'))));
}
