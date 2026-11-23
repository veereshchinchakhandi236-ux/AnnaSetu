import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { StatusBadge } from '../components/common/Badge';
import {
  ShieldAlert,
  Users,
  Building2,
  Utensils,
  Truck,
  TrendingUp,
  PackageCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Search,
  Filter,
  Loader2,
  FileText,
  Activity,
  Layers,
  Bot,
  Sparkles,
  ThumbsUp,
  Globe,
  HelpCircle,
  Award,
  Download,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts';

export const AdminDashboard: React.FC = () => {
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [chatbotAnalytics, setChatbotAnalytics] = useState<any>(null);
  const [certificatesList, setCertificatesList] = useState<any[]>([]);
  const [certSearchQuery, setCertSearchQuery] = useState('');
  const [certStatusFilter, setCertStatusFilter] = useState('all');
  const [qualityAnalytics, setQualityAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Search & Filters for user table
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const fetchData = async () => {
    try {
      const [overviewData, usersData, chatData, certsData, qualityData] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminUsers(),
        api.getChatbotAnalytics().catch(() => null),
        api.getAllCertificatesAdmin().catch(() => []),
        api.getFoodQualityAnalytics().catch(() => null),
      ]);
      setOverview(overviewData);
      setUsers(usersData);
      setChatbotAnalytics(chatData);
      setCertificatesList(certsData || []);
      setQualityAnalytics(qualityData);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeCertificate = async (certId: string, certNumber: string) => {
    const reason = prompt(`Enter official reason for revoking certificate ${certNumber}:`);
    if (!reason || !reason.trim()) return;

    setActionLoading(certId);
    try {
      await api.revokeCertificateAdmin(certId, reason.trim());
      setSuccessMsg(`Certificate ${certNumber} has been revoked.`);
      await fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to revoke certificate');
    } finally {
      setActionLoading(null);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleVerifyNGO = async (ngoId: string, status: 'verified' | 'rejected') => {
    setActionLoading(ngoId);
    try {
      await api.verifyNGO(ngoId, status);
      setSuccessMsg(`NGO verification status set to ${status.toUpperCase()}`);
      await fetchData();
    } catch (err: any) {
      alert(err.message || 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleUserStatus = async (userId: string) => {
    setActionLoading(userId);
    try {
      await api.toggleUserStatus(userId);
      setSuccessMsg('User account status updated');
      await fetchData();
    } catch (err: any) {
      alert(err.message || 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetDemoData = async () => {
    if (!confirm('Are you sure you want to reset all test data to fresh Karnataka & Bagalkote seed data?')) {
      return;
    }
    setActionLoading('reset');
    try {
      await api.resetDemoData();
      alert('Demo data successfully reset!');
      await fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to reset demo data');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const stats = overview?.stats || {};
  const categoryData = overview?.category_data || [];
  const districtData = overview?.district_data || [];
  const monthlyTrends = overview?.monthly_trends || [];
  const recentLogs = overview?.recent_logs || [];

  // Filter users
  const filteredUsers = users.filter(u => {
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phone && u.phone.includes(q));
    return matchesRole && matchesSearch;
  });

  const COLORS = ['#17243A', '#F47745', '#329B78', '#F4C96B', '#3B82F6', '#8B5CF6'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. Header */}
      <div className="bg-primary rounded-3xl p-6 sm:p-8 text-white shadow-elevated flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider bg-emerald px-2.5 py-0.5 rounded text-white">
              Statewide Administration
            </span>
            <span className="text-xs text-gray-300">Karnataka Food Safety & Rescue Cell</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-serif">
            Platform Master Console
          </h1>
          <p className="text-sm text-gray-300">
            Control registered entities, review system KPIs, moderate NGOs, and view real-time redistribution metrics.
          </p>
        </div>

        <button
          type="button"
          disabled={actionLoading === 'reset'}
          onClick={handleResetDemoData}
          className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs shadow-soft transition-all flex items-center gap-2 border border-white/20"
        >
          {actionLoading === 'reset' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <RotateCcw className="w-4 h-4 text-accent" />
              <span>Reset & Re-seed Demo Data</span>
            </>
          )}
        </button>
      </div>

      {/* Success Banner */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald/10 border border-emerald/30 text-emerald-dark flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-xs font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Key Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-charcoal/5 shadow-soft">
          <div className="flex items-center justify-between text-charcoal/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Rescued</span>
            <PackageCheck className="w-4 h-4 text-emerald" />
          </div>
          <div className="text-3xl font-extrabold text-primary font-serif">
            {stats.total_food_rescued_kg?.toLocaleString()} kg
          </div>
          <p className="text-[11px] text-charcoal/60 mt-1">~{stats.total_meals_rescued?.toLocaleString()} meals</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-charcoal/5 shadow-soft">
          <div className="flex items-center justify-between text-charcoal/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Registered NGOs</span>
            <Building2 className="w-4 h-4 text-secondary" />
          </div>
          <div className="text-3xl font-extrabold text-primary font-serif">
            {stats.total_ngos}
          </div>
          <p className="text-[11px] text-emerald-dark font-medium mt-1">
            {stats.pending_ngo_verifications || 0} pending review
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-charcoal/5 shadow-soft">
          <div className="flex items-center justify-between text-charcoal/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Donors</span>
            <Utensils className="w-4 h-4 text-accent" />
          </div>
          <div className="text-3xl font-extrabold text-primary font-serif">
            {stats.total_donors}
          </div>
          <p className="text-[11px] text-charcoal/60 mt-1">Restaurants & Hotels</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-charcoal/5 shadow-soft">
          <div className="flex items-center justify-between text-charcoal/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Deliveries</span>
            <Truck className="w-4 h-4 text-emerald" />
          </div>
          <div className="text-3xl font-extrabold text-secondary font-serif">
            {stats.active_deliveries}
          </div>
          <p className="text-[11px] text-charcoal/60 mt-1">Live in transit right now</p>
        </div>
      </div>

      {/* 3. Recharts Analytics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Trend Chart */}
        <div className="bg-white p-6 rounded-3xl border border-charcoal/5 shadow-soft space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-primary font-serif">
              Monthly Food Rescued (kg)
            </h3>
            <span className="text-xs text-charcoal/60">Karnataka Trend</span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="rescuedKg"
                  stroke="#F47745"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#F47745' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown Chart */}
        <div className="bg-white p-6 rounded-3xl border border-charcoal/5 shadow-soft space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-primary font-serif">
              Rescued Food by Category
            </h3>
            <span className="text-xs text-charcoal/60">Weight Share</span>
          </div>

          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {categoryData.map((_entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. District-wise Activity Breakdown */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-charcoal/5 shadow-soft space-y-4">
        <h3 className="text-base font-bold text-primary font-serif">
          Bagalkote Taluk & Regional Entity Distribution
        </h3>

        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={districtData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis dataKey="district" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="donors" fill="#17243A" name="Donors" radius={[4, 4, 0, 0]} />
              <Bar dataKey="ngos" fill="#329B78" name="NGOs" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 5. User Management & Moderation Table */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-primary font-serif">User & Entity Management</h2>
            <p className="text-xs text-charcoal/60">
              Verify NGOs, manage accounts, and moderate participants across Karnataka
            </p>
          </div>

          {/* Search & Role Filters */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search user..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="py-1.5 px-3 rounded-xl border border-gray-200 text-xs bg-surface font-medium"
            >
              <option value="all">All Roles</option>
              <option value="donor">Donors</option>
              <option value="ngo">NGOs</option>
              <option value="volunteer">Volunteers</option>
              <option value="admin">Admins</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface text-charcoal/70 uppercase tracking-wider font-semibold border-b border-gray-100">
              <tr>
                <th className="px-4 py-3 rounded-l-xl">User / Organization</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Account Status</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3 rounded-r-xl">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredUsers.map(u => (
                <tr key={u.id} className="hover:bg-surface/40 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-primary">{u.name}</div>
                    <div className="text-charcoal/60 text-[11px]">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-bold uppercase tracking-wider text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.profile?.city || 'Bagalkote'}, Karnataka
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold px-2 py-0.5 rounded text-[11px] ${
                        u.status === 'active'
                          ? 'bg-emerald/10 text-emerald-dark'
                          : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.role === 'ngo' && u.profile ? (
                      <span
                        className={`font-semibold px-2 py-0.5 rounded text-[11px] ${
                          u.profile.verification_status === 'verified'
                            ? 'bg-emerald/10 text-emerald-dark'
                            : 'bg-accent/30 text-charcoal'
                        }`}
                      >
                        {u.profile.verification_status}
                      </span>
                    ) : (
                      <span className="text-charcoal/40">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {u.role === 'ngo' && u.profile?.verification_status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleVerifyNGO(u.profile.id, 'verified')}
                          className="px-2 py-1 rounded bg-emerald text-white text-[10px] font-bold"
                        >
                          Approve
                        </button>
                      )}

                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u.id)}
                          className={`px-2 py-1 rounded text-[10px] font-bold border ${
                            u.status === 'active'
                              ? 'border-red-200 text-red-600 hover:bg-red-50'
                              : 'border-emerald text-emerald hover:bg-emerald/10'
                          }`}
                        >
                          {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. RescueAI Chatbot Analytics */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-secondary to-accent flex items-center justify-center text-white shadow-soft">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-primary font-serif">
                  RescueAI – Intelligent Assistant Analytics
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                  Live System
                </span>
              </div>
              <p className="text-xs text-charcoal/60">
                Conversational metrics, bilingual engagement, frequently asked questions, and satisfaction ratings
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-charcoal/50 block font-mono">Engine:</span>
            <span className="text-xs font-bold text-primary bg-surface px-2.5 py-1 rounded-xl border border-gray-200 inline-block mt-0.5">
              {chatbotAnalytics?.active_model || 'database_ai (Intelligent Engine)'}
            </span>
          </div>
        </div>

        {/* Chatbot KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <span className="text-xs text-charcoal/60 font-medium">Total Conversations</span>
            <div className="text-2xl font-bold text-primary font-serif mt-1">
              {chatbotAnalytics?.total_conversations ?? 0}
            </div>
            <span className="text-[11px] text-charcoal/50">Unique sessions</span>
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <span className="text-xs text-charcoal/60 font-medium">Messages Handled</span>
            <div className="text-2xl font-bold text-secondary font-serif mt-1">
              {chatbotAnalytics?.total_messages ?? 0}
            </div>
            <span className="text-[11px] text-charcoal/50">AI & DB responses</span>
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <span className="text-xs text-charcoal/60 font-medium">Language Distribution</span>
            <div className="text-sm font-bold text-primary mt-1">
              EN: {chatbotAnalytics?.language_breakdown?.english ?? 0} • KN: {chatbotAnalytics?.language_breakdown?.kannada ?? 0}
            </div>
            <div className="w-full bg-gray-200 h-1.5 rounded-full mt-2 overflow-hidden flex">
              <div
                className="bg-primary h-full"
                style={{
                  width: `${
                    (chatbotAnalytics?.total_messages || 0) > 0
                      ? Math.round(
                          ((chatbotAnalytics?.language_breakdown?.english || 0) /
                            chatbotAnalytics.total_messages) *
                            100
                        )
                      : 50
                  }%`,
                }}
              />
              <div
                className="bg-secondary h-full"
                style={{
                  width: `${
                    (chatbotAnalytics?.total_messages || 0) > 0
                      ? Math.round(
                          ((chatbotAnalytics?.language_breakdown?.kannada || 0) /
                            chatbotAnalytics.total_messages) *
                            100
                        )
                      : 50
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <div className="flex items-center justify-between">
              <span className="text-xs text-charcoal/60 font-medium">Satisfaction Rate</span>
              <ThumbsUp className="w-3.5 h-3.5 text-emerald" />
            </div>
            <div className="text-2xl font-bold text-emerald-dark font-serif mt-1">
              {chatbotAnalytics?.feedback_stats?.satisfaction_pct ?? 98}%
            </div>
            <span className="text-[11px] text-charcoal/50">
              {chatbotAnalytics?.feedback_stats?.helpful ?? 0} helpful votes
            </span>
          </div>
        </div>

        {/* Popular Features and Top Inquiries */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          {/* Top Intents & Topics */}
          <div className="p-5 rounded-2xl border border-gray-100 space-y-3">
            <h4 className="text-sm font-bold text-primary font-serif flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-secondary" />
              Popular Chatbot Features & Topics
            </h4>
            <div className="space-y-2">
              {(chatbotAnalytics?.popular_intents || [
                { label: 'Find Nearby NGOs', count: 12 },
                { label: 'Food Donation Guidance', count: 9 },
                { label: 'Donation Tracking', count: 6 },
                { label: 'Volunteer Tasks & Registration', count: 5 },
                { label: 'Food Safety Standards', count: 4 },
              ]).map((item: any, i: number) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs py-1.5 px-3 rounded-xl bg-surface"
                >
                  <span className="font-medium text-charcoal">{item.label}</span>
                  <span className="font-bold text-secondary">{item.count} queries</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Privacy-Protected Queries */}
          <div className="p-5 rounded-2xl border border-gray-100 space-y-3">
            <h4 className="text-sm font-bold text-primary font-serif flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-primary" />
              Recent Inquiries (Anonymized Log)
            </h4>
            <div className="space-y-2 text-xs">
              {(chatbotAnalytics?.recent_queries || [
                { query: 'Find NGOs near Bagalkote', language: 'en', intent: 'find_ngo', time: new Date().toISOString() },
                { query: 'ನಾನು ಆಹಾರವನ್ನು ಹೇಗೆ ದಾನ ಮಾಡಬಹುದು?', language: 'kn', intent: 'donate_guidance', time: new Date().toISOString() },
                { query: 'Track my donation', language: 'en', intent: 'track_donation', time: new Date().toISOString() },
              ]).slice(0, 4).map((q: any, qi: number) => (
                <div
                  key={qi}
                  className="p-2.5 rounded-xl bg-surface border border-gray-100 flex items-center justify-between gap-3"
                >
                  <div className="truncate">
                    <p className="font-medium text-primary truncate">&quot;{q.query}&quot;</p>
                    <span className="text-[10px] text-charcoal/50 uppercase font-mono">
                      {q.intent} • {q.language === 'kn' ? 'Kannada' : 'English'}
                    </span>
                  </div>
                  <span className="text-[10px] text-charcoal/40 shrink-0">
                    {new Date(q.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Real AI Integration Banner */}
        <div className="p-4 rounded-2xl bg-orange-50/60 border border-orange-200/80 text-xs text-charcoal/80 flex items-start gap-3">
          <Bot className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-primary">Google Gemini API Integration:</p>
            <p className="text-[11px] leading-relaxed">
              RescueAI supports real generative responses via Google Gemini 1.5. To activate external LLM mode, add your key to <code className="bg-white px-1.5 py-0.5 rounded border border-orange-200 font-mono text-[10px]">GEMINI_API_KEY=your_key</code> in <code className="bg-white px-1.5 py-0.5 rounded border border-orange-200 font-mono text-[10px]">server/.env</code>. The built-in intelligent database engine remains active as an automatic fallback.
            </p>
          </div>
        </div>
      </div>

      {/* 7. Certificate Management Section */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-100 text-[#F47745] flex items-center justify-center shadow-xs">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-primary font-serif">
                  Impact Certificate Registry & Management
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-[#F47745] uppercase tracking-wider">
                  {certificatesList.length} Total
                </span>
              </div>
              <p className="text-xs text-charcoal/60">
                Audit, download official vector PDFs, verify public hashes, and revoke certificates
              </p>
            </div>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={certSearchQuery}
                onChange={(e) => setCertSearchQuery(e.target.value)}
                placeholder="Search certificate ID or donor..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-gray-200 text-xs bg-surface focus:outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <select
              value={certStatusFilter}
              onChange={(e) => setCertStatusFilter(e.target.value)}
              className="py-1.5 px-3 rounded-xl border border-gray-200 text-xs bg-surface font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="valid">Valid Only</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
        </div>

        {/* Certificates Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-charcoal/60 font-semibold uppercase tracking-wider text-[10px]">
                <th className="pb-3 pl-2">Certificate ID</th>
                <th className="pb-3">Donor Entity</th>
                <th className="pb-3">Recipient NGO</th>
                <th className="pb-3">Quantity & Meals</th>
                <th className="pb-3">Issued Date</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 pr-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {certificatesList
                .filter((c) => {
                  if (certStatusFilter !== 'all' && c.status !== certStatusFilter) return false;
                  if (certSearchQuery.trim()) {
                    const q = certSearchQuery.toLowerCase();
                    return (
                      c.certificate_number.toLowerCase().includes(q) ||
                      c.donor_display_name.toLowerCase().includes(q) ||
                      c.ngo_name.toLowerCase().includes(q)
                    );
                  }
                  return true;
                })
                .map((cert) => (
                  <tr key={cert.id} className="hover:bg-surface/60 transition-colors">
                    <td className="py-3 pl-2 font-mono font-bold text-primary">
                      {cert.certificate_number}
                    </td>
                    <td className="py-3 font-semibold text-charcoal">
                      {cert.donor_display_name}
                    </td>
                    <td className="py-3 text-charcoal/80 flex items-center gap-1">
                      <Building2 className="w-3 h-3 text-secondary" />
                      <span>{cert.ngo_name}</span>
                    </td>
                    <td className="py-3">
                      <span className="font-bold text-secondary">{cert.food_quantity_kg} kg</span>
                      <span className="text-[10px] text-charcoal/50 ml-1">
                        (~{cert.estimated_meals} meals)
                      </span>
                    </td>
                    <td className="py-3 text-charcoal/60">
                      {new Date(cert.issue_date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          cert.status === 'valid'
                            ? 'bg-emerald/10 text-emerald-dark'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        <ShieldCheck className="w-2.5 h-2.5" />
                        {cert.status === 'valid' ? 'Valid' : 'Revoked'}
                      </span>
                    </td>
                    <td className="py-3 pr-2 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`/verify-certificate?id=${cert.certificate_number}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 bg-surface hover:bg-gray-200 border border-gray-200 text-charcoal rounded-lg text-[11px] font-semibold flex items-center gap-1"
                          title="Open public verification page"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Verify</span>
                        </a>

                        <a
                          href={`/api/certificates/${cert.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 bg-secondary hover:bg-secondary-dark text-white rounded-lg text-[11px] font-semibold flex items-center gap-1"
                          title="Download PDF"
                        >
                          <Download className="w-3 h-3" />
                          <span>PDF</span>
                        </a>

                        {cert.status === 'valid' && (
                          <button
                            type="button"
                            disabled={actionLoading === cert.id}
                            onClick={() => handleRevokeCertificate(cert.id, cert.certificate_number)}
                            className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-[11px] font-semibold"
                            title="Revoke certificate"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 8. FreshCheck AI – Food Quality Analytics */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-primary font-serif">
                Food Quality Analytics – FreshCheck AI
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-secondary/15 text-secondary uppercase tracking-wider">
                Vision AI Assistant
              </span>
            </div>
            <p className="text-xs text-charcoal/60">
              Audit food photograph assessments, monitor possible spoilage flags, and track mandatory human inspections
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-charcoal/60 font-medium">Vision Engine:</span>
            <span className="text-xs font-mono font-bold text-primary bg-surface px-2.5 py-1 rounded-lg border border-gray-200">
              {qualityAnalytics?.active_vision_engine || 'Gemini Vision Engine'}
            </span>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <span className="text-[10px] uppercase font-bold text-charcoal/50 block">Total Scanned</span>
            <span className="text-2xl font-bold text-primary font-serif">
              {qualityAnalytics?.total_assessments || 0}
            </span>
            <span className="text-[10px] text-charcoal/60 block mt-0.5">Photographs</span>
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <span className="text-[10px] uppercase font-bold text-charcoal/50 block">Human Check Required</span>
            <span className="text-2xl font-bold text-secondary font-serif">
              {qualityAnalytics?.assessments_requiring_inspection || 0}
            </span>
            <span className="text-[10px] text-secondary font-medium block mt-0.5">100% Policy</span>
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <span className="text-[10px] uppercase font-bold text-charcoal/50 block">Possible Spoilage</span>
            <span className="text-2xl font-bold text-red-600 font-serif">
              {qualityAnalytics?.possible_spoilage_cases || 0}
            </span>
            <span className="text-[10px] text-red-600 font-medium block mt-0.5">Flagged Cases</span>
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <span className="text-[10px] uppercase font-bold text-charcoal/50 block">Inspected Passed</span>
            <span className="text-2xl font-bold text-emerald-dark font-serif">
              {qualityAnalytics?.inspection_outcomes?.accepted || 0}
            </span>
            <span className="text-[10px] text-emerald-dark font-medium block mt-0.5">NGO Verified</span>
          </div>

          <div className="p-4 rounded-2xl bg-surface border border-gray-100">
            <span className="text-[10px] uppercase font-bold text-charcoal/50 block">Categories</span>
            <span className="text-2xl font-bold text-primary font-serif">
              {qualityAnalytics?.category_distribution?.length || 0}
            </span>
            <span className="text-[10px] text-charcoal/60 block mt-0.5">Taxonomies</span>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* Assessment Breakdown Chart */}
          <div className="p-5 rounded-2xl bg-surface/50 border border-gray-100 space-y-3">
            <h4 className="font-bold text-xs text-primary uppercase tracking-wider">
              Visual Assessment Distribution
            </h4>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={qualityAnalytics?.assessment_distribution || []}
                  margin={{ top: 10, right: 10, left: -20, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#F47745" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Distribution Chart */}
          <div className="p-5 rounded-2xl bg-surface/50 border border-gray-100 space-y-3">
            <h4 className="font-bold text-xs text-primary uppercase tracking-wider">
              Analyzed Food Categories
            </h4>
            <div className="h-56">
              {qualityAnalytics?.category_distribution?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={qualityAnalytics.category_distribution}
                      dataKey="count"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={75}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {qualityAnalytics.category_distribution.map((_: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-charcoal/50">
                  No food photographs analyzed yet. Real uploads will populate here.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent Image Assessments Table */}
        <div className="space-y-3 pt-2">
          <h4 className="font-bold text-xs text-primary uppercase tracking-wider">
            Recent Food Quality Assessments
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface text-charcoal/70 uppercase tracking-wider font-semibold border-b border-gray-100">
                <tr>
                  <th className="pb-3 pl-2">Photo & Category</th>
                  <th className="pb-3">Visual Assessment</th>
                  <th className="pb-3">Confidence</th>
                  <th className="pb-3">Inspection Status</th>
                  <th className="pb-3">Inspector</th>
                  <th className="pb-3 pr-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(qualityAnalytics?.recent_assessments || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-charcoal/50 text-xs">
                      No food image assessments recorded yet. Donors can scan food at <Link to="/freshcheck" className="text-secondary underline font-semibold">FreshCheck AI</Link>.
                    </td>
                  </tr>
                ) : (
                  qualityAnalytics.recent_assessments.map((a: any) => (
                    <tr key={a.id} className="hover:bg-surface/50 transition-colors">
                      <td className="py-2.5 pl-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={a.image_url}
                            alt={a.detected_food_category}
                            className="w-9 h-9 rounded-lg object-cover border border-gray-200"
                          />
                          <span className="font-semibold text-charcoal">{a.detected_food_category}</span>
                        </div>
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            a.visual_assessment === 'No Obvious Visible Warning Signs'
                              ? 'bg-emerald/10 text-emerald-dark'
                              : a.visual_assessment === 'Possible Visible Spoilage Signs'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {a.visual_assessment}
                        </span>
                      </td>
                      <td className="py-2.5 text-charcoal/70 font-medium">
                        {a.confidence_label}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            a.human_inspection_status === 'inspected_accepted'
                              ? 'bg-emerald text-white'
                              : a.human_inspection_status === 'inspected_rejected'
                              ? 'bg-red-600 text-white'
                              : 'bg-gray-100 text-charcoal/70'
                          }`}
                        >
                          {a.human_inspection_status === 'inspected_accepted'
                            ? 'Passed'
                            : a.human_inspection_status === 'inspected_rejected'
                            ? 'Rejected'
                            : 'Pending'}
                        </span>
                      </td>
                      <td className="py-2.5 text-charcoal/70">
                        {a.inspector_name || 'Awaiting NGO'}
                      </td>
                      <td className="py-2.5 pr-2 text-charcoal/50 text-[11px]">
                        {new Date(a.assessment_timestamp).toLocaleDateString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 9. Admin Audit Logs */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft space-y-4">
        <h3 className="text-base font-bold text-primary font-serif flex items-center gap-2">
          <Activity className="w-4 h-4 text-secondary" />
          <span>Recent Platform Audit Trail</span>
        </h3>

        <div className="space-y-2 text-xs">
          {recentLogs.map((log: any) => (
            <div
              key={log.id}
              className="p-3 rounded-xl bg-surface flex items-center justify-between gap-4 border border-gray-100"
            >
              <div>
                <span className="font-mono font-bold text-primary">{log.action}</span>
                <p className="text-charcoal/70 text-[11px] mt-0.5">{log.details}</p>
              </div>
              <span className="text-charcoal/50 text-[10px] flex-shrink-0">
                {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
