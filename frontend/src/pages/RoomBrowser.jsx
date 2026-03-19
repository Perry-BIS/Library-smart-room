import React, { useState, useEffect } from 'react';
import { Search, Users, MapPin, Clock, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuthStore } from '../stores/authStore';

export default function RoomBrowser() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedTime, setSelectedTime] = useState('09:00');
  const [duration, setDuration] = useState('1'); // Duration in hours
  const [showModal, setShowModal] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [reserving, setReserving] = useState(false);
  const { student } = useAuthStore();

  useEffect(() => {
    fetchRooms();
  }, [selectedDate, selectedTime]);

  const fetchRooms = async () => {
    try {
      setLoading(true);
      
      // Calculate end time based on duration
      const start = new Date(`${selectedDate}T${selectedTime}`);
      const end = new Date(start.getTime() + parseInt(duration) * 60 * 60 * 1000);

      const response = await api.get('/rooms', {
        params: {
          startTime: start.toISOString(),
          endTime: end.toISOString(),
        },
      });

      setRooms(response.rooms || []);
    } catch (error) {
      console.error('Failed to fetch rooms:', error);
      toast.error('Unable to load room list');
      // Fallback to mock rooms if API fails
      setRooms([
        { id: 1, name: 'Study Room A', building: 'Library', capacity: 4, equipment: 'Whiteboard, large screen' },
        { id: 2, name: 'Study Room B', building: 'Library', capacity: 6, equipment: 'Whiteboard, large screen, computers' },
        { id: 3, name: 'Conference Room 101', building: 'Student Center', capacity: 8, equipment: 'Projector, conference phone' },
        { id: 4, name: 'Discussion Room 1', building: 'Library', capacity: 4, equipment: 'Whiteboard, projector' },
        { id: 5, name: 'Discussion Room 2', building: 'Library', capacity: 2, equipment: 'Whiteboard' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReserveClick = (room) => {
    setSelectedRoom(room);
    setShowModal(true);
  };

  const handleReserve = async () => {
    if (!selectedRoom || !student) {
      toast.error('Please sign in first');
      return;
    }

    try {
      setReserving(true);
      
      const start = new Date(`${selectedDate}T${selectedTime}`);
      const end = new Date(start.getTime() + parseInt(duration) * 60 * 60 * 1000);

      const response = await api.post('/reservations', {
        studentId: student.studentId,
        roomId: selectedRoom.id,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      });

      if (response.success) {
        toast.success('Reservation successful!');
        setShowModal(false);
        setSelectedRoom(null);
        await fetchRooms();
      }
    } catch (error) {
      toast.error(error.message || 'Reservation failed');
    } finally {
      setReserving(false);
    }
  };

  const filteredRooms = rooms.filter(room =>
    room.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    room.building.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Browse Rooms</h1>
        <p className="text-gray-600 mt-2">Find and reserve study spaces across campus</p>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-lg shadow p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {/* Search */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search rooms or buildings..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Time */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Time</label>
            <input
              type="time"
              value={selectedTime}
              onChange={(e) => setSelectedTime(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Duration */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Duration (hours)</label>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="1">1 hour</option>
              <option value="2">2 hours</option>
              <option value="3">3 hours</option>
              <option value="4">4 hours</option>
            </select>
          </div>
        </div>
      </div>

      {/* Room List */}
      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="text-gray-500 mt-4">Loading...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRooms.map((room) => (
            <div key={room.id} className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{room.name}</h3>
                  <div className="flex items-center text-sm text-gray-600 mt-1">
                    <MapPin className="w-4 h-4 mr-1" />
                    {room.building}
                  </div>
                </div>
                <div className="bg-green-100 text-green-800 text-xs font-semibold px-2 py-1 rounded">
                  Available
                </div>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex items-center text-sm text-gray-600">
                  <Users className="w-4 h-4 mr-2" />
                  Capacity: {room.capacity} people
                </div>
                <div className="text-sm text-gray-600">
                  <strong>Equipment:</strong> {room.equipment}
                </div>
              </div>

              <button
                onClick={() => handleReserveClick(room)}
                className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors font-medium"
              >
                Reserve Room
              </button>
            </div>
          ))}
        </div>
      )}

      {!loading && filteredRooms.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500 text-lg">No rooms found matching your criteria</p>
        </div>
      )}

      {/* Reservation Modal */}
      {showModal && selectedRoom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Reserve {selectedRoom.name}</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                <p className="text-gray-900">{selectedDate}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Time</label>
                <p className="text-gray-900">
                  {selectedTime} - {new Date(new Date(`${selectedDate}T${selectedTime}`).getTime() + parseInt(duration) * 60 * 60 * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Capacity</label>
                <p className="text-gray-900">{selectedRoom.capacity} people</p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReserve}
                disabled={reserving}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {reserving ? 'Reserving...' : 'Confirm Reservation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
