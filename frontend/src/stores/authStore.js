import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const useAuthStore = create(
  persist(
    (set) => ({
      student: null,
      isAuthenticated: false,

      login: async (studentId) => {
        try {
          const response = await axios.post(`${API_URL}/auth/login`, { studentId });
          
          if (response.data.success) {
            set({
              student: response.data.student,
              isAuthenticated: true,
            });
            return response.data;
          }
          throw new Error(response.data.error || 'Login failed');
        } catch (error) {
          throw new Error(error.response?.data?.error || error.message || 'Login failed');
        }
      },

      logout: () => {
        set({
          student: null,
          isAuthenticated: false,
        });
      },

      updateStudent: (studentData) => {
        set((state) => ({
          student: { ...state.student, ...studentData },
        }));
      },

      refreshStudent: async () => {
        try {
          const state = useAuthStore.getState();
          if (!state.student?.studentId) return;

          const response = await axios.get(`${API_URL}/auth/profile/${state.student.studentId}`);
          
          if (response.data.success) {
            set({ student: response.data.student });
          }
        } catch (error) {
          console.error('Failed to refresh student data:', error);
        }
      },
    }),
    {
      name: 'umkc-smartroom-auth',
    }
  )
);
