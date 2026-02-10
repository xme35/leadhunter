const { chromium } = require('playwright');

/**
 * Random delay between min and max milliseconds (human-like behavior)
 */
function randomDelay(min = 1500, max = 3500) {
    const ms = Math.floor(Math.random() * (max - min + 1)) + min;
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Scrapes Google Maps for businesses matching criteria, filtering for those WITHOUT websites.
 *
 * Uses the hybrid approach (best practice):
 *   1. Search and scroll to load results in the feed
 *   2. Collect all unique detail URLs from the feed
 *   3. Visit each URL directly to extract full data
 *
 * @param {Object} options
 * @param {string} options.city - City to search in
 * @param {string} options.country - Country name
 * @param {string} options.category - Business category (e.g., "dental clinic")
 * @param {number} options.minRating - Minimum star rating (e.g., 4.0)
 * @param {number} options.maxResults - Max number of results to return
 * @returns {Promise<Array>} Array of lead objects
 */
async function scrapeGoogleMaps({ city, country, category, minRating = 4.0, maxResults = 20 }) {
    const searchQuery = `${category} in ${city}, ${country}`;
    console.log(`[Scraper] Searching: "${searchQuery}"`);

    const browser = await chromium.launch({
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled'
        ]
    });

    const context = await browser.newContext({
        viewport: { width: 1920, height: 1080 },
        locale: 'en-US',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        extraHTTPHeaders: {
            'Accept-Language': 'en-US,en;q=0.9'
        }
    });

    // Pre-set consent cookie to skip GDPR dialog
    await context.addCookies([{
        name: 'CONSENT',
        value: 'YES+cb.20231122-08-p0.en+FX+410',
        domain: '.google.com',
        path: '/'
    }]);

    const page = await context.newPage();
    const leads = [];

    try {
        // ── Step 1: Navigate and search ──
        const encodedQuery = encodeURIComponent(searchQuery);
        await page.goto(`https://www.google.com/maps/search/${encodedQuery}?hl=en`, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        });
        await randomDelay(2000, 3000);

        // Handle consent dialog if it still appears (fallback)
        try {
            const consentBtn = page.locator('button:has-text("Accept all"), button:has-text("Aceitar tudo")');
            if (await consentBtn.count() > 0) {
                await consentBtn.first().click({ timeout: 3000 });
                await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
                await randomDelay(1500, 2500);
            }
        } catch {
            // No consent dialog
        }

        // ── Step 2: Wait for the results feed ──
        let feedFound = false;
        try {
            await page.waitForSelector('div[role="feed"]', { state: 'visible', timeout: 15000 });
            feedFound = true;
        } catch {
            console.log('[Scraper] No results feed found — possibly no results or different layout');
        }

        if (!feedFound) {
            await browser.close();
            return [];
        }

        const feed = page.locator('div[role="feed"]');

        // ── Step 3: Scroll the feed to load more results ──
        let previousCount = 0;
        let noNewResultsCount = 0;
        const maxScrollAttempts = 20;
        // Load enough results: we need extras because many will have websites
        const targetLoad = maxResults * 5;

        console.log('[Scraper] Scrolling to load results...');
        for (let i = 0; i < maxScrollAttempts; i++) {
            await feed.first().evaluate(el => el.scrollTop = el.scrollHeight);
            await randomDelay(1500, 2500);

            const currentCount = await page.locator('a.hfpxzc').count();

            if (currentCount >= targetLoad) {
                console.log(`[Scraper] Loaded ${currentCount} results (target reached)`);
                break;
            }

            if (currentCount === previousCount) {
                noNewResultsCount++;
                if (noNewResultsCount >= 3) {
                    console.log(`[Scraper] No new results after 3 scroll attempts. Total: ${currentCount}`);
                    break;
                }
            } else {
                noNewResultsCount = 0;
                previousCount = currentCount;
            }
        }

        // ── Step 4: Collect all unique detail URLs from the feed ──
        const detailLinks = page.locator('a.hfpxzc');
        const linkCount = await detailLinks.count();
        const detailUrls = [];
        const seenUrls = new Set();

        for (let i = 0; i < linkCount; i++) {
            const href = await detailLinks.nth(i).getAttribute('href');
            if (href && !seenUrls.has(href)) {
                seenUrls.add(href);
                detailUrls.push(href);
            }
        }

        console.log(`[Scraper] Collected ${detailUrls.length} unique business URLs. Visiting each...`);

        // ── Step 5: Visit each detail URL and extract data ──
        for (let i = 0; i < detailUrls.length; i++) {
            if (leads.length >= maxResults) break;

            try {
                const url = detailUrls[i];
                await page.goto(url + '&hl=en', {
                    waitUntil: 'domcontentloaded',
                    timeout: 30000
                });
                // Wait for the detail panel to render
                await page.waitForSelector('h1', { timeout: 10000 }).catch(() => {});
                await randomDelay(1500, 2500);

                // Extract business name
                let name = '';
                try {
                    const nameEl = page.locator('h1').first();
                    name = await nameEl.textContent({ timeout: 3000 });
                    name = name?.trim() || '';
                } catch {
                    console.log(`[Scraper] Could not get name for URL ${i + 1}, skipping`);
                    continue;
                }

                if (!name) continue;

                // Check for website — KEY filter
                // a[data-item-id="authority"] is the most reliable selector
                let hasWebsite = false;
                try {
                    const websiteEl = page.locator('a[data-item-id="authority"]');
                    hasWebsite = (await websiteEl.count()) > 0;
                } catch {
                    hasWebsite = false;
                }

                if (hasWebsite) {
                    console.log(`[Scraper] Skipping "${name}" — has website`);
                    continue;
                }

                // Extract rating
                let rating = 0;
                let reviewCount = 0;
                try {
                    const ratingEl = page.locator('div.F7nice span[aria-hidden="true"]').first();
                    const ratingText = await ratingEl.textContent({ timeout: 2000 });
                    rating = parseFloat(ratingText.replace(',', '.')) || 0;
                } catch { }

                try {
                    const reviewEl = page.locator('span[aria-label*="review"], span[aria-label*="avali"]').first();
                    const reviewLabel = await reviewEl.getAttribute('aria-label', { timeout: 2000 });
                    if (reviewLabel) {
                        const reviewMatch = reviewLabel.match(/[\d,.]+/);
                        if (reviewMatch) {
                            reviewCount = parseInt(reviewMatch[0].replace(/[,.]/g, '')) || 0;
                        }
                    }
                } catch { }

                // Skip if below minimum rating (but allow 0 = no rating listed)
                if (rating > 0 && rating < minRating) {
                    console.log(`[Scraper] Skipping "${name}" — rating ${rating} below ${minRating}`);
                    continue;
                }

                // Extract address
                let address = '';
                try {
                    const addressBtn = page.locator('button[data-item-id="address"]');
                    if (await addressBtn.count() > 0) {
                        const addressDiv = addressBtn.locator('div.fontBodyMedium').first();
                        address = await addressDiv.textContent({ timeout: 2000 });
                        address = address?.trim() || '';
                    }
                } catch { }

                // Extract phone
                let phone = '';
                try {
                    const phoneBtn = page.locator('button[data-item-id*="phone:tel:"]');
                    if (await phoneBtn.count() > 0) {
                        const phoneDiv = phoneBtn.locator('div.fontBodyMedium').first();
                        phone = await phoneDiv.textContent({ timeout: 2000 });
                        phone = phone?.trim() || '';
                    }
                } catch { }

                const lead = {
                    name,
                    category,
                    rating,
                    reviewCount,
                    address,
                    phone,
                    city,
                    country,
                    language: country.toLowerCase() === 'portugal' ? 'pt' : 'en',
                    hasWebsite: false,
                    searchQuery
                };

                leads.push(lead);
                console.log(`[Scraper] ✅ Lead #${leads.length}: "${lead.name}" (${lead.rating}⭐, ${lead.reviewCount} reviews, no website)`);

            } catch (err) {
                console.log(`[Scraper] Error processing URL ${i + 1}: ${err.message}`);
                continue;
            }
        }

    } catch (err) {
        console.error(`[Scraper] Fatal error: ${err.message}`);
    } finally {
        await browser.close();
    }

    console.log(`[Scraper] Done! Found ${leads.length} leads without websites.`);
    return leads;
}

module.exports = { scrapeGoogleMaps };
