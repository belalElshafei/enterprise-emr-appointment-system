import React, { createContext, useContext, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';
import { getAccessToken } from '../api/client.js';
import { useQueryClient } from '@tanstack/react-query';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const socketRef = useRef(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isAuthenticated) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    const token = getAccessToken();
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      // Socket connected
    });

    // Handle incoming appointment events: seamlessly invalidate queries so UI refreshes live
    const handleAppointmentEvent = (payload) => {
      // Invalidate active slot grid queries
      queryClient.invalidateQueries({ queryKey: ['slots'] });
      // Invalidate appointment list tables
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      // Invalidate dashboard metrics
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    };

    socket.on('appointment:created', handleAppointmentEvent);
    socket.on('appointment:updated', handleAppointmentEvent);
    socket.on('appointment:cancelled', handleAppointmentEvent);

    return () => {
      socket.off('appointment:created', handleAppointmentEvent);
      socket.off('appointment:updated', handleAppointmentEvent);
      socket.off('appointment:cancelled', handleAppointmentEvent);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, user, queryClient]);

  const joinSchedulerRoom = (doctorId, date) => {
    if (socketRef.current && doctorId && date) {
      socketRef.current.emit('join:scheduler', { doctorId, date });
    }
  };

  const leaveSchedulerRoom = (doctorId, date) => {
    if (socketRef.current && doctorId && date) {
      socketRef.current.emit('leave:scheduler', { doctorId, date });
    }
  };

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, joinSchedulerRoom, leaveSchedulerRoom }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
