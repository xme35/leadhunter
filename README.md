# 🎯 LeadHunter

> **Automated Google Maps Lead Scraper for Local Businesses**
> Find local businesses without websites and track your outreach calls.

Perfect for freelance web developers, agencies, and digital marketers looking to acquire new clients through cold calling.

---

## ✨ Features

### 🔍 **Smart Lead Discovery**
- **Google Maps Scraping** — Automated browser automation with Playwright
- **Filter by Category** — Search specific niches (dental clinics, law firms, restaurants, etc.)
- **High-Ticket Priority** — Smart category selection prioritizing valuable business types
- **Quality Filters** — Minimum rating and review count filters
- **No Website Detection** — Automatically filters out businesses that already have websites
- **Phone Number Collection** — Extracts phone numbers for cold calling

### 📊 **Lead Management & Tracking**
- **Status Tracking** — Pending → Contacted
- **Contact History** — Dedicated page to view all contacted leads
- **Date Filtering** — Filter contacted leads by date range
- **One-Click Toggle** — Mark leads as contacted/pending with phone button
- **Clean Interface** — Simple, professional UI for managing your pipeline

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ ([Download](https://nodejs.org/))

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/leadhunter.git
   cd leadhunter
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment** (optional)
   ```bash
   cp .env.example .env
   ```

   Edit `.env` if you want to change the port:
   ```env
   PORT=3000
   ```

4. **Start the server**
   ```bash
   npm start
   ```

5. **Open in browser**
   ```
   http://localhost:3000
   ```

---

## 📖 Usage Guide

### 1. **Search for Leads**
- Enter **City** and **Country** (required)
- Select a **Business Category** (optional — will randomly pick high-ticket if empty)
- Set **Minimum Rating** and **Max Results**
- Click **Search Google Maps**
- Wait while Playwright scrapes Google Maps (runs invisibly in background)

### 2. **Review Leads**
- View all found businesses in a clean table
- See rating, reviews, address, phone number, and status
- **Green Phone Icon** — Click to mark as contacted
- **Phone-Off Icon** — Already contacted, click to undo

### 3. **Track Your Calls**
- Navigate to **Contacted Leads** page
- Filter by date range to see your outreach history
- All contacted leads are tracked automatically

---

## 🏗️ Tech Stack

- **Backend:** Node.js, Express
- **Database:** SQLite (via sql.js)
- **Scraping:** Playwright (headless browser automation)
- **Frontend:** Vanilla JavaScript, Modern CSS
- **Icons:** Lucide Icons

---

## 📁 Project Structure

```
leadhunter/
├── server.js              # Main Express server
├── routes/
│   ├── scrape.js         # Google Maps scraping endpoint
│   └── leads.js          # Lead CRUD operations
├── scraper/
│   └── google-maps.js    # Playwright scraping logic
├── db/
│   └── database.js       # SQLite database operations
├── public/
│   ├── index.html        # Main application
│   ├── history.html      # Contacted leads page
│   ├── app.js            # Frontend logic
│   ├── history.js        # History page logic
│   └── styles.css        # UI styling
├── .env.example          # Environment template
└── package.json          # Dependencies
```

---

## 🔐 Security & Privacy

### ⚠️ **IMPORTANT: Never commit sensitive data**

The following files contain **confidential information** and are automatically ignored by Git:

- `leads.db` — Your scraped lead data
- `*.log` — Server logs
- `.env` — Environment configuration

**Before sharing:**
1. Ensure `leads.db` is never committed ✅
2. Keep your lead data private ✅
3. Review `.gitignore` before pushing ✅

---

## 🛡️ Legal & Ethical Use

### ✅ **Allowed Use Cases:**
- Legitimate business development and client acquisition
- Offering genuine value to businesses without online presence
- Ethical cold calling with personalized, relevant pitches

### ⛔ **Prohibited:**
- Spam or harassment
- Violating Google Maps Terms of Service
- Harvesting data for resale or malicious purposes
- Scraping at excessive rates that could harm Google's services

**Use responsibly:** Always comply with GDPR, local telemarketing laws, and respect business privacy. Be professional and courteous in your outreach.

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [Playwright](https://playwright.dev/) — Reliable web scraping
- [Lucide Icons](https://lucide.dev/) — Beautiful icon set
- [Express.js](https://expressjs.com/) — Web framework

---

## 💬 Support

If you find this project helpful, consider:
- ⭐ Starring the repository
- 🐛 Reporting bugs via Issues
- 💡 Suggesting new features
- 📢 Sharing with others

---

**Built with ❤️ for freelancers and agencies**
