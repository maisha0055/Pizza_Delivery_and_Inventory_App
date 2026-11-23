let io = null;

function initSocket(server) {
  const { Server } = require('socket.io');
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE']
    }
  });

  io.on('connection', (socket) => {
    // Join user or order specific tracking room
    socket.on('joinOrder', (orderId) => {
      socket.join(`order:${orderId}`);
    });

    socket.on('joinUser', (userId) => {
      socket.join(`user:${userId}`);
    });

    socket.on('joinAdmin', () => {
      socket.join('admin_channel');
    });

    socket.on('disconnect', () => {
      // Disconnected cleanly
    });
  });

  console.log('⚡ Socket.IO initialized for real-time tracking & admin dispatch');
  return io;
}

function getIO() {
  return io;
}

function broadcastOrderStatus(order) {
  if (!io) return;
  const orderId = order._id || order.id;
  io.to(`order:${orderId}`).emit('orderStatusChanged', order);
  if (order.userId) {
    io.to(`user:${order.userId}`).emit('orderStatusChanged', order);
  }
  io.to('admin_channel').emit('orderStatusChanged', order);
}

function broadcastNewOrder(order) {
  if (!io) return;
  io.to('admin_channel').emit('newOrderReceived', order);
}

function broadcastInventoryUpdate(item) {
  if (!io) return;
  io.to('admin_channel').emit('inventoryUpdated', item);
  io.emit('builderInventoryChanged', item);
}

module.exports = {
  initSocket,
  getIO,
  broadcastOrderStatus,
  broadcastNewOrder,
  broadcastInventoryUpdate
};
