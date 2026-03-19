import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QrCode, CheckCircle, MapPin, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

export default function CheckIn() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);

  const handleCheckIn = () => {
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      toast.success('Successfully checked in!');
      navigate('/');
    }, 1500);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900">Check In</h1>
        <p className="text-gray-600 mt-2">Scan the QR code at your reserved room to check in</p>
      </div>

      {/* QR Scanner Area */}
      <div className="bg-white rounded-lg shadow-lg p-8">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-32 h-32 bg-blue-100 rounded-full mb-6">
            <QrCode className="w-20 h-20 text-blue-600" />
          </div>

          <h2 className="text-xl font-semibold text-gray-900 mb-2">Ready to Check In</h2>
          <p className="text-gray-600 mb-6">
            Point your camera at the QR code displayed in the room
          </p>

          <button
            onClick={handleCheckIn}
            disabled={scanning}
            className="w-full max-w-xs bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-md disabled:opacity-50"
          >
            {scanning ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin h-5 w-5 mr-3" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Checking in...
              </span>
            ) : (
              <span className="flex items-center justify-center">
                <CheckCircle className="w-5 h-5 mr-2" />
                Simulate Check In
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="font-semibold text-blue-900 mb-3">Check-In Instructions</h3>
        <ol className="space-y-2 text-sm text-blue-800">
          <li className="flex items-start">
            <span className="font-bold mr-2">1.</span>
            <span>Arrive at your reserved room within 15 minutes of your start time</span>
          </li>
          <li className="flex items-start">
            <span className="font-bold mr-2">2.</span>
            <span>Find the QR code posted inside the room</span>
          </li>
          <li className="flex items-start">
            <span className="font-bold mr-2">3.</span>
            <span>Scan the code using this page</span>
          </li>
          <li className="flex items-start">
            <span className="font-bold mr-2">4.</span>
            <span>Failure to check in may result in credit score penalties</span>
          </li>
        </ol>
      </div>

      {/* Upcoming Reservation (if any) */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Next Reservation</h3>
        <div className="space-y-2">
          <div className="flex items-center text-sm text-gray-600">
            <MapPin className="w-4 h-4 mr-2" />
            Study Room A - Library
          </div>
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="w-4 h-4 mr-2" />
            Today at 10:00 AM - 12:00 PM
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-500">
            Check in between 9:45 AM - 10:15 AM to avoid penalties
          </p>
        </div>
      </div>
    </div>
  );
}
