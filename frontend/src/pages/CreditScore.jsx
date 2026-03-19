import React, { useEffect, useState } from 'react';
import { Award, TrendingUp, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function CreditScore() {
  const { student } = useAuthStore();
  const [creditScore, setCreditScore] = useState(student?.creditScore || 100);
  const [factors, setFactors] = useState({ completedReservations: 0, cancelledReservations: 0, noShows: 0, avgCheckinTime: 0 });
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCreditData = async () => {
      if (!student?.studentId) {
        setLoading(false);
        return;
      }

      try {
        const creditReq = await fetch(`${API_URL}/credit/${student.studentId}`);
        const factorsReq = await fetch(`${API_URL}/credit/${student.studentId}/factors`);
        const historyReq = await fetch(`${API_URL}/credit/${student.studentId}/history`);

        const creditData = await creditReq.json();
        const factorsData = await factorsReq.json();
        const historyData = await historyReq.json();

        if (creditData?.success) {
          setCreditScore(creditData.creditScore);
        }

        if (factorsData?.success) {
          setFactors(factorsData.factors || factors);
        }

        if (historyData?.success) {
          setRecentActivity(
            historyData.history.map((item) => ({
              action: item.action_type || item.action || 'Activity',
              date: item.created_at ? new Date(item.created_at).toISOString().split('T')[0] : item.date,
              change: (typeof item.credit_change === 'number' ? item.credit_change : parseInt(item.change || '0')),
              positive: (typeof item.credit_change === 'number' ? item.credit_change : parseInt(item.change || '0')) > 0,
            }))
          );
        }
      } catch (error) {
        console.error('Failed to load credit data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCreditData();
  }, [student?.studentId]);

  const getCreditLevel = (score) => {
    if (score >= 90) return { level: 'Elite', color: 'green', description: 'Great job! Keep your attendance high.' };
    if (score >= 75) return { level: 'Standard', color: 'blue', description: 'Solid performance, keep going.' };
    if (score >= 60) return { level: 'Restricted', color: 'yellow', description: 'Warning: you have restrictions during peak.' };
    return { level: 'Suspended', color: 'red', description: 'Suspended. Please improve credit score.' };
  };

  const creditInfo = getCreditLevel(creditScore);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const factorCards = [
    {
      icon: CheckCircle,
      title: 'Completed Reservations',
      value: factors.completedReservations || 0,
      impact: `+${(factors.completedReservations || 0) * 20} points`,
      color: 'text-green-600',
    },
    {
      icon: XCircle,
      title: 'Cancellations',
      value: factors.cancelledReservations || 0,
      impact: `-${(factors.cancelledReservations || 0) * 5} points`,
      color: 'text-red-600',
    },
    {
      icon: AlertCircle,
      title: 'No-Shows',
      value: factors.noShows || 0,
      impact: `-${(factors.noShows || 0) * 10} points`,
      color: 'text-red-600',
    },
    {
      icon: TrendingUp,
      title: 'Avg Check-in Time',
      value: `${(factors.avgCheckinTime || 0).toFixed(1)} min`,
      impact: '+0 points',
      color: 'text-blue-600',
    },
  ];


  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Credit Score</h1>
        <p className="text-gray-600 mt-2">Your reliability score affects booking priority</p>
      </div>

      {/* Credit Score Card */}
      <div className="bg-gradient-to-br from-blue-500 to-blue-700 rounded-lg shadow-lg p-8 text-white">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center mb-2">
              <Award className="w-8 h-8 mr-3" />
              <h2 className="text-2xl font-bold">Your Credit Score</h2>
            </div>
            <div className="text-6xl font-bold mb-2">{creditScore}</div>
            <div className="text-xl">{creditInfo.level}</div>
            <p className="text-blue-100 mt-2">{creditInfo.description}</p>
          </div>
          <div className="hidden md:block">
            <div className="w-32 h-32 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
              <Award className="w-20 h-20" />
            </div>
          </div>
        </div>
      </div>

      {/* Score Factors */}
      <div>
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Score Factors</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {factorCards.map((factor, index) => (
            <div key={index} className="bg-white rounded-lg shadow p-6">
              <factor.icon className={`w-8 h-8 ${factor.color} mb-3`} />
              <h3 className="text-sm font-medium text-gray-600">{factor.title}</h3>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-gray-900">{factor.value}</span>
                <span className={`text-sm font-medium ${factor.color}`}>{factor.impact}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* How to Improve */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">How to Improve Your Score</h2>
        <ul className="space-y-3">
          <li className="flex items-start">
            <CheckCircle className="w-5 h-5 text-green-600 mr-3 mt-0.5" />
            <div>
              <strong className="text-gray-900">Complete your reservations</strong>
              <p className="text-sm text-gray-600">Earn +20 points for each completed reservation</p>
            </div>
          </li>
          <li className="flex items-start">
            <CheckCircle className="w-5 h-5 text-green-600 mr-3 mt-0.5" />
            <div>
              <strong className="text-gray-900">Check in on time</strong>
              <p className="text-sm text-gray-600">Arrive within 15 minutes of your start time</p>
            </div>
          </li>
          <li className="flex items-start">
            <XCircle className="w-5 h-5 text-red-600 mr-3 mt-0.5" />
            <div>
              <strong className="text-gray-900">Avoid no-shows</strong>
              <p className="text-sm text-gray-600">No-shows result in -10 points</p>
            </div>
          </li>
          <li className="flex items-start">
            <AlertCircle className="w-5 h-5 text-yellow-600 mr-3 mt-0.5" />
            <div>
          <strong className="text-gray-900">Cancel no penalty window</strong>
          <p className="text-sm text-gray-600">Cancel at least 30 minutes before scheduled start to avoid penalty</p>
            </div>
          </li>
        </ul>
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recent Activity</h2>
        <div className="space-y-3">
          {recentActivity.length === 0 ? (
            <p className="text-sm text-gray-500">No recent activity yet.</p>
          ) : (
            recentActivity.map((item, index) => (
              <div key={index} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
                <div>
                  <p className="text-sm font-medium text-gray-900">{item.action}</p>
                  <p className="text-xs text-gray-500">{item.date}</p>
                </div>
                <span className={`font-semibold ${item.positive ? 'text-green-600' : 'text-red-600'}`}>
                  {item.change > 0 ? `+${item.change}` : `${item.change}`}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
