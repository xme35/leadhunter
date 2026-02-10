/* ============================================
   LeadHunter — Frontend Logic
   ============================================ */

// State
let currentLeads = [];

// ============ Init ============
document.addEventListener('DOMContentLoaded', () => {
    // Slider live values
    document.getElementById('minRating').addEventListener('input', (e) => {
        document.getElementById('ratingValue').textContent = parseFloat(e.target.value).toFixed(1) + '⭐';
    });
    document.getElementById('maxResults').addEventListener('input', (e) => {
        document.getElementById('maxResultsValue').textContent = e.target.value;
    });

    // Load existing leads
    loadLeads();
});

// ============ Search / Scrape ============
async function handleSearch(e) {
    e.preventDefault();

    const city = document.getElementById('city').value.trim();
    const country = document.getElementById('country').value.trim();
    const category = document.getElementById('category').value;
    const minRating = parseFloat(document.getElementById('minRating').value);
    const maxResults = parseInt(document.getElementById('maxResults').value);

    if (!city || !country) {
        showToast('Please fill in city and country', 'error');
        return;
    }

    const btn = document.getElementById('searchBtn');
    setButtonLoading(btn, true, 'Scraping Google Maps...');

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5 * 60 * 1000); // 5 min timeout

        const res = await fetch('/api/scrape', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ city, country, category, minRating, maxResults }),
            signal: controller.signal
        });
        clearTimeout(timeout);

        const data = await res.json();

        if (!res.ok) throw new Error(data.error || 'Scraping failed');

        if (data.leads && data.leads.length > 0) {
            showToast(data.message, 'success');
            await loadLeads();
        } else {
            showToast('No businesses found without websites. Try different criteria.', 'info');
        }
    } catch (err) {
        showToast(`Error: ${err.message}`, 'error');
    } finally {
        setButtonLoading(btn, false, 'Search Google Maps');
    }
}

// ============ Leads Management ============
async function loadLeads() {
    try {
        const res = await fetch('/api/leads');
        const data = await res.json();
        currentLeads = data.leads || [];
        renderLeadsTable();
    } catch (err) {
        console.error('Failed to load leads:', err);
    }
}

function renderLeadsTable() {
    const section = document.getElementById('resultsSection');
    const tbody = document.getElementById('leadsBody');
    const countBadge = document.getElementById('leadCount');

    if (currentLeads.length === 0) {
        section.style.display = 'none';
        return;
    }

    section.style.display = 'block';
    countBadge.textContent = currentLeads.length;

    tbody.innerHTML = currentLeads.map((lead, index) => `
    <tr data-id="${lead.id}">
      <td class="td-check">${index + 1}</td>
      <td>
        <div class="lead-name">${escHtml(lead.name)}</div>
        <div class="lead-category">${escHtml(lead.category || '')}</div>
      </td>
      <td><span class="rating-badge">${lead.rating ? lead.rating.toFixed(1) : '—'}⭐</span></td>
      <td>${lead.review_count || 0}</td>
      <td><div class="lead-address" title="${escHtml(lead.address || '')}">${escHtml(lead.address || '—')}</div></td>
      <td><span class="lead-phone">${escHtml(lead.phone || '—')}</span></td>
      <td><span class="status-badge status-${lead.email_status}">${formatStatus(lead.email_status)}</span></td>
      <td>
        <div class="lead-actions">
          ${lead.phone ?
            (lead.email_status === 'contacted') ?
              `<button class="btn btn-sm btn-success" onclick="markAsContacted(${lead.id})" title="Undo - Back to Pending"><i data-lucide="phone-off"></i></button>` :
              `<button class="btn btn-sm btn-success" onclick="markAsContacted(${lead.id})" title="Called - Mark as Contacted"><i data-lucide="phone"></i></button>` :
            `<button class="btn btn-sm btn-outline" disabled title="No phone number"><i data-lucide="phone-x"></i></button>`
          }
          <button class="btn btn-sm btn-danger" onclick="removeLead(${lead.id})" title="Remove"><i data-lucide="trash-2"></i></button>
        </div>
      </td>
    </tr>
  `).join('');

    // Re-initialize Lucide icons for dynamically added elements
    lucide.createIcons();
}

function formatStatus(status) {
    const map = {
        pending: '⏳ Pending',
        contacted: '📞 Contacted',
        generated: '✍️ Generated',
        drafted: '📨 Drafted',
        sent: '✅ Sent'
    };
    return map[status] || status;
}

async function markAsContacted(id) {
    try {
        const lead = currentLeads.find(l => l.id === id);
        if (!lead) return;

        // Toggle: if already contacted, revert to pending
        const newStatus = lead.email_status === 'contacted' ? 'pending' : 'contacted';

        const res = await fetch(`/api/leads/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email_status: newStatus })
        });

        if (!res.ok) throw new Error('Failed to update lead');

        // Update local lead data
        lead.email_status = newStatus;
        renderLeadsTable();

        const message = newStatus === 'contacted' ? 'Lead marked as contacted!' : 'Reverted to pending';
        showToast(message, 'success');
    } catch (err) {
        showToast('Failed to update lead status', 'error');
    }
}

async function removeLead(id) {
    try {
        await fetch(`/api/leads/${id}`, { method: 'DELETE' });
        currentLeads = currentLeads.filter(l => l.id !== id);
        renderLeadsTable();
        showToast('Lead removed', 'info');
    } catch (err) {
        showToast('Failed to remove lead', 'error');
    }
}

async function clearLeads() {
    if (!confirm('Remove all leads? This cannot be undone.')) return;
    try {
        await fetch('/api/leads', { method: 'DELETE' });
        currentLeads = [];
        renderLeadsTable();
        showToast('All leads cleared', 'info');
    } catch (err) {
        showToast('Failed to clear leads', 'error');
    }
}

// ============ UI Helpers ============
function setButtonLoading(btn, loading, text) {
    const textEl = btn.querySelector('.btn-text') || btn;
    const loaderEl = btn.querySelector('.btn-loader');

    if (loading) {
        btn.disabled = true;
        if (textEl !== btn) textEl.textContent = text;
        else btn.textContent = text;
        if (loaderEl) loaderEl.style.display = 'inline-block';
    } else {
        btn.disabled = false;
        if (textEl !== btn) textEl.textContent = text;
        else btn.textContent = text;
        if (loaderEl) loaderEl.style.display = 'none';
    }
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = { success: '✅', error: '❌', info: 'ℹ️' };
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> <span>${escHtml(message)}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        if (toast.parentNode) toast.remove();
    }, 4500);
}

function escHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
}
