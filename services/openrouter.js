/**
 * OpenRouter API service for AI-powered email generation and refinement.
 */

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * Generate a cold email using OpenRouter AI
 * @param {Object} lead - Lead data
 * @param {string} systemPrompt - System prompt for tone/language
 * @returns {Promise<{subject: string, body: string}>}
 */
async function generateEmail(lead, systemPrompt) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    const model = process.env.OPENROUTER_MODEL || 'google/gemini-2.0-flash-001';

    if (!apiKey) {
        throw new Error('OPENROUTER_API_KEY is not set in .env');
    }

    const userPrompt = buildUserPrompt(lead);

    const response = await fetch(OPENROUTER_BASE_URL, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:3000',
            'X-Title': 'Lead Email Generator'
        },
        body: JSON.stringify({
            model,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.7,
            max_tokens: 1500
        })
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenRouter API error: ${response.status} — ${err}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
        throw new Error('Empty response from OpenRouter');
    }

    return parseEmailResponse(content);
}

/**
 * Refine an existing email through conversational feedback
 * @param {Array} conversationHistory - Previous messages [{role, content}]
 * @param {string} refinement - User's refinement request
 * @param {string} systemPrompt - System prompt
 * @returns {Promise<{subject: string, body: string, message: string}>}
 */
async function refineEmail(conversationHistory, refinement, systemPrompt) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    const model = process.env.OPENROUTER_MODEL || 'google/gemini-2.0-flash-001';

    if (!apiKey) {
        throw new Error('OPENROUTER_API_KEY is not set in .env');
    }

    const messages = [
        { role: 'system', content: systemPrompt + '\n\nThe user will ask you to refine the email. Always respond with the FULL updated email in the same JSON format: {"subject": "...", "body": "..."}. After the JSON, you can add a brief friendly message explaining what you changed.' },
        ...conversationHistory,
        { role: 'user', content: refinement }
    ];

    const response = await fetch(OPENROUTER_BASE_URL, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:3000',
            'X-Title': 'Lead Email Generator'
        },
        body: JSON.stringify({
            model,
            messages,
            temperature: 0.7,
            max_tokens: 1500
        })
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenRouter API error: ${response.status} — ${err}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
        throw new Error('Empty response from OpenRouter');
    }

    const email = parseEmailResponse(content);
    // Extract any message after the JSON
    const jsonMatch = content.match(/\{[\s\S]*?\}/);
    let message = '';
    if (jsonMatch) {
        message = content.substring(jsonMatch.index + jsonMatch[0].length).trim();
    }

    return { ...email, message };
}

function buildUserPrompt(lead) {
    return `Generate a cold email for this business:

Business Name: ${lead.name}
Category: ${lead.category}
Rating: ${lead.rating}⭐ (${lead.review_count || lead.reviewCount || 0} reviews)
City: ${lead.city}
Country: ${lead.country}

This business does NOT have a website. I am a freelance website builder offering to create one for them.

Respond ONLY with a JSON object: {"subject": "email subject here", "body": "email body here"}
Use \\n for line breaks in the body.`;
}

function parseEmailResponse(content) {
    // Try to find JSON in the response
    const jsonMatch = content.match(/\{[\s\S]*?"subject"[\s\S]*?"body"[\s\S]*?\}/);
    if (jsonMatch) {
        try {
            const parsed = JSON.parse(jsonMatch[0]);
            return {
                subject: parsed.subject || 'Website Proposal',
                body: (parsed.body || '').replace(/\\n/g, '\n')
            };
        } catch { }
    }

    // Fallback: try to parse the entire content as JSON
    try {
        const parsed = JSON.parse(content);
        return {
            subject: parsed.subject || 'Website Proposal',
            body: (parsed.body || '').replace(/\\n/g, '\n')
        };
    } catch { }

    // Last resort: use the content as the body
    return {
        subject: 'Website Proposal',
        body: content
    };
}

module.exports = { generateEmail, refineEmail };
