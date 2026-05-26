# UPYOG Property Tax Analytics Dashboard

A responsive, multi-tenant Property Tax Analytics Dashboard built for the NUDM UPYOG platform. It provides dynamic KPIs, live charts, and a powerful AI Assistant that answers queries about the 10,000+ property records across 10 Indian cities.

## ✨ Features

- **Multi-Tenant Support**: Filter the entire dashboard by any of the 10 cities, or view "All Cities" at a glance.
- **Dynamic KPI Dashboard**: Real-time cards showing Total Registrations, Approved Properties, Rejected Properties, and Total Collection (in INR).
- **Interactive Comparison Chart**: 
  - City-wise collection breakdown (when viewing All Cities).
  - Ward-wise granular collection breakdown (when a specific city is selected).
- **AI Chat Assistant**: A floating, contextual AI Assistant powered by Groq's LLaMA 3.1 model. It is capable of answering complex analytical questions about any city or ward.
- **Premium Aesthetics**: Built with a sleek, glassmorphism-inspired UI supporting System, Light, and Dark modes.

---

## 🚀 Setup Instructions

Follow these steps to get the project running locally.

### Prerequisites

- [Node.js](https://nodejs.org/en/) (v16 or higher recommended)
- A free API key from [Groq](https://console.groq.com/keys) (required for the AI Assistant).

### 1. Installation

Clone or download the repository, then navigate to the project directory:

```bash
cd property-tax-dashboard
npm install
```

### 2. Environment Configuration

Create a `.env` file in the root directory of the project (`property-tax-dashboard/.env`) and add your Groq API Key:

```env
VITE_GROQ_API_KEY=your_groq_api_key_here
```
*(Note: Never commit your `.env` file to version control. It is already added to `.gitignore` by default).*

### 3. Start the Development Server

Run the following command to start the Vite development server:

```bash
npm run dev
```

Open your browser and navigate to `http://localhost:5173/` to view the dashboard!

---

## 🛠️ Tech Stack

- **Frontend Framework**: React 19 (via Vite)
- **Styling**: Vanilla CSS with CSS Variables for dynamic theming (Light/Dark/System)
- **Charting**: Recharts
- **Icons**: Lucide React
- **AI Integration**: Groq SDK (`llama-3.1-8b-instant`)

## 📂 Project Structure

- `src/App.jsx` — Core application logic, AI state management, and main UI layout.
- `src/App.css` — Global design tokens, responsive breakpoints, and UI styling.
- `src/properties.json` — The provided 1,000 property records dataset.

---
*Built for the NUDM Intern Assessment 2026*
