/*
 * Shared behaviour for every page: mobile menu, floating WhatsApp button,
 * booked-dates calendar, price estimate and the booking form.
 * Settings live in js/config.js. Prices live in the form's HTML (data-price).
 */
(() => {
  'use strict';

  const C = Object.assign({
    businessName: 'Claw Party Co.',
    whatsapp: '',
    web3formsKey: '',
    bookedDatesUrl: 'data/booked-dates.json',
    minLeadDays: 2,
    maxMonthsAhead: 12
  }, window.SITE_CONFIG || {});

  // Site root = the folder above /js/, so paths work from any page.
  const ROOT = new URL('../', document.currentScript ? document.currentScript.src : location.href);

  /* ---------- helpers ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
  // Parse "2027-01-09" or "09/01/2027" as a local date (never UTC).
  const toDate = s => {
    s = String(s || '').trim();
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) return new Date(+m[1], m[2] - 1, +m[3]);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    return m ? new Date(+m[3], m[2] - 1, +m[1]) : null;
  };
  const longDate = d => d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  const waNumber = () => String(C.whatsapp || '').replace(/\D/g, '');
  const waLink = text => waNumber() ? `https://wa.me/${waNumber()}?text=${encodeURIComponent(text)}` : '';

  const firstMonth = addMonths(today(), 0);
  const endMonth = addMonths(today(), C.maxMonthsAhead); // exclusive
  const minDate = () => addDays(today(), C.minLeadDays);
  const maxDate = () => addDays(endMonth, -1);

  /* ---------- mobile menu ---------- */
  function initMenu() {
    const btn = $('.menu-btn');
    const menu = $('#menu');
    if (!btn || !menu) return;
    const set = open => {
      menu.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    };
    btn.addEventListener('click', () => set(!menu.classList.contains('open')));
    menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    const wide = matchMedia('(min-width: 861px)');
    wide.addEventListener('change', e => { if (e.matches) set(false); });
  }

  /* ---------- floating WhatsApp button ---------- */
  const WA_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.5A12.5 12.5 0 0 0 5.2 22.3L3.5 28.5l6.4-1.7A12.5 12.5 0 1 0 16 3.5z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M11.7 9.8c.4-.4 1.1-.3 1.4.2l1.3 2.5c.2.4.1.9-.2 1.2l-.9.9c.8 1.7 2.1 3 3.8 3.8l.9-.9c.3-.3.8-.4 1.2-.2l2.5 1.3c.5.3.6 1 .2 1.4-1 1.2-2.4 1.8-3.9 1.3-3.5-1.1-6.2-3.8-7.3-7.3-.5-1.5.1-2.9 1-4.2z" fill="#fff"/></svg>';

  function initFloat() {
    const a = document.createElement('a');
    a.className = 'wa-float';
    a.setAttribute('aria-label', 'Fale com a gente no WhatsApp');
    a.title = 'Fale com a gente no WhatsApp';
    a.innerHTML = WA_ICON;
    const link = waLink(`Olá! Vim pelo site da ${C.businessName} e gostaria de saber mais sobre o aluguel de máquinas de pelúcia.`);
    if (link) {
      a.href = link;
      a.target = '_blank';
      a.rel = 'noopener';
    } else {
      a.href = '#book'; // no number yet: take people to the booking form
    }
    document.body.appendChild(a);
  }

  /* ---------- booked dates ---------- */
  const booked = new Set();

  async function loadBooked() {
    try {
      const res = await fetch(new URL(C.bookedDatesUrl, ROOT), { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      let list;
      try {
        const json = JSON.parse(text);
        list = Array.isArray(json) ? json : json.dates || [];
      } catch {
        // CSV (e.g. a published Google Sheet): first column of each row.
        list = text.split(/\r?\n/).map(row => row.split(',')[0].replace(/"/g, ''));
      }
      for (const v of list) {
        const d = toDate(v);
        if (d) booked.add(iso(d));
      }
      return true;
    } catch (err) {
      console.warn('[site] Could not load booked dates:', err);
      return false;
    }
  }

  /* ---------- calendar ---------- */
  function initCalendar(form) {
    const box = $('#cal');
    const input = $('#f-date', form);
    if (!box || !input) return { render() {}, note() {} };
    let view = firstMonth;

    box.innerHTML =
      '<p class="cal-label">Datas disponíveis</p>' +
      '<div class="cal-head">' +
        '<button type="button" class="cal-nav" data-step="-1" aria-label="Mês anterior">‹</button>' +
        '<strong class="cal-title" aria-live="polite"></strong>' +
        '<button type="button" class="cal-nav" data-step="1" aria-label="Próximo mês">›</button>' +
      '</div>' +
      '<div class="cal-grid"></div>' +
      '<p class="cal-key"><span class="k k-free"></span>Disponível<span class="k k-booked"></span>Reservado</p>' +
      '<p class="cal-note" hidden></p>';

    const title = $('.cal-title', box);
    const grid = $('.cal-grid', box);
    const prev = $('[data-step="-1"]', box);
    const next = $('[data-step="1"]', box);

    function render() {
      const y = view.getFullYear();
      const m = view.getMonth();
      const name = view.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      const month = view.toLocaleDateString('pt-BR', { month: 'long' });
      title.textContent = name.charAt(0).toUpperCase() + name.slice(1);
      prev.disabled = view <= firstMonth;
      next.disabled = addMonths(view, 1) >= endMonth;

      const min = minDate();
      const sel = input.value;
      let html = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(w => `<span class="cal-w" aria-hidden="true">${w}</span>`).join('');
      html += '<span></span>'.repeat(new Date(y, m, 1).getDay());
      const days = new Date(y, m + 1, 0).getDate();
      for (let d = 1; d <= days; d++) {
        const k = iso(new Date(y, m, d));
        const isBooked = booked.has(k);
        const past = new Date(y, m, d) < min;
        const state = isBooked ? 'reservado' : past ? 'indisponível' : 'disponível';
        const cls = ['cal-d', isBooked && 'booked', past && !isBooked && 'past', k === sel && 'sel'].filter(Boolean).join(' ');
        html += `<button type="button" class="${cls}" data-k="${k}"${isBooked || past ? ' disabled' : ''} aria-pressed="${k === sel}" aria-label="${d} de ${esc(month)}, ${state}">${d}</button>`;
      }
      grid.innerHTML = html;
    }

    box.addEventListener('click', e => {
      const nav = e.target.closest('.cal-nav');
      if (nav) {
        view = addMonths(view, +nav.dataset.step);
        render();
        return;
      }
      const day = e.target.closest('.cal-d');
      if (day && !day.disabled) {
        input.value = day.dataset.k;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    input.addEventListener('change', () => {
      const d = toDate(input.value);
      if (d && d >= firstMonth && d < endMonth) view = addMonths(d, 0);
      render();
    });

    render();
    return {
      render,
      note(text) { const p = $('.cal-note', box); p.textContent = text; p.hidden = !text; }
    };
  }

  /* ---------- price estimate ---------- */
  function initQuote(form) {
    const pkg = $('#f-pkg', form);
    const hours = $('#f-hours', form);
    const out = $('#f-total', form);
    const lines = $('#f-lines', form);
    if (!pkg || !out) return () => ({ items: [], total: 0 });

    function calc() {
      const p = pkg.selectedOptions[0];
      const included = (p.dataset.incl || '').split(' ');
      $$('input[name="extras"]', form).forEach(x => {
        const inc = included.includes(x.dataset.id);
        if (inc) x.checked = false;
        x.disabled = inc;
        x.closest('label').classList.toggle('incl', inc);
      });

      const items = [[p.dataset.name || p.textContent, +p.dataset.price || 0]];
      const h = hours && hours.selectedOptions[0];
      if (h && +h.value) items.push([`${h.value} hora${+h.value > 1 ? 's' : ''} extra${+h.value > 1 ? 's' : ''}`, +h.dataset.price || 0]);
      $$('input[name="extras"]:checked', form).forEach(x => items.push([x.dataset.name || x.value, +x.dataset.price || 0]));

      const total = items.reduce((sum, [, v]) => sum + v, 0);
      out.textContent = brl.format(total);
      if (lines) lines.innerHTML = items.map(([n, v]) => `<li><span>${esc(n)}</span><span>${brl.format(v)}</span></li>`).join('');
      return { items, total };
    }

    form.addEventListener('change', calc);

    // "Choose this package" buttons on the package cards preselect it.
    $$('[data-pkg]').forEach(card => {
      const btn = card.querySelector('a[href="#book"]');
      if (btn) btn.addEventListener('click', () => { pkg.value = card.dataset.pkg; calc(); });
    });

    calc();
    return calc;
  }

  /* ---------- booking form ---------- */
  const maskPhone = v => {
    let n = v.replace(/\D/g, '');
    if (n.startsWith('55') && n.length > 11) n = n.slice(2);
    n = n.slice(0, 11);
    if (n.length <= 2) return n ? `(${n}` : '';
    if (n.length <= 6) return `(${n.slice(0, 2)}) ${n.slice(2)}`;
    if (n.length <= 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
    return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  };

  const rules = {
    'f-name': v => v.trim().length >= 2 || 'Informe seu nome.',
    'f-phone': v => /^\d{10,11}$/.test(v.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')) || 'Informe um WhatsApp com DDD, ex.: (11) 91234-5678.',
    'f-email': v => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Confira o e-mail digitado.',
    'f-date': v => {
      const d = toDate(v);
      if (!d) return 'Escolha a data do evento.';
      if (d < minDate()) return `Precisamos de pelo menos ${C.minLeadDays} dias de antecedência.`;
      if (d > maxDate()) return `Nossa agenda está aberta até ${maxDate().toLocaleDateString('pt-BR')}.`;
      if (booked.has(iso(d))) return 'Essa data já está reservada. Escolha outra no calendário.';
      return true;
    },
    'f-place': v => v.trim().length >= 2 || 'Informe a cidade ou o bairro do evento.'
  };

  function check(el) {
    const rule = rules[el.id];
    if (!rule) return true;
    const result = rule(el.value);
    let msg = document.getElementById(el.id + '-err');
    if (result === true) {
      el.removeAttribute('aria-invalid');
      if (msg) msg.remove();
      return true;
    }
    if (!msg) {
      msg = document.createElement('small');
      msg.className = 'err';
      msg.id = el.id + '-err';
      el.insertAdjacentElement('afterend', msg);
      el.setAttribute('aria-describedby', msg.id);
    }
    msg.textContent = result;
    el.setAttribute('aria-invalid', 'true');
    return false;
  }

  function collect(form, quote) {
    const v = id => (($('#' + id, form) || {}).value || '').trim();
    const d = toDate(v('f-date'));
    const h = v('f-hours');
    return {
      name: v('f-name'),
      phone: v('f-phone'),
      email: v('f-email'),
      dateShort: d.toLocaleDateString('pt-BR'),
      dateLong: longDate(d),
      place: v('f-place'),
      type: v('f-type'),
      pkg: quote.items.length ? quote.items[0][0] : '',
      hours: !h || h === '0' ? 'nenhuma' : `${h} h`,
      extras: $$('input[name="extras"]:checked', form).map(x => x.dataset.name || x.value).join(', '),
      total: brl.format(quote.total),
      notes: v('f-notes')
    };
  }

  const waMessage = d => [
    'Olá! Gostaria de um orçamento para alugar uma máquina de pelúcia.',
    '',
    `*Nome:* ${d.name}`,
    `*WhatsApp:* ${d.phone}`,
    d.email ? `*E-mail:* ${d.email}` : null,
    `*Data:* ${d.dateLong}`,
    `*Local:* ${d.place}`,
    `*Evento:* ${d.type}`,
    `*Pacote:* ${d.pkg}`,
    `*Horas extras:* ${d.hours}`,
    `*Extras:* ${d.extras || 'nenhum'}`,
    `*Estimativa do site:* ${d.total}`,
    d.notes ? '' : null,
    d.notes ? `*Observações:* ${d.notes}` : null
  ].filter(x => x !== null).join('\n');

  async function sendEmail(d) {
    if (!C.web3formsKey) return 'off';
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: C.web3formsKey,
          subject: `Novo pedido de orçamento: ${d.name} (${d.dateShort})`,
          from_name: `Site ${C.businessName}`,
          replyto: d.email || undefined,
          Nome: d.name,
          WhatsApp: d.phone,
          'E-mail': d.email || '—',
          Data: d.dateLong,
          Local: d.place,
          Evento: d.type,
          Pacote: d.pkg,
          'Horas extras': d.hours,
          Extras: d.extras || 'nenhum',
          Estimativa: d.total,
          'Observações': d.notes || '—'
        })
      });
      const json = await res.json().catch(() => ({}));
      return res.ok && json.success !== false ? 'ok' : 'fail';
    } catch (err) {
      console.warn('[site] E-mail failed:', err);
      return 'fail';
    }
  }

  function showStatus(box, kind, text, opts = {}) {
    box.className = kind;
    box.replaceChildren();
    const p = document.createElement('p');
    p.textContent = text;
    box.appendChild(p);
    if (opts.link) {
      const a = document.createElement('a');
      a.href = opts.link;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Abrir o WhatsApp de novo';
      box.appendChild(a);
    }
    if (opts.preview) {
      const pre = document.createElement('pre');
      pre.textContent = opts.preview;
      box.appendChild(pre);
    }
  }

  function initForm(form, calc, cal) {
    const status = $('#msg', form);
    const submit = $('button[type="submit"]', form);
    const phone = $('#f-phone', form);
    const date = $('#f-date', form);
    let tried = false;

    date.min = iso(minDate());
    date.max = iso(maxDate());
    if (phone) phone.addEventListener('input', () => { phone.value = maskPhone(phone.value); });

    // After the first submit attempt, re-check fields as people fix them.
    form.addEventListener('input', e => { if (tried && rules[e.target.id]) check(e.target); });
    form.addEventListener('change', e => { if (rules[e.target.id] && (tried || e.target.id === 'f-date')) check(e.target); });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (form.elements.botcheck && form.elements.botcheck.checked) return; // spam trap
      tried = true;

      const bad = Object.keys(rules).map(id => $('#' + id, form)).filter(el => el && !check(el));
      if (bad.length) {
        bad[0].focus();
        showStatus(status, 'error', 'Confira os campos destacados.');
        return;
      }

      const data = collect(form, calc());
      const text = waMessage(data);
      const link = waLink(text);

      // Open WhatsApp right away, inside the click, so browsers don't block it.
      if (link) window.open(link, '_blank', 'noopener');

      submit.disabled = true;
      showStatus(status, 'busy', 'Enviando…');
      const mail = await sendEmail(data);
      submit.disabled = false;

      if (link && mail === 'ok') showStatus(status, 'ok', 'Pronto! Abrimos o WhatsApp com o seu pedido: é só tocar em enviar. Também recebemos uma cópia por e-mail.', { link });
      else if (link && mail === 'off') showStatus(status, 'ok', 'Pronto! Abrimos o WhatsApp com o seu pedido: é só tocar em enviar.', { link });
      else if (link) showStatus(status, 'ok', 'Abrimos o WhatsApp com o seu pedido: toque em enviar para confirmar. (A cópia por e-mail não pôde ser enviada.)', { link });
      else if (mail === 'ok') showStatus(status, 'ok', 'Pedido enviado! Respondemos com a disponibilidade e o orçamento em até um dia útil.');
      else if (mail === 'fail') showStatus(status, 'error', 'Não conseguimos enviar agora. Tente de novo em instantes ou fale com a gente pelo telefone.');
      else showStatus(status, 'preview', 'Modo de prévia: o WhatsApp e o e-mail ainda não foram configurados. Esta é a mensagem que seria enviada:', { preview: text });
    });

    loadBooked().then(ok => {
      cal.render();
      if (!ok) cal.note('Não foi possível carregar a agenda agora. Envie o pedido e confirmamos a data.');
      if (date.value) check(date);
    });
  }

  /* ---------- start ---------- */
  initMenu();
  initFloat();
  const form = $('#f');
  if (form) {
    const cal = initCalendar(form);
    const calc = initQuote(form);
    initForm(form, calc, cal);
  }
})();
