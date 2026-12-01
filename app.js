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

  var terms = (window.TERMS || []).map(function (t, i) {
    return { id: i, en: t[0], fr: t[1], cat: t[2], def: t[3], key: norm(t[0] + ' | ' + t[1] + ' | ' + t[3]), keyEn: norm(t[0]), keyFr: norm(t[1]) };
  }).sort(function (a, b) { return a.en.localeCompare(b.en, 'en', { sensitivity: 'base' }); });

  var favs = new Set(store.get('gcf-favs', []).map(String));
  var state = { q: '', cat: 'all' };

  var $ = function (id) { return document.getElementById(id); };
  var listEl = $('list'), qEl = $('q'), catsEl = $('cats'), infoEl = $('resultInfo'), emptyEl = $('empty');
  var favKey = function (t) { return t.en; };

  $('count').textContent = terms.length + ' termes';

  /* ---------- Catégories ---------- */
  function renderCats() {
    var counts = {};
    terms.forEach(function (t) { counts[t.cat] = (counts[t.cat] || 0) + 1; });
    var nFav = terms.filter(function (t) { return favs.has(favKey(t)); }).length;
    var items = [['all', 'Tout', terms.length], ['fav', '★ Favoris', nFav]]
      .concat(Object.keys(CATS).map(function (k) { return [k, CATS[k], counts[k] || 0]; }));
    catsEl.innerHTML = items.map(function (c) {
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
    while ((idx = n.indexOf(q, i)) !== -1) {
      out += esc(text.slice(i, idx)) + '<mark>' + esc(text.slice(idx, idx + q.length)) + '</mark>';
      i = idx + q.length;
    }
    return out + esc(text.slice(i));
  }

  var PAGE = 60, shown = 0, current = [];

  function filter() {
    var q = norm(state.q.trim());
    var res = terms.filter(function (t) {
      if (state.cat === 'fav' && !favs.has(favKey(t))) return false;
      if (state.cat !== 'all' && state.cat !== 'fav' && t.cat !== state.cat) return false;
      return !q || t.key.indexOf(q) !== -1;
    });
    if (q) {
      var score = function (t) {
        if (t.keyEn === q || t.keyFr === q) return 0;
        if (t.keyEn.indexOf(q) === 0 || t.keyFr.indexOf(q) === 0) return 1;
        if (t.keyEn.indexOf(q) !== -1 || t.keyFr.indexOf(q) !== -1) return 2;
        return 3;
      };
      res.sort(function (a, b) { return score(a) - score(b); });
    }
    return res;
  }

  function cardHTML(t, q) {
    var fav = favs.has(favKey(t));
    return '<li class="card" data-id="' + t.id + '">' +
      '<div class="row"><div class="terms">' +
      '<p class="en" lang="en">' + highlight(t.en, q) + '</p>' +
      '<p class="fr" lang="fr-CA">' + highlight(t.fr, q) + '</p>' +
      '</div><div class="actions">' +
      '<button class="act" data-act="speak" aria-label="Écouter le terme et sa traduction" title="Écouter">🔊</button>' +
      '<button class="act' + (fav ? ' on' : '') + '" data-act="fav" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Retirer des favoris' : 'Ajouter aux favoris') + '" title="Favori">' + (fav ? '★' : '☆') + '</button>' +
      '<button class="act" data-act="copy" aria-label="Copier" title="Copier">⧉</button>' +
      '</div></div>' +
      '<p class="def">' + highlight(t.def, q) + '</p>' +
      '<div class="meta"><span class="tag">' + esc(CATS[t.cat]) + '</span>' +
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
    infoEl.textContent = current.length === terms.length ? '' :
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

  var byId = {}; terms.forEach(function (t) { byId[t.id] = t; });

  listEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var card = b.closest('.card'); var t = byId[card.dataset.id];
    var act = b.dataset.act;
    if (act === 'speak') speakTerm(t, b);
    else if (act === 'say-en') speak([{ text: t.en, lang: 'en' }]);
    else if (act === 'say-fr') speak([{ text: t.fr, lang: 'fr' }]);
    else if (act === 'fav') {
      var k = favKey(t);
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
      var txt = t.en + ' — ' + t.fr;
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
    var parts = [{ text: t.en, lang: 'en' }, { text: t.fr, lang: 'fr' }];
    if (vset.def) parts.push({ text: t.def, lang: 'fr' });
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

  renderCats();
  render();
})();
