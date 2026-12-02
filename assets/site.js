/* OncoAI Live — shared code for every page */
window.OA = (() => {
const CONFIG = {
  authors: [{ name: 'Sasha Benichou', aff: [1] }, { name: 'Jean-Emmanuel Bibault', aff: [1] }],
  affiliations: ['Radiation Oncology Department, Georges Pompidou European Hospital, Assistance Publique – Hôpitaux de Paris, Paris Descartes University, Paris Sorbonne Cité, Paris, France'],
  short: 'Benichou S, Bibault JE',
  site: 'https://sashabenichou8-coder.github.io/OncoAI-live-meta-analysis/',
  contact: ''
};
const authorLine = (html = true) => CONFIG.authors.map(a => html ? `${esc(a.name)}<sup>${a.aff.join(',')}</sup>` : a.name).join(', ');
const DOMAINS = [
  ['precancerous colorectal lesions (colonoscopy)', 'Precancer: colonoscopy', '--d0', 'colonoscopy'],
  ['screening and early detection', 'Cancer screening', '--d1', 'screening'],
  ['diagnosis and staging', 'Diagnosis & staging', '--d2', 'diagnosis'],
  ['radiotherapy', 'Radiotherapy', '--d3', 'radiotherapy'],
  ['systemic therapy and decision support', 'Treatment decisions & procedures', '--d4', 'systemic'],
  ['supportive care and follow-up', 'Supportive care & follow-up', '--d5', 'supportive'],
  ['ai scribes and ambient documentation', 'Ambient AI & AI scribes', '--d6', 'scribes'],
];
const ALL_DOMAINS = DOMAINS.slice();
/* Site views: one switch in the header filters every page */
const VIEWS = {
  all: { label: 'All evidence', short: 'All', keys: ALL_DOMAINS.map(d => d[0]), col: '--lav',
    what: 'AI in cancer care, colonoscopy and ambient AI scribes' },
  cancer: { label: 'Cancer care', short: 'Cancer', keys: ALL_DOMAINS.slice(1, 6).map(d => d[0]), col: '--d3',
    what: 'AI in cancer care, excluding colonoscopy and AI scribes' },
  colonoscopy: { label: 'Colonoscopy', short: 'Colonoscopy', keys: [ALL_DOMAINS[0][0]], col: '--d0',
    what: 'AI during colonoscopy for precancerous colorectal lesions' },
  ambient: { label: 'Ambient AI', short: 'Ambient AI', keys: [ALL_DOMAINS[6][0]], col: '--d6',
    what: 'ambient AI scribes and AI-drafted clinical documentation, across all of medicine' }
};
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const VIEW = (() => { const q = new URLSearchParams(location.search).get('view'); const v = q || store.get('oa-view'); return VIEWS[v] ? v : 'all'; })();
store.set('oa-view', VIEW);
DOMAINS.splice(0, DOMAINS.length, ...ALL_DOMAINS.filter(d => VIEWS[VIEW].keys.includes(d[0])));
const vurl = (u, v = VIEW) => { const [p, h] = u.split('#'); return p + (v === 'all' ? '' : (p.includes('?') ? '&' : '?') + 'view=' + v) + (h ? '#' + h : ''); };
const inView = dom => VIEWS[VIEW].keys.includes(dom);
const DLABEL = Object.fromEntries(ALL_DOMAINS.map(d => [d[0], d[1]]));
const DCOL = Object.fromEntries(ALL_DOMAINS.map(d => [d[0], `var(${d[2]})`]));
const BYSLUG = Object.fromEntries(ALL_DOMAINS.map(d => [d[3], d]));
const ENDPOINTS = { PFI: 'Burnout: work exhaustion (PFI, mean difference)', DET: 'Detection rate (RR)', RECALL: 'Recall / false positives (RR)', OS: 'Overall survival (HR)', ACU: 'Acute care use (RR)' };
const FACTORS = { AI_type: 'AI type', AI_role: 'Role of AI', Regulatory_cleared: 'Regulatory clearance', Tumortype: 'Tumour type', Publication_period: 'Publication period', Randomization_unit: 'Randomization unit', Blinding: 'Blinding', RoB2_overall: 'Risk of bias (RoB 2)', Centers: 'Centres', Region: 'Region', Sample_over_1000: 'Sample size > 1000', Publication_type: 'Publication type', Industry_funded: 'Industry funding', CONSORT_AI: 'CONSORT-AI reporting' };
const SWIM = { ai: ['Favours AI', 'var(--mint)'], none: ['No significant difference', 'var(--d1)'], mixed: ['Mixed', 'var(--d4)'], unclear: ['Unclear', 'var(--faint)'], flag: ['Not eligible (to exclude)', 'var(--coral)'] };
const PAGES = [['index.html', 'Overview'], ['trials.html', 'Trials'], ['meta-analysis.html', 'Meta-analysis'], ['synthesis.html', 'Synthesis'], ['category.html', 'Categories'], ['methods.html', 'Methods'], ['about.html', 'About']];
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => typeof n === 'number' ? n.toLocaleString('en-US') : '—';
const f2 = x => x.toFixed(2);
const pfmt = p => p == null ? '—' : p < 0.001 ? '< 0.001' : '= ' + (p < 0.01 ? p.toFixed(3) : p.toFixed(2));
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const fmtDate = iso => { const d = new Date(iso + 'T00:00:00Z'); return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
const _cache = {};
const get = p => _cache[p] || (_cache[p] = (async () => { try { const r = await fetch(p, { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; } })());
const fill = (sel, pairs) => { const v = sel.value; sel.innerHTML = pairs.map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join(''); if (pairs.some(p => p[0] === v)) sel.value = v; };

function chrome(current) {
  const h = document.createElement('header'); h.className = 'site';
  h.innerHTML = `<div class="wrap"><div class="bar glass"><a class="brand" href="index.html"><span class="pulse"></span>OncoAI Live</a><nav>${PAGES.map(([u, l]) => `<a href="${vurl(u)}"${u === current ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav></div>
  <div class="lens" role="group" aria-label="View">${Object.entries(VIEWS).map(([k, v]) => `<a href="#" data-v="${k}" style="--vc:var(${v.col})"${k === VIEW ? ' aria-current="true"' : ''}><span class="dot"></span>${v.short}<b data-n="${k}"></b></a>`).join('')}</div></div>`;
  document.body.prepend(h);
  document.documentElement.dataset.view = VIEW;
  if (VIEW !== 'all') document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.closest('.lens')) return;
    const href = a.getAttribute('href'); if (!href || !/^[a-z-]+\.html(#.*)?$/.test(href)) return;
    if (a.namespaceURI === 'http://www.w3.org/2000/svg') { e.preventDefault(); location.href = vurl(href); } else a.setAttribute('href', vurl(href));
  }, true);
  h.querySelectorAll('.lens a').forEach(a => a.onclick = e => {
    e.preventDefault(); const v = a.dataset.v; if (v === VIEW) return; store.set('oa-view', v);
    let hash = location.hash;
    if (current === 'category.html') { const d = BYSLUG[hash.slice(1)]; if (!d || !VIEWS[v].keys.includes(d[0])) hash = ''; }
    else if (current === 'trials.html') hash = '';
    location.href = vurl(current, v).split('#')[0] + hash;
  });
  Promise.all([get('results/evidence_map.json'), get('results/scribes.json')]).then(([m, sc]) => {
    const all = [...(m ? m.trials : []), ...(sc ? sc.trials : [])];
    h.querySelectorAll('.lens b').forEach(b => b.textContent = all.filter(t => VIEWS[b.dataset.n].keys.includes(t.domain)).length || '');
  });
  const I = {
    'index.html': '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    'trials.html': '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    'meta-analysis.html': '<path d="M12 3v18"/><path d="M5 8h10M8 13h9M4 18h8"/><path d="M14 18l3-2.5 3 2.5-3 2.5z"/>',
    'synthesis.html': '<rect x="3" y="5" width="18" height="4" rx="2"/><rect x="3" y="11" width="12" height="4" rx="2"/><rect x="3" y="17" width="15" height="4" rx="2"/>',
    'category.html': '<circle cx="6" cy="12" r="3"/><circle cx="14" cy="12" r="2"/><circle cx="20" cy="12" r="1.3"/><path d="M9 12h3M16 12h2.7"/>',
    'methods.html': '<path d="M4 4h16v4H4zM8 10h8v4H8zM10 16h4v4h-4z"/><path d="M12 8v2M12 14v2"/>'
  };
  const short = { 'index.html': 'Home', 'trials.html': 'Trials', 'meta-analysis.html': 'Meta', 'synthesis.html': 'Synthesis', 'category.html': 'Categories', 'methods.html': 'Methods' };
  const abbr = { 'synthesis.html': 'Synth.', 'category.html': 'Categ.' };
  const t = document.createElement('nav'); t.className = 'tabbar'; t.setAttribute('aria-label', 'Sections');
  t.innerHTML = Object.keys(short).map(u => `<a href="${vurl(u)}" aria-label="${short[u]}"${u === current ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[u]}</svg><span class="fl">${short[u]}</span><span class="ab" aria-hidden="true">${abbr[u] || short[u]}</span></a>`).join('');
  document.body.append(t);
  const f = document.createElement('footer'); f.className = 'site wrap';
  f.innerHTML = `<div class="glass"><span>OncoAI Live · living systematic review of randomized trials of AI in oncology${CONFIG.authors.length ? `<br>${authorLine(false)} · Radiation Oncology Department, Georges Pompidou European Hospital (AP-HP), Paris` : ''}</span><span><a href="living-search/oncoai_times.html">The OncoAI Times</a> · <a href="${vurl('about.html')}">About</a></span></div>`;
  document.body.append(f);
}
async function load(paths) {
  const all = { map: 'results/evidence_map.json', summary: 'results/summary.json', forest: 'results/forest_data.json', trials: 'results/included_trials.json', state: 'living-search/data/state.json', archive: 'living-search/data/archive.json', decisions: 'living-search/data/decisions.json', manual: 'living-search/data/manual_prisma_stats.json' };
  const keys = paths || Object.keys(all), D = {};
  const r = await Promise.all(keys.map(k => get(all[k])));
  keys.forEach((k, i) => D[k] = r[i]);
  if (!keys.includes('map') && !keys.includes('forest')) return D;
  /* Ambient AI trials (all of medicine) live in results/scribes.json and join the oncology map */
  const sc = await get('results/scribes.json'); D.scribes = sc;
  if (D.map) {
    D.mapAll = D.map;
    D.map = Object.assign({}, D.map, { trials: [...D.map.trials, ...(sc ? sc.trials : [])].filter(t => inView(t.domain)) });
  }
  if (D.forest) {
    const F = JSON.parse(JSON.stringify(D.forest));
    if (sc && sc.meta) Object.entries(sc.meta).forEach(([ep, m]) => { F.assist = F.assist || {}; F.assist[ep] = m; });
    for (const cmp of Object.keys(F)) for (const ep of Object.keys(F[cmp])) {
      const d = F[cmp][ep];
      d.studies = (d.studies || []).filter(t => inView(t.domain));
      if (!d.studies.length) { delete F[cmp][ep]; continue; }
      const doms = Object.keys(d.by_domain || {}).filter(inView);
      if (VIEW !== 'all') {
        d.by_domain = Object.fromEntries(doms.map(k => [k, d.by_domain[k]]));
        d.pooled = VIEWS[VIEW].keys.length === 1 ? d.by_domain[VIEWS[VIEW].keys[0]] : (d.by_view && d.by_view[VIEW]) || null;
        if (d.subgroups && Object.keys(d.subgroups).length) d.subgroups_hidden = true;
        d.subgroups = {};
      }
    }
    D.forest = F;
  }
  return D;
}

/* Forest plot drawn in SVG at real pixel size. rows: {type:'head'|'study'|'pool', label, est, lo, hi, w, col, pi_lo, pi_hi} */
function forestSVG(box, rows, measure, favoursLow, linear) {
  const seen = {}; rows.forEach(r => { if (r.type === 'study') seen[r.label] = (seen[r.label] || 0) + 1; });
  const idx = {}; rows.forEach(r => { if (r.type === 'study' && seen[r.label] > 1) { idx[r.label] = (idx[r.label] || 0) + 1; r.label = r.label.replace(/(\d{4})/, '$1' + 'abcdefgh'[idx[r.label] - 1]); } });
  const draw = () => {
    const compact = box.clientWidth < 560;
    const W = compact ? Math.max(300, box.clientWidth) : box.clientWidth, rowH = compact ? 44 : 26, top = 30, H = top + rows.length * rowH + 58;
    const labW = Math.min(300, W * .36), valW = 150, x0 = compact ? 10 : labW + 16, x1 = compact ? W - 10 : W - valW - 10;
    const vals = rows.filter(r => r.est != null).flatMap(r => [r.lo, r.hi]);
    let lo, hi, X, ticks, nul = linear ? 0 : 1;
    if (linear) {
      const a = Math.min(...vals, 0), b = Math.max(...vals, 0), span = (b - a) || 1, step = [0.5, 1, 2, 5, 10, 20, 50].find(x => span / x <= 6) || 100;
      lo = Math.floor(a / step) * step; hi = Math.ceil(b / step) * step;
      X = v => x0 + (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * (x1 - x0);
      ticks = []; for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(+t.toFixed(2));
    } else {
      lo = Math.max(0.1, Math.min(...vals, 0.8)); hi = Math.min(10, Math.max(...vals, 1.25));
      const L = Math.log; X = v => x0 + (L(Math.min(hi, Math.max(lo, v))) - L(lo)) / (L(hi) - L(lo)) * (x1 - x0);
      ticks = [0.1, 0.25, 0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 3, 5, 10].filter(t => t >= lo && t <= hi);
    }
    const nf = v => linear ? v.toFixed(hi - lo < 5 ? 2 : 1) : f2(v);
    const wmax = Math.max(1, ...rows.filter(r => r.w).map(r => r.w));
    let s = compact ? rows.map((r, i) => r.type === 'head' ? '' : `<line x1="${X(nul)}" y1="${top + i * rowH + rowH / 2}" x2="${X(nul)}" y2="${top + i * rowH + rowH / 2 + 18}" stroke="var(--faint)" stroke-width="1.5"/>`).join('')
      : `<line x1="${X(nul)}" y1="${top - 8}" x2="${X(nul)}" y2="${H - 44}" stroke="var(--faint)" stroke-width="1.5"/>`;
    s += `<text x="12" y="16" font-size="13" font-weight="700" style="fill:var(--mute)">Study</text><text x="${W - 12}" y="16" text-anchor="end" font-size="13" font-weight="700" style="fill:var(--mute)">${esc(measure)} [95% CI]</text>`;
    rows.forEach((r, i) => {
      const yy = top + i * rowH + rowH / 2, y = compact ? yy + 9 : yy, ty = compact ? yy - 8 : yy + 5;
      const maxc = compact ? Math.floor((W - 150) / 7) : 44, lab = r.label.length > maxc ? r.label.slice(0, maxc - 2) + '…' : r.label;
      if (r.type === 'head') { s += `<text x="${compact ? 10 : 12}" y="${compact ? yy + 4 : yy + 5}" font-size="14" font-weight="700">${esc(r.label.length > (compact ? Math.floor(W / 8) : 60) ? r.label.slice(0, compact ? Math.floor(W / 8) - 2 : 58) + '…' : r.label)}</text>`; return; }
      s += `<text x="${compact ? 10 : (r.type === 'pool' ? 12 : 22)}" y="${ty}" font-size="13"${r.type === 'pool' ? ' font-weight="700"' : ''}>${esc(lab)}</text>`;
      if (r.est == null) { s += `<text x="${W - 12}" y="${ty}" text-anchor="end" font-size="13" style="fill:var(--faint)">not pooled</text>`; return; }
      s += `<text x="${W - (compact ? 10 : 12)}" y="${ty}" text-anchor="end" font-size="13"${r.type === 'pool' ? ' font-weight="700"' : ''}>${nf(r.est)} [${nf(r.lo)}, ${nf(r.hi)}]</text>`;
      if (r.type === 'pool') {
        if (r.pi_lo && r.pi_hi && (r.pi_lo < r.lo - 1e-6 || r.pi_hi > r.hi + 1e-6)) s += `<line x1="${X(r.pi_lo)}" y1="${y}" x2="${X(r.pi_hi)}" y2="${y}" stroke="${r.col}" stroke-width="2" opacity=".45"/>`;
        s += `<polygon points="${X(r.lo)},${y} ${X(r.est)},${y - 8} ${X(r.hi)},${y} ${X(r.est)},${y + 8}" fill="${r.col}"/>`;
      } else {
        const sz = 5 + 9 * Math.sqrt((r.w || 1) / wmax);
        s += `<line x1="${X(r.lo)}" y1="${y}" x2="${X(r.hi)}" y2="${y}" stroke="var(--ink)" stroke-width="1.4" opacity=".7"/>`;
        if (r.lo < lo) s += `<text x="${x0 - 2}" y="${y + 4}" font-size="12" text-anchor="end">‹</text>`;
        if (r.hi > hi) s += `<text x="${x1 + 2}" y="${y + 4}" font-size="12">›</text>`;
        s += `<rect x="${X(r.est) - sz / 2}" y="${y - sz / 2}" width="${sz}" height="${sz}" rx="2" fill="${r.col}"/>`;
      }
    });
    const ya = H - 44;
    s += `<line x1="${x0}" y1="${ya}" x2="${x1}" y2="${ya}" stroke="var(--faint)"/>` + ticks.map(t => `<line x1="${X(t)}" y1="${ya}" x2="${X(t)}" y2="${ya + 5}" stroke="var(--faint)"/><text x="${X(t)}" y="${ya + 19}" text-anchor="middle" font-size="12" style="fill:var(--mute)">${t}</text>`).join('');
    s += `<text x="${X(nul) - 8}" y="${ya + 38}" text-anchor="end" font-size="12" style="fill:var(--mute)">${favoursLow ? '← Favours AI' : '← Favours control'}</text><text x="${X(nul) + 8}" y="${ya + 38}" font-size="12" style="fill:var(--mute)">${favoursLow ? 'Favours control →' : 'Favours AI →'}</text>`;
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
  };
  if (box._ro) box._ro.disconnect();
  box._ro = new ResizeObserver(draw); box._ro.observe(box.parentElement); draw();
}
/* Show a message instead of a plot: stop the previous plot's resize observer first, otherwise it redraws the old plot */
function setEmpty(box, html) { if (box._ro) { box._ro.disconnect(); box._ro = null; } box.innerHTML = html; }
const poolRow = (label, p, col) => p && p.est != null ? { type: 'pool', label, est: p.est, lo: p.lo, hi: p.hi, pi_lo: p.pi_lo, pi_hi: p.pi_hi, col } : { type: 'pool', label: /^(Pooled|Subtotal|Overall)/.test(label) ? 'Not pooled' : label };
const estBoxes = (p, measure, linear) => p && p.est != null ? [
  [`Pooled ${measure}`, linear ? `${p.est.toFixed(1)} [${p.lo.toFixed(1)}, ${p.hi.toFixed(1)}]` : `${f2(p.est)} [${f2(p.lo)}, ${f2(p.hi)}]`], ['Trials', fmt(p.k)], ['p', pfmt(p.p)], ['I²', `${Math.round(p.i2)}%`],
  ...(p.pi_lo != null && p.k >= 3 ? [['95% prediction interval', linear ? `${p.pi_lo.toFixed(1)} to ${p.pi_hi.toFixed(1)}` : `${f2(p.pi_lo)} to ${f2(p.pi_hi)}`]] : [])
].map(e => `<div><span>${esc(e[0])}</span><b>${esc(e[1])}</b></div>`).join('') : '';
const prelimNote = D => D.map ? `Preliminary analysis (${fmtDate(D.map.snapshot_date)}): random-effects REML, risk ratios. Effect sizes from PubMed abstracts only, extracted twice independently by AI agents (eligibility for pooling κ = 0.91; the 41 pooled risk ratios agreed within 2%) and checked word for word against the abstract; no full text and no risk-of-bias assessment yet.` : 'Random-effects model (REML, metafor), ratio measures on the log scale.';
function swimBars(trials) {
  const keys = Object.keys(SWIM), n = trials.length;
  if (!n) return '<div class="empty">No trial outside the meta-analysis in this category.</div>';
  const c = Object.fromEntries(keys.map(k => [k, trials.filter(t => t.swim === k).length]));
  return `<div class="track" style="height:30px;border-radius:10px;overflow:hidden;display:flex;background:color-mix(in srgb,var(--ink) 6%,transparent)">${keys.filter(k => c[k]).map(k => `<i title="${SWIM[k][0]}: ${c[k]}" style="display:block;height:100%;width:${100 * c[k] / n}%;background:${SWIM[k][1]}"></i>`).join('')}</div>
  <div class="chips" style="margin-top:8px">${keys.filter(k => c[k]).map(k => `<span style="font-size:13px;color:var(--mute);display:flex;align-items:center;gap:6px;margin-right:12px"><span class="dot" style="background:${SWIM[k][1]}"></span>${SWIM[k][0]} <b style="color:var(--ink)">${c[k]}</b></span>`).join('')}</div>`;
}
/* side-by-side table of effects reported in incompatible units (not pooled) */
function effectsTable(effects) {
  if (!effects || !effects.length) return '';
  const groups = [...new Set(effects.map(e => e.group))];
  return groups.map(g => `<h3 style="margin:14px 0 6px">${esc(g)}</h3><div class="tablewrap"><table class="res eff"><thead><tr><th>Trial</th><th>Outcome</th><th>Effect of AI</th><th>Comparison</th></tr></thead><tbody>${effects.filter(e => e.group === g).map(e => `<tr><td><a href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(e.pmid)}/">${esc(e.label)}</a></td><td>${esc(e.measure)}</td><td><b>${esc(e.effect)}</b></td><td>${esc(e.contrast)}</td></tr>`).join('')}</tbody></table></div>`).join('');
}
function trialRow(t) {
  const meta = `${t.author}${t.author ? ', ' : ''}${t.journal} · PMID ${t.pmid}${t.n ? ' · ' + fmt(t.n) + (t.n_unit ? ' ' + t.n_unit : '') + ' randomized' : ''}${t.setting ? ' · ' + t.setting : ''}${t.preprint ? ' · preprint' : ''}`;
  return `<div class="row"><span class="y">${esc(t.year)}</span><div><div class="t"><a href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(t.pmid)}/" style="color:inherit;text-decoration:none">${esc(t.title)}</a>${t.in_meta ? '<span class="badge">in meta-analysis</span>' : ''}${t.oncology ? '<span class="badge" style="background:color-mix(in srgb,var(--d3) 24%,transparent);color:var(--ink)">oncology</span>' : ''}${t.swim ? `<span class="badge" style="background:color-mix(in srgb,${SWIM[t.swim][1]} 22%,transparent);color:var(--ink)">${SWIM[t.swim][0]}</span>` : ''}</div><div class="m">${esc(meta)}</div>${t.swim_basis ? `<div class="res"><b>Direction of effect:</b> ${esc(t.swim_basis)}</div>` : ''}${t.main_result ? `<div class="res">${t.primary_endpoint ? '<b>' + esc(t.primary_endpoint) + ':</b> ' : ''}${esc(t.main_result)}</div>` : ''}</div><span class="tag"><span class="dot" style="background:${DCOL[t.domain] || 'var(--faint)'}"></span>${esc(DLABEL[t.domain] || t.domain || '')}</span></div>`;
}
return { effectsTable, VIEW, VIEWS, ALL_DOMAINS, vurl, inView, store, setEmpty, authorLine, SWIM, swimBars, CONFIG, DOMAINS, DLABEL, DCOL, BYSLUG, ENDPOINTS, FACTORS, $, esc, fmt, f2, pfmt, slug, fmtDate, fill, chrome, load, forestSVG, poolRow, estBoxes, prelimNote, trialRow };
})();
