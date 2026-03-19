import React, { useState } from 'react';
import { Clock, MapPin, Bell, X } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Waitlist() {
  const [waitlistEntries] = useState([
    {
      id: 1,
      roomName: 'Study Room B',
      building: 'Library',
      desiredTime: '2026-02-25T15:00:00',
      position: 2,
      createdAt: '2026-02-24T10:30:00',
    },
  ]);

  const handleRemove = (id) => {
    toast.success('Removed from waitlist');
  };

  const formatDateTime = (dateTimeStr) => {
    const date = new Date(dateTimeStr);
    return {
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Waitlist</h1>
        <p className="text-gray-600 mt-2">You'll be notified when rooms become available</p>
      </div>

      {/* Info Card */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start">
          <Bell className="w-5 h-5 text-blue-600 mt-0.5 mr-3" />
          <div>
            <h3 className="font-semibold text-blue-900">How the waitlist works</h3>
            <p className="text-sm text-blue-700 mt-1">
              When someone cancels their reservation, students on the waitlist are notified based on their
              credit score. Higher scores get priority!
            </p>
          </div>
        </div>
      </div>

      {/* Waitlist Entries */}
      {waitlistEntries.length > 0 ? (
        <div className="space-y-4">
          {waitlistEntries.map((entry) => {
            const desired = formatDateTime(entry.desiredTime);

            return (
              <div key={entry.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center">
                      <h3 className="text-lg font-semibold text-gray-900">{entry.roomName}</h3>
                      <span className="ml-3 px-3 py-1 bg-yellow-100 text-yellow-800 text-xs font-semibold rounded-full">
                        Position #{entry.position}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2">
                      <div className="flex items-center text-sm text-gray-600">
                        <MapPin className="w-4 h-4 mr-2" />
                        {entry.building}
                      </div>
                      <div className="flex items-center text-sm text-gray-600">
                        <Clock className="w-4 h-4 mr-2" />
                        Desired time: {desired.date} at {desired.time}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center text-xs text-gray-500">
                      <Bell className="w-3 h-3 mr-1" />
                      You'll receive a notification when this room becomes available
                    </div>
                  </div>

                  <button
                    onClick={() => handleRemove(entry.id)}
                    className="ml-4 flex items-center px-3 py-2 bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors"
                  >
                    <X className="w-4 h-4 mr-1" />
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Clock className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 text-lg">No active waitlist entries</p>
          <p className="text-sm text-gray-400 mt-2">
            Join a waitlist when your desired room is fully booked
          </p>
        </div>
      )}
    </div>
  );
}
