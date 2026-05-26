import { useState, useMemo, useRef, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell } from 'recharts';
import { Building2, CheckCircle2, XCircle, IndianRupee, Send, Bot, Moon, Sun, Monitor, X, MessageSquare } from 'lucide-react';
import Groq from "groq-sdk";
import './App.css';

const ALL_CITIES = 'All Cities';

function App() {
  const [propertyData, setPropertyData] = useState([]);
  const [selectedTenant, setSelectedTenant] = useState(ALL_CITIES);
  const [theme, setTheme] = useState('system');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    { role: 'ai', content: 'Hello! I am your AI assistant for the Property Tax Dashboard. Ask me anything about the data!' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  // Fetch properties.json on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await fetch('/properties.json');
        const data = await res.json();
        setPropertyData(data);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    loadData();
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Handle system theme changes
  useEffect(() => {
    const applyTheme = () => {
      if (theme === 'system') {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
      } else {
        document.documentElement.setAttribute('data-theme', theme);
      }
    };

    applyTheme();

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyTheme();
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [theme]);

  // Extract unique tenants
  const tenants = useMemo(() => {
    const unique = [...new Set(propertyData.map(p => p.tenant))].sort();
    return [ALL_CITIES, ...unique];
  }, [propertyData]);

  // Filter data for KPIs
  const filteredData = useMemo(() => {
    if (selectedTenant === ALL_CITIES) return propertyData;
    return propertyData.filter(p => p.tenant === selectedTenant);
  }, [propertyData, selectedTenant]);

  // Compute KPIs
  const kpis = useMemo(() => {
    let totalRegistered = filteredData.length;
    let totalApproved = 0;
    let totalRejected = 0;
    let totalCollection = 0;

    filteredData.forEach(p => {
      if (p.status === 'Approved') totalApproved++;
      if (p.status === 'Rejected') totalRejected++;
      totalCollection += p.collection_inr || 0;
    });

    return { totalRegistered, totalApproved, totalRejected, totalCollection };
  }, [filteredData]);

  // Data for Chart (City-wise or Ward-wise)
  const chartData = useMemo(() => {
    if (selectedTenant === ALL_CITIES) {
      const cityTotals = {};
      propertyData.forEach(p => {
        if (!cityTotals[p.tenant]) {
          cityTotals[p.tenant] = { name: p.tenant, collection: 0, properties: 0 };
        }
        cityTotals[p.tenant].collection += p.collection_inr || 0;
        cityTotals[p.tenant].properties += 1;
      });
      return Object.values(cityTotals).sort((a, b) => b.collection - a.collection);
    } else {
      const wardTotals = {};
      filteredData.forEach(p => {
        if (!wardTotals[p.ward]) {
          wardTotals[p.ward] = { name: p.ward, collection: 0, properties: 0 };
        }
        wardTotals[p.ward].collection += p.collection_inr || 0;
        wardTotals[p.ward].properties += 1;
      });
      return Object.values(wardTotals).sort((a, b) => a.name.localeCompare(b.name));
    }
  }, [filteredData, selectedTenant]);

  // Format currency
  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(value);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isLoading) return;

    const userMessage = chatInput.trim();
    setChatInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      // Build summary context for ALL cities including wards
      const cityTotals = {};
      propertyData.forEach(p => {
        if (!cityTotals[p.tenant]) {
          cityTotals[p.tenant] = { properties: 0, collection: 0, approved: 0, rejected: 0, pending: 0, wards: {} };
        }
        cityTotals[p.tenant].collection += p.collection_inr || 0;
        cityTotals[p.tenant].properties += 1;
        if (p.status === 'Approved') cityTotals[p.tenant].approved++;
        if (p.status === 'Rejected') cityTotals[p.tenant].rejected++;
        if (p.status === 'Pending') cityTotals[p.tenant].pending++;

        // Ward level
        if (!cityTotals[p.tenant].wards[p.ward]) {
          cityTotals[p.tenant].wards[p.ward] = { collection: 0, properties: 0 };
        }
        cityTotals[p.tenant].wards[p.ward].collection += p.collection_inr || 0;
        cityTotals[p.tenant].wards[p.ward].properties += 1;
      });
      
      const allCitiesContext = Object.keys(cityTotals).map(city => {
        const d = cityTotals[city];
        const wardDetails = Object.keys(d.wards)
          .map(w => `${w}: Rs.${d.wards[w].collection.toFixed(0)} (${d.wards[w].properties} props)`)
          .join(', ');
        return `${city}: ${d.properties} total properties (${d.approved} approved, ${d.rejected} rejected), Rs. ${d.collection.toFixed(2)} collection. Wards: [${wardDetails}]`;
      }).join('; ');

      const totalProps = propertyData.length;
      
      const prompt = `You are a helpful AI assistant analyzing a Property Tax dataset.
Context data summary (all 10 cities): ${allCitiesContext}. Total properties: ${totalProps}.
Note: The user is currently viewing the dashboard for: ${selectedTenant}. However, you should answer questions about ANY city based on the context data.
User Question: ${userMessage}`;

      // Initialize Groq (In production, never expose API keys on client-side)
      const apiKey = import.meta.env.VITE_GROQ_API_KEY;
      
      if (!apiKey) {
        throw new Error("API key is missing. Please add VITE_GROQ_API_KEY to your .env file.");
      }

      const groq = new Groq({ apiKey: apiKey, dangerouslyAllowBrowser: true });
      
      const chatCompletion = await groq.chat.completions.create({
        messages: [{ role: "user", content: prompt }],
        model: "llama-3.1-8b-instant",
      });

      const responseContent = chatCompletion.choices[0]?.message?.content || "Sorry, I couldn't process that.";
      
      setMessages(prev => [...prev, { role: 'ai', content: responseContent }]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { role: 'ai', content: `Error: ${error.message}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  // Custom colors for bars
  const colors = ['#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#0ea5e9', '#6366f1'];

  if (propertyData.length === 0) {
    return (
      <div className="dashboard-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="loading-dots">
          <span></span><span></span><span></span>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <header className="header">
        <h1 className="title">UPYOG Analytics</h1>
        <div className="filter-container">
          <label htmlFor="theme-select" style={{ color: 'var(--text-muted)' }}>Theme:</label>
          <select 
            id="theme-select" 
            className="filter-select"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>

          <label htmlFor="tenant-select" style={{ color: 'var(--text-muted)' }}>Select Tenant (City):</label>
          <select 
            id="tenant-select" 
            className="filter-select"
            value={selectedTenant}
            onChange={(e) => setSelectedTenant(e.target.value)}
          >
            {tenants.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </header>

      {/* KPI Cards */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-title">Total Registered</span>
          <span className="kpi-value">{kpis.totalRegistered.toLocaleString()}</span>
          <Building2 className="kpi-icon" size={32} />
        </div>
        <div className="kpi-card" style={{ borderColor: 'rgba(16, 185, 129, 0.3)' }}>
          <span className="kpi-title">Approved</span>
          <span className="kpi-value" style={{ color: 'var(--success)' }}>{kpis.totalApproved.toLocaleString()}</span>
          <CheckCircle2 className="kpi-icon" size={32} color="var(--success)" />
        </div>
        <div className="kpi-card" style={{ borderColor: 'rgba(239, 68, 68, 0.3)' }}>
          <span className="kpi-title">Rejected</span>
          <span className="kpi-value" style={{ color: 'var(--danger)' }}>{kpis.totalRejected.toLocaleString()}</span>
          <XCircle className="kpi-icon" size={32} color="var(--danger)" />
        </div>
        <div className="kpi-card">
          <span className="kpi-title">Total Collection</span>
          <span className="kpi-value">{formatCurrency(kpis.totalCollection)}</span>
          <IndianRupee className="kpi-icon" size={32} />
        </div>
      </section>

      <section className="main-content">
        {/* Comparison Chart */}
        <div className="chart-container">
          <h2 className="section-title">
            <Building2 size={20} /> {selectedTenant === ALL_CITIES ? 'City-wise' : 'Ward-wise'} Collection Comparison
          </h2>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis 
                  dataKey="name" 
                  stroke="#94a3b8" 
                  angle={-45} 
                  textAnchor="end" 
                  tick={{ fill: '#94a3b8' }}
                />
                <YAxis 
                  stroke="#94a3b8"
                  tickFormatter={(val) => `₹${(val/100000).toFixed(1)}L`}
                  tick={{ fill: '#94a3b8' }}
                />
                <Tooltip 
                  cursor={{ fill: 'var(--border)', opacity: 0.4 }}
                  contentStyle={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border)', borderRadius: '8px', color: 'var(--text-main)' }}
                  itemStyle={{ color: 'var(--text-main)' }}
                  formatter={(value) => formatCurrency(value)}
                />
                <Bar dataKey="collection" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Floating Chat Button */}
      <button className="floating-chat-btn" onClick={() => setIsChatOpen(!isChatOpen)}>
        {isChatOpen ? <X size={24} /> : <MessageSquare size={24} />}
      </button>

      {/* Floating AI Chat Assistant */}
      {isChatOpen && (
        <div className="floating-chat-window">
          <div className="chat-header">
            <h2 className="section-title">
              <Bot size={20} /> AI Assistant
            </h2>
            <button className="chat-close-btn" onClick={() => setIsChatOpen(false)}>
              <X size={18} />
            </button>
          </div>
          <div className="chat-messages">
            {messages.map((m, i) => (
              <div key={i} className={`chat-message ${m.role}`}>
                {m.content}
              </div>
            ))}
            {isLoading && (
              <div className="chat-message ai loading-dots">
                <span></span><span></span><span></span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <form className="chat-input-container" onSubmit={handleSendMessage}>
            <input 
              type="text" 
              className="chat-input"
              placeholder="Ask about the property data..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={isLoading}
            />
            <button type="submit" className="chat-button" disabled={!chatInput.trim() || isLoading}>
              <Send size={18} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
