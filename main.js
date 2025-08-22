// Main JS dla strony i panelu admina (wykrywa kontekst po obecności elementów)
const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));

// Burger menu (użyte na wszystkich stronach)
const burger = $('#burger');
if (burger) {
  burger.addEventListener('click', () => {
    const nav = $('#site-nav');
    const expanded = burger.getAttribute('aria-expanded') === 'true';
    burger.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('nav--open');
  });
}

// Rok w stopce
const yearEl = $('#year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ===== Formularz wyceny na stronie głównej =====
const quoteForm = $('#quote-form');
if (quoteForm) {
  const statusEl = $('#quote-status');
  const setStatus = (msg, ok=true) => {
    statusEl.style.color = ok ? 'var(--ok)' : 'var(--err)';
    statusEl.textContent = msg;
  };
  quoteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Prosta walidacja
    const name = $('#q-name').value.trim();
    const email = $('#q-email').value.trim();
    const phone = $('#q-phone').value.trim();
    const project_type = $('#q-type').value;
    const budget = $('#q-budget').value;
    const message = $('#q-message').value.trim();
    $$('.error').forEach(el => el.textContent = '');

    let hasErr = false;
    if (!name) { $('[data-err-for="name"]').textContent = 'Podaj imię i nazwisko.'; hasErr = true; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $('[data-err-for="email"]').textContent = 'Podaj poprawny e‑mail.'; hasErr = true; }
    if (hasErr) return;

    // Wysyłka
    setStatus('Wysyłanie…', true);
    try {
      const res = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, project_type, budget, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Błąd podczas zapisu');
      setStatus('Dziękujemy! Skontaktujemy się wkrótce.');
      quoteForm.reset();
    } catch (err) {
      console.error(err);
      setStatus(err.message || 'Błąd. Spróbuj ponownie.', false);
    }
  });
}

// ===== Panel admina =====
const adminTableBody = $('#quotes-body');
if (adminTableBody) {
  const search = $('#search');
  const filter = $('#filter-status');
  const exportBtn = $('#export-csv');

  const load = async () => {
    const res = await fetch('/api/quotes');
    if (!res.ok) {
      const t = await res.text();
      adminTableBody.innerHTML = `<tr><td colspan="10"><strong>Błąd</strong>: ${t}</td></tr>`;
      return;
    }
    const data = await res.json();
    render(data);
    window.__quotes = data;
  };

  const render = (rows) => {
    const q = (search.value || '').toLowerCase();
    const f = filter.value;
    const filtered = rows.filter(r => {
      const inFilter = !f || r.status === f;
      const inSearch = !q || (r.name + ' ' + r.email + ' ' + (r.message||'') + ' ' + (r.project_type||'')).toLowerCase().includes(q);
      return inFilter && inSearch;
    });

    adminTableBody.innerHTML = '';
    if (!filtered.length) {
      adminTableBody.innerHTML = '<tr><td colspan="10">Brak rekordów.</td></tr>';
      return;
    }

    for (const r of filtered) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${r.id}</td>
        <td>${new Date(r.created_at).toLocaleString()}</td>
        <td>${escapeHtml(r.name)}</td>
        <td><a href="mailto:${escapeAttr(r.email)}">${escapeHtml(r.email)}</a></td>
        <td>${escapeHtml(r.phone || '')}</td>
        <td>${escapeHtml(r.project_type || '')}</td>
        <td>${escapeHtml(r.budget || '')}</td>
        <td style="max-width:380px">${escapeHtml(r.message || '')}</td>
        <td>
          <select data-id="${r.id}" class="status-select">
            ${['new','in_review','done','archived'].map(s => `<option value="${s}" ${s===r.status?'selected':''}>${statusLabel(s)}</option>`).join('')}
          </select>
        </td>
        <td>
          <button class="btn btn--ghost btn--sm" data-del="${r.id}" title="Usuń">🗑️</button>
        </td>
      `;
      adminTableBody.appendChild(tr);
    }
  };

  const statusLabel = (s) => ({
    new: 'Nowe',
    in_review: 'W trakcie',
    done: 'Zamknięte',
    archived: 'Zarchiwizowane',
  }[s] || s);

  const escapeHtml = (s='') => s.replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
  const escapeAttr = escapeHtml;

  // Delegacja zdarzeń
  document.addEventListener('change', async (e) => {
    const sel = e.target.closest('.status-select');
    if (!sel) return;
    const id = sel.getAttribute('data-id');
    const status = sel.value;
    try {
      const res = await fetch(`/api/quotes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error(await res.text());
      // odśwież w pamięci
      const item = (window.__quotes || []).find(x => String(x.id)===String(id));
      if (item) item.status = status;
    } catch (err) {
      alert('Nie udało się zmienić statusu: ' + (err.message || ''));
    }
  });

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del]');
    if (!btn) return;
    const id = btn.getAttribute('data-del');
    if (!confirm('Na pewno usunąć rekord #' + id + '?')) return;
    try {
      const res = await fetch(`/api/quotes/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await res.text());
      // usuń z DOM
      btn.closest('tr')?.remove();
    } catch (err) {
      alert('Nie udało się usunąć: ' + (err.message || ''));
    }
  });

  search?.addEventListener('input', () => render(window.__quotes || []));
  filter?.addEventListener('change', () => render(window.__quotes || []));

  exportBtn?.addEventListener('click', () => {
    const rows = window.__quotes || [];
    const head = ['id','created_at','name','email','phone','project_type','budget','message','status'];
    const lines = [head.join(',')];
    for (const r of rows) {
      const vals = head.map(k => `"${String(r[k]??'').replace(/"/g,'""')}"`);
      lines.push(vals.join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zapytania.csv';
    a.click();
    URL.revokeObjectURL(url);
  });

  load();
}
