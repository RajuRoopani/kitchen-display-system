/**
 * Kitchen Display System — Main App Component
 *
 * Orchestrates:
 * 1. WebSocket connection (senior_dev_1's ws-client)
 * 2. Order state management (senior_dev_1's order-store)
 * 3. Action dispatch (senior_dev_1's action-dispatcher)
 * 4. Kanban board layout (senior_dev_2's Kanban component)
 * 5. Detail modal (junior_dev_1's modal, if built)
 *
 * Lifecycle:
 * - On mount: Initialize WebSocket, order store, and action dispatcher
 * - Subscribe to WebSocket events and update order store
 * - Track connection status
 * - Render Kanban board + optional detail modal
 *
 * Integration Points:
 * - Imports from senior_dev_1: WebSocketClient, OrderStore, ActionDispatcher, types
 * - Imports from senior_dev_2: Kanban, ColumnHeader, MobileTabSelector
 * - Imports from junior_dev_1: OrderCard, CardContainer, (ActionButtons optional)
 * - Imports from junior_dev_2: (CardContainer wrapper, mobile testing hooks)
 */

import React, { useEffect, useState } from 'react';
import { Kanban } from './components/Kanban';
import { initializeOrderHooks } from './hooks/useOrder';
import type {
  IncomingMessage,
  Order,
  OrderData,
  OrderStatus,
} from './types';

/**
 * Import senior_dev_1's core services (assumes they're exported from index files)
 */
// TODO: These imports will be available once senior_dev_1 exports them
// import { WebSocketClient } from './client/ws-client';
// import { OrderStore } from './client/order-store';
// import { ActionDispatcher } from './client/action-dispatcher';

/**
 * Mock implementations for development/testing
 * (Will be replaced with real imports once senior_dev_1 provides exports)
 */

// Minimal stub for demo purposes — will be replaced
interface IWebSocketClient {
  connect(): Promise<void>;
  disconnect(): void;
  isConnected(): boolean;
  onConnected(callback: () => void): () => void;
  onDisconnected(callback: () => void): () => void;
  onMessage(callback: (msg: IncomingMessage) => void): () => void;
  onError(callback: (error: Error) => void): () => void;
}

interface IOrderStore {
  orders: Map<string, Order>;
  upsertOrder(order: Order): void;
  removeOrder(orderId: string): void;
  updateOrderStatus(orderId: string, newStatus: OrderStatus): void;
  replaceAllOrders(orders: Order[]): void;
  setIsLoading(orderId: string, loading: boolean): void;
  getOrdersByStatus(status: OrderStatus): Order[];
  getOrder(orderId: string): Order | undefined;
  getAllOrders(): Order[];
  getMetrics(): any;
  startDismissTimer(orderId: string, delayMs: number): void;
  cancelDismissTimer(orderId: string): void;
  cancelAllDismissTimers(): void;
  subscribe(listener: (store: IOrderStore) => void): () => void;
}

interface IActionDispatcher {
  dispatch(
    orderId: string,
    action: 'ACCEPT' | 'READY' | 'COMPLETE' | 'CANCEL'
  ): Promise<void>;
  cancelPending(): void;
}

/**
 * App Component: Main orchestrator for KDS
 */
const App: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [appReady, setAppReady] = useState<boolean>(false);
  const [wsClient, setWsClient] = useState<IWebSocketClient | null>(null);
  const [orderStore, setOrderStore] = useState<IOrderStore | null>(null);
  const [actionDispatcher, setActionDispatcher] =
    useState<IActionDispatcher | null>(null);

  /**
   * Initialize app on mount
   * Sets up WebSocket, order store, and action dispatcher
   */
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // TODO: Import real implementations from senior_dev_1
        // For now, this is a placeholder that will be filled in
        // once senior_dev_1's components are ready

        console.log('App: Initializing KDS...');

        // In production, these would be:
        // const ws = new WebSocketClient(WS_URL);
        // const store = new OrderStore();
        // const dispatcher = new ActionDispatcher(ws, store);

        // await ws.connect();

        // setWsClient(ws);
        // setOrderStore(store);
        // setActionDispatcher(dispatcher);
        // initializeOrderHooks(store, dispatcher);

        // TODO: Subscribe to WebSocket events
        // ws.onConnected(() => setIsConnected(true));
        // ws.onDisconnected(() => setIsConnected(false));
        // ws.onMessage((msg) => handleWebSocketMessage(msg, store));
        // ws.onError((error) => console.error('WS Error:', error));

        // For now, mark as ready even without real backend
        setAppReady(true);
        setIsConnected(true);

        console.log('App: KDS initialized successfully');
      } catch (error) {
        console.error('App: Failed to initialize', error);
        setAppReady(true); // Still render, but offline
      }
    };

    initializeApp();

    // Cleanup on unmount
    return () => {
      wsClient?.disconnect();
    };
  }, [wsClient]);

  /**
   * Handle incoming WebSocket messages
   * Routes different message types to appropriate store methods
   */
  const handleWebSocketMessage = (
    msg: IncomingMessage,
    store: IOrderStore
  ): void => {
    switch (msg.type) {
      case 'ORDER_NEW':
        // New order arrived
        const newOrder: Order = {
          orderId: msg.orderId,
          customerName: msg.customerName,
          items: msg.items,
          status: msg.status,
          createdAt: msg.createdAt,
          updatedAt: msg.timestamp,
        };
        store.upsertOrder(newOrder);
        console.log('Order received:', msg.orderId);
        break;

      case 'ORDER_UPDATE':
        // Order status changed
        const existingOrder = store.getOrder(msg.orderId);
        if (existingOrder) {
          const wasTerminal =
            existingOrder.status === 'Completed' ||
            existingOrder.status === 'Cancelled';
          const isNowTerminal =
            msg.status === 'Completed' || msg.status === 'Cancelled';

          store.updateOrderStatus(msg.orderId, msg.status);

          // Start dismiss timer if order just became terminal
          if (isNowTerminal && !wasTerminal) {
            const delayMs =
              msg.status === 'Completed' ? 5000 : 10000;
            store.startDismissTimer(msg.orderId, delayMs);
          }

          console.log(`Order ${msg.orderId} → ${msg.status}`);
        }
        break;

      case 'STATE_SYNC':
        // Full state sync after reconnection
        store.cancelAllDismissTimers();

        // Convert OrderData to Order format
        const orders: Order[] = msg.orders.map((od: OrderData) => ({
          orderId: od.orderId,
          customerName: od.customerName,
          items: od.items,
          status: od.status,
          createdAt: od.createdAt,
          updatedAt: od.updatedAt,
        }));

        store.replaceAllOrders(orders);

        // Restart timers for terminal orders
        for (const order of orders) {
          if (order.status === 'Completed') {
            store.startDismissTimer(order.orderId, 5000);
          } else if (order.status === 'Cancelled') {
            store.startDismissTimer(order.orderId, 10000);
          }
        }

        console.log(`State synced: ${orders.length} orders`);
        break;

      case 'CONFIRMATION':
        // Confirmation of action from backend
        console.log(
          `Action ${msg.action} confirmed for ${msg.orderId}: ${msg.success}`
        );
        break;

      case 'ERROR':
        // Error from backend
        console.error(`Backend error: ${msg.code} - ${msg.reason}`);
        break;

      default:
        console.warn('Unknown message type:', msg);
    }
  };

  /**
   * Render loading state or main app
   */
  if (!appReady) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          backgroundColor: '#f9f9f9',
          fontSize: '14px',
          color: '#999',
        }}
      >
        <div>Initializing Kitchen Display System...</div>
      </div>
    );
  }

  return (
    <div id="kds-dashboard">
      {/* Main Kanban Board */}
      <Kanban
        isConnected={isConnected}
        onOrderClick={(orderId) => {
          // TODO: Open detail modal with order details
          console.log('Order clicked:', orderId);
        }}
      />

      {/* TODO: Detail Modal Component (junior_dev_1)
          Place here when available:
          {selectedOrderId && (
            <OrderDetailModal
              orderId={selectedOrderId}
              onClose={() => setSelectedOrderId(null)}
              orderStore={orderStore}
              actionDispatcher={actionDispatcher}
            />
          )}
      */}
    </div>
  );
};

export default App;
