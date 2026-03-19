import React, { useState, useEffect } from 'react';
import { Calendar, MapPin, Clock, X, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuthStore } from '../stores/authStore';

export default function MyReservations() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(null);
  const [checkingIn, setCheckingIn] = useState(null);
  const { student } = useAuthStore();

  useEffect(() => {
    fetchReservations();
  }, [student]);

  const fetchReservations = async () => {
    try {
      setLoading(true);
      if (!student) return;

      const response = await api.get(`/reservations/student/${student.studentId}`);
      setReservations(response.reservations || []);
    } catch (error) {
      console.error('Failed to fetch reservations:', error);
      toast.error('Unable to load reservations');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this reservation?')) return;

    try {
      setCancelling(id);
      const response = await api.delete(`/reservations/${id}`);
      
      if (response.success) {
        toast.success('Reservation cancelled');
        await fetchReservations();
      }
    } catch (error) {
      toast.error(error.message || 'Cancellation failed');
    } finally {
      setCancelling(null);
    }
  };

  const handleCheckIn = async (id) => {
    try {
      setCheckingIn(id);
      const response = await api.post(`/reservations/${id}/checkin`);
      
      if (response.success) {
        toast.success('Check-in successful!');
        await fetchReservations();
      }
    } catch (error) {
      toast.error(error.message || 'Check-in failed');
    } finally {
      setCheckingIn(null);
    }
  };

  const formatDateTime = (dateTimeStr) => {
    const date = new Date(dateTimeStr);
    return {
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };
  };

  const isUpcoming = (reservation) => {
    return !reservation.checked_in_at && reservation.status === 'active' && new Date(reservation.start_time) > new Date();
  };

  const isOngoing = (reservation) => {
    const now = new Date();
    const start = new Date(reservation.start_time);
    const end = new Date(reservation.end_time);
    return !reservation.checked_in_at && now >= start && now <= end && reservation.status === 'active';
  };

  const isPast = (reservation) => {
    return reservation.status !== 'active' || new Date(reservation.end_time) < new Date();
  };

  const upcomingReservations = reservations.filter(isUpcoming);
  const ongoingReservations = reservations.filter(isOngoing);
  const pastReservations = reservations.filter(isPast);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">My Reservations</h1>
        <p className="text-gray-600 mt-2">View and manage your room bookings</p>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="text-gray-500 mt-4">Loading...</p>
        </div>
      ) : (
        <>
          {/* Ongoing Reservations */}
          {ongoingReservations.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Ongoing Reservations</h2>
              <div className="space-y-4">
                {ongoingReservations.map((reservation) => {
                  const start = formatDateTime(reservation.start_time);
                  const end = formatDateTime(reservation.end_time);

                  return (
                    <div key={reservation.id} className="bg-white rounded-lg shadow p-6 border-l-4 border-green-500">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold text-gray-900">{reservation.room_name}</h3>
                          <div className="mt-2 space-y-2">
                            <div className="flex items-center text-sm text-gray-600">
                              <MapPin className="w-4 h-4 mr-2" />
                              {reservation.building}
                            </div>
                            <div className="flex items-center text-sm text-gray-600">
                              <Calendar className="w-4 h-4 mr-2" />
                              {start.date}
                            </div>
                            <div className="flex items-center text-sm text-gray-600">
                              <Clock className="w-4 h-4 mr-2" />
                              {start.time} - {end.time}
                            </div>
                          </div>
                        </div>

                        <div className="ml-4 flex items-center gap-2">
                          <button
                            onClick={() => handleCheckIn(reservation.id)}
                            disabled={checkingIn === reservation.id}
                            className="flex items-center px-3 py-2 bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors disabled:opacity-50"
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            {checkingIn === reservation.id ? 'Checking in...' : 'Check In'}
                          </button>
                          <button
                            onClick={() => handleCancel(reservation.id)}
                            disabled={cancelling === reservation.id}
                            className="flex items-center px-3 py-2 bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors disabled:opacity-50"
                          >
                            <X className="w-4 h-4 mr-1" />
                            {cancelling === reservation.id ? 'Cancelling...' : 'Cancel'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Upcoming Reservations */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Upcoming Reservations</h2>
            {upcomingReservations.length > 0 ? (
              <div className="space-y-4">
                {upcomingReservations.map((reservation) => {
                  const start = formatDateTime(reservation.start_time);
                  const end = formatDateTime(reservation.end_time);

                  return (
                    <div key={reservation.id} className="bg-white rounded-lg shadow p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold text-gray-900">{reservation.room_name}</h3>
                          <div className="mt-2 space-y-2">
                            <div className="flex items-center text-sm text-gray-600">
                              <MapPin className="w-4 h-4 mr-2" />
                              {reservation.building}
                            </div>
                            <div className="flex items-center text-sm text-gray-600">
                              <Calendar className="w-4 h-4 mr-2" />
                              {start.date}
                            </div>
                            <div className="flex items-center text-sm text-gray-600">
                              <Clock className="w-4 h-4 mr-2" />
                              {start.time} - {end.time}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleCancel(reservation.id)}
                          disabled={cancelling === reservation.id}
                          className="ml-4 flex items-center px-3 py-2 bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors disabled:opacity-50"
                        >
                          <X className="w-4 h-4 mr-1" />
                          {cancelling === reservation.id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              !loading && ongoingReservations.length === 0 && (
                <div className="bg-white rounded-lg shadow p-12 text-center">
                  <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No reservations yet</p>
                  <p className="text-sm text-gray-400 mt-2">Book a room now!</p>
                </div>
              )
            )}
          </div>

          {/* Past Reservations */}
          {pastReservations.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Past Reservations</h2>
              <div className="space-y-4">
                {pastReservations.map((reservation) => {
                  const start = formatDateTime(reservation.start_time);
                  return (
                    <div key={reservation.id} className="bg-gray-50 rounded-lg p-6 opacity-75">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-lg font-semibold text-gray-700">{reservation.room_name}</h3>
                          <div className="mt-2 space-y-1">
                            <div className="flex items-center text-sm text-gray-500">
                              <MapPin className="w-4 h-4 mr-2" />
                              {reservation.building}
                            </div>
                            <div className="flex items-center text-sm text-gray-500">
                              <Calendar className="w-4 h-4 mr-2" />
                              {start.date}
                            </div>
                          </div>
                        </div>
                        <div className="text-sm text-gray-500">
                          {reservation.status === 'cancelled' ? 'Cancelled' : 'Completed'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
