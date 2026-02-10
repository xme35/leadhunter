const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/leads — list all leads
router.get('/', async (req, res) => {
    try {
        const filters = {};
        if (req.query.status) filters.status = req.query.status;
        if (req.query.city) filters.city = req.query.city;
        if (req.query.category) filters.category = req.query.category;
        if (req.query.minRating) filters.minRating = parseFloat(req.query.minRating);
        if (req.query.limit) filters.limit = parseInt(req.query.limit);

        const leads = await db.getLeads(filters);
        res.json({ leads });
    } catch (err) {
        console.error('[API] Get leads error:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/leads/:id — get single lead
router.get('/:id', async (req, res) => {
    try {
        const lead = await db.getLeadById(parseInt(req.params.id));
        if (!lead) return res.status(404).json({ error: 'Lead not found' });
        res.json({ lead });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/leads/:id — update a lead
router.put('/:id', async (req, res) => {
    try {
        const result = await db.updateLead(parseInt(req.params.id), req.body);
        res.json({ success: true, changes: result.changes });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PATCH /api/leads/:id — partial update of a lead
router.patch('/:id', async (req, res) => {
    try {
        const result = await db.updateLead(parseInt(req.params.id), req.body);
        res.json({ success: true, changes: result.changes });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/leads/:id — delete a lead
router.delete('/:id', async (req, res) => {
    try {
        const result = await db.deleteLead(parseInt(req.params.id));
        res.json({ success: true, changes: result.changes });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/leads — delete all leads
router.delete('/', async (req, res) => {
    try {
        const result = await db.deleteAllLeads();
        res.json({ success: true, changes: result.changes });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
