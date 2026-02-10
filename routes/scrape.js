const express = require('express');
const router = express.Router();
const { scrapeGoogleMaps } = require('../scraper/google-maps');
const db = require('../db/database');

// High-ticket business categories (priority search)
const HIGH_TICKET_CATEGORIES = [
    'law firm',
    'accounting firm',
    'medical clinic',
    'dental clinic',
    'architecture firm',
    'construction company',
    'real estate agency',
    'insurance agency',
    'consulting firm',
    'veterinary clinic'
];

// Other business categories (backup search)
const OTHER_CATEGORIES = [
    'physiotherapy',
    'psychology clinic',
    'interior design',
    'beauty salon',
    'spa',
    'barber shop',
    'gym',
    'yoga studio',
    'photography studio',
    'graphic design studio',
    'video production',
    'auto repair shop',
    'restaurant',
    'hotel',
    'wedding venue'
];

// POST /api/scrape — trigger Google Maps scraping
router.post('/', async (req, res) => {
    try {
        const { city, country, category, minRating = 4.0, maxResults = 20 } = req.body;

        if (!city || !country) {
            return res.status(400).json({ error: 'city and country are required' });
        }

        const parsedMinRating = parseFloat(minRating);
        const parsedMaxResults = parseInt(maxResults);

        // If category is specified, use normal scraping
        if (category) {
            console.log(`[API] Starting scrape: ${category} in ${city}, ${country} (min ${parsedMinRating}⭐, max ${parsedMaxResults})`);

            const leads = await scrapeGoogleMaps({
                city,
                country,
                category,
                minRating: parsedMinRating,
                maxResults: parsedMaxResults
            });

            if (leads.length === 0) {
                return res.json({ message: 'No businesses found without websites matching your criteria.', leads: [] });
            }

            const inserted = await db.insertLeads(leads);

            return res.json({
                message: `Found ${inserted.length} businesses without websites!`,
                leads: inserted
            });
        }

        // If no category, randomly pick one high-ticket category
        const randomCategory = HIGH_TICKET_CATEGORIES[Math.floor(Math.random() * HIGH_TICKET_CATEGORIES.length)];
        console.log(`[API] No category specified - randomly selected high-ticket: "${randomCategory}" in ${city}, ${country}`);

        const leads = await scrapeGoogleMaps({
            city,
            country,
            category: randomCategory,
            minRating: parsedMinRating,
            maxResults: parsedMaxResults
        });

        if (leads.length === 0) {
            return res.json({ message: 'No businesses found without websites matching your criteria.', leads: [] });
        }

        const inserted = await db.insertLeads(leads);

        res.json({
            message: `Found ${inserted.length} ${randomCategory} businesses without websites!`,
            leads: inserted
        });

    } catch (err) {
        console.error('[API] Scrape error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
