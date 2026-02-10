const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { generateEmail, refineEmail } = require('../services/openrouter');
const { getSystemPrompt, getFreelancerInfo } = require('../services/email-templates');
const gmail = require('../services/gmail');

// POST /api/email/generate — generate AI email for a lead
router.post('/generate', async (req, res) => {
    try {
        const { leadId } = req.body;
        if (!leadId) return res.status(400).json({ error: 'leadId is required' });

        const lead = await db.getLeadById(parseInt(leadId));
        if (!lead) return res.status(404).json({ error: 'Lead not found' });

        const freelancerInfo = getFreelancerInfo();
        const systemPrompt = getSystemPrompt(lead.language || 'en', freelancerInfo);

        const email = await generateEmail(lead, systemPrompt);

        // Save generated email to lead
        await db.updateLead(lead.id, {
            email_subject: email.subject,
            email_body: email.body,
            email_status: 'generated'
        });

        res.json({
            subject: email.subject,
            body: email.body,
            lead
        });
    } catch (err) {
        console.error('[API] Email generation error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/email/generate-quick — generate email for CRM dashboard (no DB required)
router.post('/generate-quick', async (req, res) => {
    try {
        const { name, email } = req.body;
        if (!name || !email) {
            return res.status(400).json({ error: 'name and email are required' });
        }

        // Create a minimal lead object
        const lead = {
            name,
            email,
            category: 'Business',
            rating: 4.5,
            review_count: 0,
            city: 'Unknown',
            country: 'Unknown'
        };

        const freelancerInfo = getFreelancerInfo();
        const systemPrompt = getSystemPrompt('en', freelancerInfo);

        const emailContent = await generateEmail(lead, systemPrompt);

        res.json({
            subject: emailContent.subject,
            body: emailContent.body
        });
    } catch (err) {
        console.error('[API] Quick email generation error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/email/refine — refine email through chat
router.post('/refine', async (req, res) => {
    try {
        const { leadId, conversationHistory, refinement } = req.body;
        if (!leadId || !refinement) {
            return res.status(400).json({ error: 'leadId and refinement are required' });
        }

        const lead = await db.getLeadById(parseInt(leadId));
        if (!lead) return res.status(404).json({ error: 'Lead not found' });

        const freelancerInfo = getFreelancerInfo();
        const systemPrompt = getSystemPrompt(lead.language || 'en', freelancerInfo);

        const result = await refineEmail(
            conversationHistory || [],
            refinement,
            systemPrompt
        );

        // Update the lead with refined email
        await db.updateLead(lead.id, {
            email_subject: result.subject,
            email_body: result.body
        });

        res.json({
            subject: result.subject,
            body: result.body,
            message: result.message || 'Email updated!'
        });
    } catch (err) {
        console.error('[API] Email refinement error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/email/draft — push email to Gmail as draft
router.post('/draft', async (req, res) => {
    try {
        const { leadId, to, subject, body } = req.body;
        if (!to || !subject || !body) {
            return res.status(400).json({ error: 'to, subject, and body are required' });
        }

        const draft = await gmail.createDraft(to, subject, body);

        // Update lead status
        if (leadId) {
            await db.updateLead(parseInt(leadId), {
                email_to: to,
                email_subject: subject,
                email_body: body,
                email_status: 'drafted',
                gmail_draft_id: draft.id
            });
        }

        res.json({
            success: true,
            draftId: draft.id,
            message: 'Draft created in Gmail! Open Gmail to review and send.'
        });
    } catch (err) {
        console.error('[API] Draft creation error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/email/draft-bulk — create drafts for multiple leads
router.post('/draft-bulk', async (req, res) => {
    try {
        const { leads: leadData } = req.body;
        if (!leadData || !Array.isArray(leadData) || leadData.length === 0) {
            return res.status(400).json({ error: 'leads array is required' });
        }

        const results = [];
        for (const item of leadData) {
            try {
                const draft = await gmail.createDraft(item.to, item.subject, item.body);
                if (item.leadId) {
                    await db.updateLead(parseInt(item.leadId), {
                        email_to: item.to,
                        email_status: 'drafted',
                        gmail_draft_id: draft.id
                    });
                }
                results.push({ leadId: item.leadId, success: true, draftId: draft.id });
            } catch (err) {
                results.push({ leadId: item.leadId, success: false, error: err.message });
            }
        }

        res.json({ results });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Gmail Auth routes
// GET /api/auth/status — check if Gmail is connected
router.get('/auth/status', async (req, res) => {
    try {
        const authenticated = await gmail.isAuthenticated();
        res.json({ authenticated });
    } catch (err) {
        res.json({ authenticated: false });
    }
});

// GET /api/auth/url — get Gmail OAuth URL
router.get('/auth/url', (req, res) => {
    try {
        const url = gmail.getAuthUrl();
        res.json({ url });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/auth/callback — handle OAuth callback
router.get('/auth/callback', async (req, res) => {
    try {
        const { code } = req.query;
        if (!code) return res.status(400).send('Missing authorization code');

        await gmail.handleCallback(code);

        // Redirect back to the app with success
        res.send(`
      <html>
        <body style="background:#0a0e27;color:#fff;display:flex;justify-content:center;align-items:center;height:100vh;font-family:Inter,sans-serif;">
          <div style="text-align:center;">
            <h1>✅ Gmail Connected!</h1>
            <p>You can close this window and return to the app.</p>
            <script>setTimeout(() => window.close(), 2000);</script>
          </div>
        </body>
      </html>
    `);
    } catch (err) {
        console.error('[API] OAuth callback error:', err);
        res.status(500).send(`Authentication failed: ${err.message}`);
    }
});

module.exports = router;
