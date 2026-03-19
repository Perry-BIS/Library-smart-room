import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Users, Clock, TrendingUp } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import CreditScoreBadge from '../components/CreditScoreBadge';
import UpcomingReservations from '../components/UpcomingReservations';
import toast from 'react-hot-toast';

export default function Dashboard() {
  const { student } = useAuthStore();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Fetch dashboard data from API
        const response = await fetch(`http://localhost:5000/api/dashboard/${student?.studentId}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });

        if (!response.ok) {
          throw new Error('Failed to fetch dashboard data');
        }

        const data = await response.json();
        setDashboard(data.dashboard || data);
      } catch (error) {
        console.error('Error fetching dashboard:', error);
        // Set default data if API call fails
        setDashboard({
          creditScore: 85,
          upcomingReservations: [],
          statistics: {
            totalReservations: 0,
            hoursUsed: 0,
            waitlistPosition: null
          }
        });
      } finally {
        setLoading(false);
      }
    };

    if (student?.studentId) {
      fetchDashboardData();
    }
  }, [student?.studentId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const creditScore = dashboard?.student?.creditScore || student?.creditScore || 85;
  const upcomingReservations = dashboard?.upcomingReservations || [];
  const stats = dashboard?.statistics || {};

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Welcome back, {student?.name || student?.studentId || 'User'}!</h1>
        <p className="text-gray-600 mt-2">Manage your room reservations and check your account status</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Credit Score Card */}
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Credit Score</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{creditScore}</p>
            </div>
            <TrendingUp className="w-8 h-8 text-blue-600" />
          </div>
          <div className="mt-4">
            <CreditScoreBadge score={creditScore} />
          </div>
        </div>

        {/* Total Reservations */}
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Total Reservations</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stats.total || 0}</p>
            </div>
            <BookOpen className="w-8 h-8 text-green-600" />
          </div>
        </div>

        {/* Hours Used */}
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Hours Used</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{dashboard?.waitlistCount || 0}</p>
            </div>
            <Clock className="w-8 h-8 text-orange-600" />
          </div>
        </div>

        {/* Waitlist Status */}
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Waitlist Position</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {dashboard?.waitlistCount ? `${dashboard.waitlistCount}` : '-'}
              </p>
            </div>
            <Users className="w-8 h-8 text-purple-600" />
          </div>
        </div>
      </div>

      {/* Upcoming Reservations Section */}
      <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-gray-900">Upcoming Reservations</h2>
          <Link to="/reservations" className="text-blue-600 hover:text-blue-700 text-sm font-medium">
            View all →
          </Link>
        </div>
        <UpcomingReservations reservations={upcomingReservations} />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          to="/rooms"
          className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow text-center"
        >
          <BookOpen className="w-8 h-8 mx-auto mb-2" />
          <h3 className="font-semibold">Browse Rooms</h3>
          <p className="text-sm text-blue-100 mt-1">Find and book available rooms</p>
        </Link>

        <Link
          to="/waitlist"
          className="bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow text-center"
        >
          <Users className="w-8 h-8 mx-auto mb-2" />
          <h3 className="font-semibold">Waitlist</h3>
          <p className="text-sm text-purple-100 mt-1">Join the waitlist for popular rooms</p>
        </Link>
      </div>
    </div>
  );
}
