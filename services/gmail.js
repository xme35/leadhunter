/**
 * Gmail API service — OAuth2 flow + draft creation
 */

const { google } = require('googleapis');
const db = require('../db/database');

let oauth2Client = null;

function getOAuth2Client() {
    if (oauth2Client) return oauth2Client;

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/auth/callback';

    if (!clientId || !clientSecret) {
        throw new Error('Google OAuth2 credentials not set in .env (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET)');
    }

    oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    return oauth2Client;
}

/**
 * Generate the Google OAuth2 consent URL
 */
function getAuthUrl() {
    const client = getOAuth2Client();
    return client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        scope: [
            'https://www.googleapis.com/auth/gmail.compose',
            'https://www.googleapis.com/auth/gmail.modify'
        ]
    });
}

/**
 * Exchange authorization code for tokens
 */
async function handleCallback(code) {
    const client = getOAuth2Client();
    const { tokens } = await client.getToken(code);
    client.setCredentials(tokens);

    // Save tokens to database
    await db.saveAuthTokens({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expiry_date: tokens.expiry_date
    });

    return tokens;
}

/**
 * Load saved tokens and check if authenticated
 */
async function isAuthenticated() {
    try {
        const tokens = await db.getAuthTokens();
        if (!tokens || !tokens.access_token) return false;

        const client = getOAuth2Client();
        client.setCredentials({
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            expiry_date: tokens.expiry_date
        });

        // Check if token is expired and try to refresh
        if (tokens.expiry_date && tokens.expiry_date < Date.now()) {
            if (tokens.refresh_token) {
                const { credentials } = await client.refreshAccessToken();
                await db.saveAuthTokens({
                    access_token: credentials.access_token,
                    refresh_token: credentials.refresh_token,
                    expiry_date: credentials.expiry_date
                });
            } else {
                return false;
            }
        }

        return true;
    } catch {
        return false;
    }
}

/**
 * Ensure client has valid credentials loaded
 */
async function ensureCredentials() {
    const tokens = await db.getAuthTokens();
    if (!tokens || !tokens.access_token) {
        throw new Error('Not authenticated with Gmail. Please connect your Gmail account first.');
    }

    const client = getOAuth2Client();
    client.setCredentials({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expiry_date: tokens.expiry_date
    });

    return client;
}

/**
 * Create a Gmail draft
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} body - Email body (plain text)
 * @returns {Promise<Object>} Draft data including ID
 */
async function createDraft(to, subject, body) {
    const client = await ensureCredentials();
    const gmail = google.gmail({ version: 'v1', auth: client });

    // Build RFC 2822 email message
    const senderEmail = process.env.FREELANCER_EMAIL || '';
    const utf8Subject = `=?utf-8?B?${Buffer.from(subject).toString('base64')}?=`;

    const messageParts = [
        `From: ${process.env.FREELANCER_NAME || ''} <${senderEmail}>`,
        `To: ${to}`,
        `Subject: ${utf8Subject}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=utf-8',
        'Content-Transfer-Encoding: base64',
        '',
        Buffer.from(body).toString('base64')
    ];

    const rawMessage = messageParts.join('\r\n');
    const encodedMessage = Buffer.from(rawMessage)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

    const draft = await gmail.users.drafts.create({
        userId: 'me',
        requestBody: {
            message: {
                raw: encodedMessage
            }
        }
    });

    return {
        id: draft.data.id,
        messageId: draft.data.message?.id
    };
}

module.exports = {
    getAuthUrl,
    handleCallback,
    isAuthenticated,
    createDraft
};
