/* ============================================
   History Page — View all contacted leads
   ============================================ */

let allHistoryLeads = [];
let filteredLeads = [];

document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
});

async function loadHistory() {
    try {
        const res = await fetch('/api/leads');
        const data = await res.json();

        // Filter to only show non-pending leads (contacted, generated, drafted, sent)
        allHistoryLeads = (data.leads || []).filter(lead => lead.email_status !== 'pending');
        filteredLeads = [...allHistoryLeads];

        renderHistoryTable();
    } catch (err) {
        console.error('Failed to load history:', err);
        document.getElementById('historyBody').innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px; color: var(--error);">
                    Failed to load history
                </td>
            </tr>
        `;
    }
}

function renderHistoryTable() {
    const tbody = document.getElementById('historyBody');

    if (filteredLeads.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px; color: var(--text-secondary);">
                    No contact history found
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filteredLeads.map((lead, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>
                <div class="lead-name">${escHtml(lead.name)}</div>
            </td>
            <td>${escHtml(lead.category || '—')}</td>
            <td>
                <span class="status-badge status-${lead.email_status}">${formatStatus(lead.email_status)}</span>
            </td>
            <td>
                ${lead.email_to ? `<i data-lucide="mail" style="width: 14px; height: 14px; vertical-align: middle;"></i> ${escHtml(lead.email_to)}` :
                  lead.phone ? `<i data-lucide="phone" style="width: 14px; height: 14px; vertical-align: middle;"></i> ${escHtml(lead.phone)}` :
                  '—'}
            </td>
            <td style="color: var(--text-secondary); font-size: 13px;">
                ${formatDate(lead.updated_at || lead.created_at)}
            </td>
        </tr>
    `).join('');

    // Re-initialize Lucide icons
    lucide.createIcons();
}

function applyDateFilter() {
    const dateFrom = document.getElementById('dateFrom').value;
    const dateTo = document.getElementById('dateTo').value;

    if (!dateFrom && !dateTo) {
        filteredLeads = [...allHistoryLeads];
        renderHistoryTable();
        return;
    }

    filteredLeads = allHistoryLeads.filter(lead => {
        const leadDate = new Date(lead.updated_at || lead.created_at);

        if (dateFrom && dateTo) {
            const from = new Date(dateFrom);
            const to = new Date(dateTo);
            to.setHours(23, 59, 59, 999); // Include entire end date
            return leadDate >= from && leadDate <= to;
        } else if (dateFrom) {
            const from = new Date(dateFrom);
            return leadDate >= from;
        } else if (dateTo) {
            const to = new Date(dateTo);
            to.setHours(23, 59, 59, 999);
            return leadDate <= to;
        }
        return true;
    });

    renderHistoryTable();
}

function clearDateFilter() {
    document.getElementById('dateFrom').value = '';
    document.getElementById('dateTo').value = '';
    filteredLeads = [...allHistoryLeads];
    renderHistoryTable();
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

function formatDate(dateString) {
    if (!dateString) return '—';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
}

function escHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
}
