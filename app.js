(function () {
  'use strict';

  var CATS = {
    gen: 'Comptabilité générale',
    etats: 'États financiers et ratios',
    fisc: 'Impôt sur le revenu',
    taxes: 'Taxes à la consommation',
    audit: 'Audit et certification',
    paie: 'Paie',
    gestion: 'Comptabilité de gestion',
    fin: 'Finance et sociétés'
  };

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var norm = function (s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'");
  };
  var esc = function (s) {
    return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  };

  var CMA = window.CMA || { sections: {}, terms: [], abbr: [] };

  var byEn = function (a, b) { return a.en.localeCompare(b.en, 'en', { sensitivity: 'base' }); };
  function mk(o) {
    o.key = norm([o.en, o.sub || '', o.fr, o.def || ''].join(' | '));
    o.keyEn = norm(o.en); o.keyFr = norm(o.fr); o.keySub = norm(o.sub || '');
    return o;
  }

  // Onglet « Glossaire »
  var gloss = (window.TERMS || []).map(function (t, i) {
    return mk({ id: 'g' + i, en: t[0], fr: t[1], cat: t[2], def: t[3], fav: t[0], tag: CATS[t[2]] });
  }).sort(byEn);

  // Onglet « CMA » : termes par section + abréviations
  var cma = CMA.terms.map(function (t, i) {
    return mk({ id: 'c' + i, en: t[1], fr: t[2], cat: t[0], fav: 'cma:' + t[1], tag: t[0] + ' · ' + (CMA.sections[t[0]] || '') });
  }).sort(byEn).concat(CMA.abbr.map(function (a, i) {
    return mk({ id: 'a' + i, en: a[0], sub: a[1], fr: a[2], cat: 'abbr', abbr: true, fav: 'abbr:' + a[0] + '|' + a[1], tag: 'Abréviation' });
  }).sort(byEn));

  var TABS = {
    gloss: { items: gloss, label: 'termes', cats: Object.keys(CATS).map(function (k) { return [k, CATS[k]]; }) },
    cma: {
      items: cma, label: 'termes et abréviations',
      cats: Object.keys(CMA.sections).map(function (k) { return [k, k + ' · ' + CMA.sections[k]]; }).concat([['abbr', 'Abréviations']])
    }
  };

  var favs = new Set(store.get('gcf-favs', []).map(String));
  var savedTab = store.get('gcf-tab', 'gloss');
  var state = { tab: TABS[savedTab] ? savedTab : 'gloss', q: '', cat: 'all' };

  var $ = function (id) { return document.getElementById(id); };
  var listEl = $('list'), qEl = $('q'), catsEl = $('cats'), infoEl = $('resultInfo'), emptyEl = $('empty');
  var items = function () { return TABS[state.tab].items; };

  /* ---------- Onglets ---------- */
  function renderTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var on = b.dataset.tab === state.tab;
      b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
    });
    $('count').textContent = items().length + ' ' + TABS[state.tab].label;
    qEl.placeholder = state.tab === 'cma' ? 'Rechercher un terme ou un sigle CMA…' : 'Rechercher en anglais ou en français…';
  }
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('.tab'); if (!b || b.dataset.tab === state.tab) return;
    state.tab = b.dataset.tab; state.cat = 'all';
    store.set('gcf-tab', state.tab);
    renderTabs(); renderCats(); render(); window.scrollTo({ top: 0 });
  });

  /* ---------- Catégories ---------- */
  function renderCats() {
    var counts = {}, list = items();
    list.forEach(function (t) { counts[t.cat] = (counts[t.cat] || 0) + 1; });
    var nFav = list.filter(function (t) { return favs.has(t.fav); }).length;
    var chips = [['all', 'Tout', list.length], ['fav', '★ Favoris', nFav]]
      .concat(TABS[state.tab].cats.map(function (c) { return [c[0], c[1], counts[c[0]] || 0]; }));
    catsEl.innerHTML = chips.map(function (c) {
      return '<button class="chip" data-cat="' + c[0] + '" aria-pressed="' + (state.cat === c[0]) + '">' +
        esc(c[1]) + '<span class="n">' + c[2] + '</span></button>';
    }).join('');
  }
  catsEl.addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    state.cat = b.dataset.cat; renderCats(); render();
    window.scrollTo({ top: 0 });
  });

  /* ---------- Liste ---------- */
  function highlight(text, q) {
    if (!q) return esc(text);
    var n = norm(text), out = '', i = 0, idx;
    if (n.length !== text.length) return esc(text);
    while ((idx = n.indexOf(q, i)) !== -1) {
      out += esc(text.slice(i, idx)) + '<mark>' + esc(text.slice(idx, idx + q.length)) + '</mark>';
      i = idx + q.length;
    }
    return out + esc(text.slice(i));
  }

  var PAGE = 60, shown = 0, current = [];

  function filter() {
    var q = norm(state.q.trim());
    var res = items().filter(function (t) {
      if (state.cat === 'fav' && !favs.has(t.fav)) return false;
      if (state.cat !== 'all' && state.cat !== 'fav' && t.cat !== state.cat) return false;
      return !q || t.key.indexOf(q) !== -1;
    });
    if (q) {
      var score = function (t) {
        if (t.keyEn === q || t.keyFr === q || t.keySub === q) return 0;
        if (t.keyEn.indexOf(q) === 0 || t.keyFr.indexOf(q) === 0 || t.keySub.indexOf(q) === 0) return 1;
        if (t.keyEn.indexOf(q) !== -1 || t.keyFr.indexOf(q) !== -1 || t.keySub.indexOf(q) !== -1) return 2;
        return 3;
      };
      res.sort(function (a, b) { return score(a) - score(b); });
    }
    return res;
  }

  function cardHTML(t, q) {
    var fav = favs.has(t.fav);
    return '<li class="card' + (t.abbr ? ' abbr' : '') + '" data-id="' + t.id + '">' +
      '<div class="row"><div class="terms">' +
      '<p class="en" lang="en">' + highlight(t.en, q) + '</p>' +
      (t.sub ? '<p class="sub-en" lang="en">' + highlight(t.sub, q) + '</p>' : '') +
      '<p class="fr" lang="fr-CA">' + highlight(t.fr, q) + '</p>' +
      '</div><div class="actions">' +
      '<button class="act" data-act="speak" aria-label="Écouter le terme et sa traduction" title="Écouter">🔊</button>' +
      '<button class="act' + (fav ? ' on' : '') + '" data-act="fav" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Retirer des favoris' : 'Ajouter aux favoris') + '" title="Favori">' + (fav ? '★' : '☆') + '</button>' +
      '<button class="act" data-act="copy" aria-label="Copier" title="Copier">⧉</button>' +
      '</div></div>' +
      (t.def ? '<p class="def">' + highlight(t.def, q) + '</p>' : '') +
      '<div class="meta"><span class="tag">' + esc(t.tag) + '</span>' +
      '<button class="say" data-act="say-en">EN ▶</button><button class="say" data-act="say-fr">FR ▶</button></div>' +
      '</li>';
  }

  function render() {
    current = filter(); shown = 0; listEl.innerHTML = '';
    var q = norm(state.q.trim());
    emptyEl.hidden = current.length > 0;
    if (state.cat === 'fav' && !current.length && !q) {
      emptyEl.innerHTML = '<p>Aucun favori pour l\'instant.</p><p class="muted">Touche ☆ sur un terme pour l\'ajouter ici.</p>';
    } else {
      emptyEl.innerHTML = '<p>Aucun terme trouvé.</p><p class="muted">Essaie un autre mot, ou une autre catégorie.</p>';
    }
    infoEl.textContent = current.length === items().length ? '' :
      current.length + (current.length > 1 ? ' résultats' : ' résultat');
    more();
  }
  function more() {
    var q = norm(state.q.trim());
    var slice = current.slice(shown, shown + PAGE);
    listEl.insertAdjacentHTML('beforeend', slice.map(function (t) { return cardHTML(t, q); }).join(''));
    shown += slice.length;
  }
  window.addEventListener('scroll', function () {
    if (shown < current.length && window.innerHeight + window.scrollY > document.body.offsetHeight - 800) more();
    $('cats').parentElement.classList.toggle('stuck', window.scrollY > 60);
  }, { passive: true });

  var deb;
  qEl.addEventListener('input', function () {
    clearTimeout(deb);
    deb = setTimeout(function () { state.q = qEl.value; render(); }, 80);
  });

  var byId = {}; gloss.concat(cma).forEach(function (t) { byId[t.id] = t; });

  // Pour la voix : garder seulement la variante canadienne quand le français indique « (Canada) / … (France) ».
  function frSpoken(fr) {
    var m = fr.match(/^(.*?)\s*\(Canada\)/);
    return m ? m[1] : fr;
  }
  function enSpoken(t) { return t.abbr ? t.sub : t.en; }

  listEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var card = b.closest('.card'); var t = byId[card.dataset.id];
    var act = b.dataset.act;
    if (act === 'speak') speakTerm(t, b);
    else if (act === 'say-en') speak([{ text: enSpoken(t), lang: 'en' }]);
    else if (act === 'say-fr') speak([{ text: frSpoken(t.fr), lang: 'fr' }]);
    else if (act === 'fav') {
      var k = t.fav;
      if (favs.has(k)) favs.delete(k); else favs.add(k);
      store.set('gcf-favs', Array.from(favs));
      var on = favs.has(k);
      b.classList.toggle('on', on); b.textContent = on ? '★' : '☆';
      b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-label', on ? 'Retirer des favoris' : 'Ajouter aux favoris');
      renderCats();
      if (state.cat === 'fav' && !on) { card.remove(); if (!listEl.children.length) render(); }
      toast(on ? 'Ajouté aux favoris' : 'Retiré des favoris');
    } else if (act === 'copy') {
      var txt = t.en + (t.sub ? ' (' + t.sub + ')' : '') + ' — ' + t.fr;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject())
        .then(function () { toast('Copié : ' + txt); }, function () { toast('Copie impossible'); });
    }
  });

  /* ---------- Voix ---------- */
  var synth = window.speechSynthesis;
  var vset = store.get('gcf-voice', { en: '', fr: '', rate: 1, def: false });
  var voices = [];

  function loadVoices() {
    if (!synth) return;
    voices = synth.getVoices();
    fillSelect($('voiceEn'), 'en', vset.en);
    fillSelect($('voiceFr'), 'fr', vset.fr);
  }
  function fillSelect(sel, lang, chosen) {
    var list = voices.filter(function (v) { return v.lang.toLowerCase().indexOf(lang) === 0; });
    if (lang === 'fr') list.sort(function (a, b) { return (b.lang === 'fr-CA') - (a.lang === 'fr-CA'); });
    sel.innerHTML = '<option value="">Automatique</option>' + list.map(function (v) {
      return '<option value="' + esc(v.name) + '"' + (v.name === chosen ? ' selected' : '') + '>' + esc(v.name) + ' (' + v.lang + ')</option>';
    }).join('');
  }
  function pickVoice(lang) {
    var name = vset[lang];
    var v = name && voices.find(function (x) { return x.name === name; });
    if (v) return v;
    var pref = lang === 'fr' ? ['fr-CA', 'fr-FR', 'fr'] : ['en-CA', 'en-US', 'en-GB', 'en'];
    for (var i = 0; i < pref.length; i++) {
      v = voices.find(function (x) { return x.lang.replace('_', '-').indexOf(pref[i]) === 0; });
      if (v) return v;
    }
    return null;
  }
  // Retire les sigles entre parenthèses et marque une pause entre les variantes « / ».
  function speakable(s) {
    return s.replace(/\s*\([^)]*\)/g, '').replace(/\s*\/\s*/g, ', ').trim();
  }

  var speakingBtn = null;
  function speak(parts, btn) {
    if (!synth) { toast('La synthèse vocale n\'est pas disponible sur cet appareil'); return; }
    synth.cancel();
    if (speakingBtn) speakingBtn.classList.remove('speaking');
    speakingBtn = btn || null;
    if (btn) btn.classList.add('speaking');
    parts.forEach(function (p, i) {
      var u = new SpeechSynthesisUtterance(speakable(p.text));
      var v = pickVoice(p.lang);
      u.lang = v ? v.lang : (p.lang === 'fr' ? 'fr-CA' : 'en-CA');
      if (v) u.voice = v;
      u.rate = vset.rate;
      if (i === parts.length - 1) u.onend = u.onerror = function () { if (btn) btn.classList.remove('speaking'); };
      synth.speak(u);
    });
  }
  function speakTerm(t, btn) {
    var parts = [{ text: enSpoken(t), lang: 'en' }, { text: frSpoken(t.fr), lang: 'fr' }];
    if (vset.def && t.def) parts.push({ text: t.def, lang: 'fr' });
    speak(parts, btn);
  }

  if (synth) {
    loadVoices();
    if ('onvoiceschanged' in synth) synth.addEventListener('voiceschanged', loadVoices);
  }

  var dlg = $('voiceDlg');
  $('voiceBtn').addEventListener('click', function () {
    loadVoices();
    $('rate').value = vset.rate; $('rateOut').textContent = Number(vset.rate).toFixed(1).replace('.', ',');
    $('readDef').checked = vset.def;
    var hasFr = voices.some(function (v) { return /^fr/i.test(v.lang); });
    $('voiceNote').textContent = !synth ? 'La synthèse vocale n\'est pas prise en charge par ce navigateur.' :
      (hasFr ? 'Les voix proviennent de ton appareil ; leur choix varie selon le système.' :
        'Aucune voix française détectée. Ajoute-en une dans les réglages de langue de ton appareil.');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  });
  function saveVoice() { store.set('gcf-voice', vset); }
  $('voiceEn').addEventListener('change', function (e) { vset.en = e.target.value; saveVoice(); });
  $('voiceFr').addEventListener('change', function (e) { vset.fr = e.target.value; saveVoice(); });
  $('rate').addEventListener('input', function (e) {
    vset.rate = Number(e.target.value); $('rateOut').textContent = vset.rate.toFixed(1).replace('.', ','); saveVoice();
  });
  $('readDef').addEventListener('change', function (e) { vset.def = e.target.checked; saveVoice(); });
  $('testVoice').addEventListener('click', function () {
    speak([{ text: 'Accounts receivable', lang: 'en' }, { text: 'Comptes clients', lang: 'fr' }]);
  });

  /* ---------- Thème ---------- */
  var THEMES = ['auto', 'light', 'dark'];
  var THEME_LABEL = { auto: 'Thème automatique', light: 'Thème clair', dark: 'Thème sombre' };
  var THEME_ICON = { auto: '🌓', light: '☀️', dark: '🌙' };
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    $('themeIcon').textContent = THEME_ICON[t];
    $('themeBtn').setAttribute('aria-label', THEME_LABEL[t] + ' (toucher pour changer)');
    $('themeBtn').title = THEME_LABEL[t];
    try { localStorage.setItem('gcf-theme', t); } catch (e) {}
  }
  var theme = document.documentElement.dataset.theme || 'auto';
  applyTheme(THEMES.indexOf(theme) === -1 ? 'auto' : theme);
  $('themeBtn').addEventListener('click', function () {
    var next = THEMES[(THEMES.indexOf(document.documentElement.dataset.theme) + 1) % THEMES.length];
    applyTheme(next); toast(THEME_LABEL[next]);
  });

  /* ---------- Toast ---------- */
  var toastT;
  function toast(msg) {
    var el = $('toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 1800);
  }

  /* ---------- Raccourci clavier ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== qEl) { e.preventDefault(); qEl.focus(); }
    if (e.key === 'Escape' && document.activeElement === qEl && qEl.value) { qEl.value = ''; state.q = ''; render(); }
  });

  /* ---------- Hors ligne ---------- */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  renderTabs();
  renderCats();
  render();
})();
