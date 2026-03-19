import React from 'react';
import { Calendar, MapPin, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function UpcomingReservations({ reservations = [] }) {
  const formatDateTime = (dateTimeStr) => {
    const date = new Date(dateTimeStr);
    return {
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };
  };

  if (reservations.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <Calendar className="w-12 h-12 mx-auto mb-3 text-gray-300" />
        <p>No upcoming reservations</p>
        <Link to="/rooms" className="text-blue-600 hover:underline text-sm mt-2 inline-block">
          Browse available rooms
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reservations.slice(0, 3).map((reservation) => {
        const start = formatDateTime(reservation.startTime || reservation.start_time);
        const end = formatDateTime(reservation.endTime || reservation.end_time);

        return (
          <div key={reservation.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900">{reservation.roomName || reservation.room_name}</h4>
                <div className="mt-2 space-y-1 text-sm text-gray-600">
                  <div className="flex items-center">
                    <MapPin className="w-3 h-3 mr-2" />
                    {reservation.building}
                  </div>
                  <div className="flex items-center">
                    <Calendar className="w-3 h-3 mr-2" />
                    {start.date}
                  </div>
                  <div className="flex items-center">
                    <Clock className="w-3 h-3 mr-2" />
                    {start.time} - {end.time}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
      
      {reservations.length > 3 && (
        <Link to="/reservations" className="block text-center text-sm text-blue-600 hover:underline pt-2">
          View all {reservations.length} reservations
        </Link>
      )}
    </div>
  );
}
