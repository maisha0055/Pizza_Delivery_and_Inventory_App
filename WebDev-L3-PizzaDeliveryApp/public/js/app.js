const { useState, useEffect, useRef, useMemo } = React;

// Main Application Component
function OasisPizzaApp() {
  // Theme State (Light / Dark Mode)
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('oasis_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (e) { return 'light'; }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('oasis_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  // Navigation & User State
  const [view, setView] = useState('menu'); // 'menu' | 'builder' | 'tracking' | 'admin'
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('oasis_user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) { return null; }
  });
  const [token, setToken] = useState(() => localStorage.getItem('oasis_token') || '');
  
  // Modals
  const [authModal, setAuthModal] = useState(null); // 'login' | 'register' | 'forgot' | 'reset' | null
  const [cartOpen, setCartOpen] = useState(false);
  const [resetTokenParam, setResetTokenParam] = useState('');
  const [toast, setToast] = useState(null);

  // Data State
  const [pizzas, setPizzas] = useState([]);
  const [pizzaCategoryFilter, setPizzaCategoryFilter] = useState('All');
  const [builderOptions, setBuilderOptions] = useState({ bases: [], sauces: [], cheeses: [], veggies: [] });
  
  // Custom Pizza Builder State (4 Steps)
  const [builderStep, setBuilderStep] = useState(1);
  const [customPizza, setCustomPizza] = useState({
    base: 'Hand Tossed',
    sauce: 'Classic Marinara',
    cheese: 'Fresh Mozzarella',
    vegetables: ['Bell Peppers', 'Red Onions']
  });

  // Cart State
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('oasis_cart');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });

  // Order & Tracking State
  const [trackingOrderId, setTrackingOrderId] = useState(null);
  const [activeOrder, setActiveOrder] = useState(null);
  const [myOrders, setMyOrders] = useState([]);
  const [socketConnected, setSocketConnected] = useState(false);

  // Admin Dashboard State
  const [adminLoggedIn, setAdminLoggedIn] = useState(false);
  const [adminTab, setAdminTab] = useState('orders'); // 'orders' | 'inventory' | 'emails'
  const [adminOrders, setAdminOrders] = useState([]);
  const [adminInventory, setAdminInventory] = useState([]);
  const [emailLogs, setEmailLogs] = useState([]);
  const [adminCreds, setAdminCreds] = useState({ email: 'admin@oasis.pizza', password: 'Admin@12345' });

  // Checkout & Delivery State
  const [deliveryInfo, setDeliveryInfo] = useState({
    phone: '+91 98765 43210',
    address: '221B Baker Street, Central Avenue'
  });
  const [paymentModal, setPaymentModal] = useState(null);

  const socketRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Check URL hash for direct links (e.g., #admin, #verify=..., #reset=...)
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash;
      if (hash === '#admin') {
        setView('admin');
      } else if (hash.startsWith('#verify=')) {
        const verifyToken = hash.replace('#verify=', '');
        verifyEmailToken(verifyToken);
      } else if (hash.startsWith('#reset=')) {
        const rToken = hash.replace('#reset=', '');
        setResetTokenParam(rToken);
        setAuthModal('reset');
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Save Cart & User to localStorage
  useEffect(() => {
    localStorage.setItem('oasis_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (user && token) {
      localStorage.setItem('oasis_user', JSON.stringify(user));
      localStorage.setItem('oasis_token', token);
      if (user.role === 'admin') setAdminLoggedIn(true);
    } else {
      localStorage.removeItem('oasis_user');
      localStorage.removeItem('oasis_token');
      setAdminLoggedIn(false);
    }
  }, [user, token]);

  // Initialize Socket.io
  useEffect(() => {
    try {
      const s = io();
      socketRef.current = s;

      s.on('connect', () => {
        setSocketConnected(true);
        if (user) {
          s.emit('joinUser', user.id || user._id);
        }
        if (adminLoggedIn) {
          s.emit('joinAdmin');
        }
      });

      s.on('disconnect', () => {
        setSocketConnected(false);
      });

      s.on('orderStatusChanged', (updatedOrder) => {
        showToast(`Order ${updatedOrder.orderNumber} is now: ${updatedOrder.orderStatus}`, 'info');
        setActiveOrder((prev) => {
          if (prev && (prev._id === updatedOrder._id || prev.id === updatedOrder.id)) {
            return updatedOrder;
          }
          return prev;
        });
        setAdminOrders((prev) => prev.map(o => (o._id === updatedOrder._id || o.id === updatedOrder.id) ? updatedOrder : o));
      });

      s.on('newOrderReceived', (newOrder) => {
        setAdminOrders((prev) => [newOrder, ...prev]);
        showToast(`🔔 New Order Received: ${newOrder.orderNumber}`, 'info');
      });

      s.on('inventoryUpdated', (updatedItem) => {
        setAdminInventory((prev) => prev.map(i => (i._id === updatedItem._id || i.id === updatedItem.id) ? updatedItem : i));
        fetchBuilderOptions();
      });

      return () => s.disconnect();
    } catch (err) {
      console.warn('Socket connection fallback to polling:', err);
    }
  }, [user, adminLoggedIn]);

  // Load initial data
  useEffect(() => {
    fetchPizzas();
    fetchBuilderOptions();
  }, []);

  // Polling fallback for active order status
  useEffect(() => {
    if (view === 'tracking' && trackingOrderId && token) {
      const interval = setInterval(() => {
        fetchOrderDetails(trackingOrderId);
      }, 4000);
      return () => clearInterval(interval);
    }
  }, [view, trackingOrderId, token]);

  // Fetch API Helpers
  const fetchPizzas = async () => {
    try {
      const res = await fetch('/api/pizzas');
      const data = await res.json();
      if (data.success) setPizzas(data.pizzas);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchBuilderOptions = async () => {
    try {
      const res = await fetch('/api/pizzas/builder-options');
      const data = await res.json();
      if (data.success) {
        setBuilderOptions(data.options);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchOrderDetails = async (orderId) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setActiveOrder(data.order);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchMyOrders = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/orders/my-orders', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setMyOrders(data.orders);
        if (data.orders.length > 0 && !trackingOrderId) {
          setTrackingOrderId(data.orders[0]._id || data.orders[0].id);
          setActiveOrder(data.orders[0]);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const verifyEmailToken = async (vToken) => {
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: vToken })
      });
      const data = await res.json();
      if (data.success) {
        showToast('🎉 Email verified successfully! Your account is activated.', 'success');
        if (user) {
          setUser({ ...user, isVerified: true });
        }
      } else {
        showToast(data.message || 'Verification failed', 'danger');
      }
    } catch (e) {
      showToast('Error verifying email token', 'danger');
    }
  };

  // Admin Data Loaders
  const loadAdminData = async () => {
    if (!token) return;
    try {
      const [ordRes, invRes, mailRes] = await Promise.all([
        fetch('/api/orders', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/inventory', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/auth/email-logs')
      ]);
      const [ordersData, invData, mailData] = await Promise.all([ordRes.json(), invRes.json(), mailRes.json()]);

      if (ordersData.success) setAdminOrders(ordersData.orders);
      if (invData.success) setAdminInventory(invData.inventory);
      if (mailData.success) setEmailLogs(mailData.emails);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (view === 'admin' && adminLoggedIn) {
      loadAdminData();
    }
  }, [view, adminLoggedIn]);

  // Cart Management
  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find(i => i.id === item.id && !i.isCustom);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    showToast(`Added ${item.name} to cart!`, 'success');
  };

  const updateCartQuantity = (index, delta) => {
    setCart((prev) => {
      const updated = [...prev];
      const target = updated[index];
      const newQty = target.quantity + delta;
      if (newQty <= 0) {
        updated.splice(index, 1);
      } else {
        updated[index] = { ...target, quantity: newQty };
      }
      return updated;
    });
  };

  const clearCart = () => setCart([]);

  // Calculate Custom Pizza Price dynamically
  const calculatedCustomPrice = useMemo(() => {
    let price = 150; // Base starting price
    const baseObj = builderOptions.bases.find(b => b.name === customPizza.base);
    if (baseObj) price += (baseObj.price || 0);

    const sauceObj = builderOptions.sauces.find(s => s.name === customPizza.sauce);
    if (sauceObj) price += (sauceObj.price || 0);

    const cheeseObj = builderOptions.cheeses.find(c => c.name === customPizza.cheese);
    if (cheeseObj) price += (cheeseObj.price || 0);

    customPizza.vegetables.forEach(vName => {
      const vegObj = builderOptions.veggies.find(v => v.name === vName);
      if (vegObj) price += (vegObj.price || 0);
    });

    return price;
  }, [customPizza, builderOptions]);

  const addCustomPizzaToCart = () => {
    const customItem = {
      id: 'custom_' + Date.now(),
      name: `Custom Pizza (${customPizza.base})`,
      price: calculatedCustomPrice,
      unitPrice: calculatedCustomPrice,
      isCustom: true,
      customConfig: { ...customPizza },
      quantity: 1
    };
    setCart((prev) => [...prev, customItem]);
    showToast('Custom crafted pizza added to your cart!', 'success');
    setCartOpen(true);
  };

  // Cart Totals
  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  }, [cart]);

  const cartTax = useMemo(() => Math.round(cartSubtotal * 0.05), [cartSubtotal]);
  const cartDelivery = cartSubtotal > 500 ? 0 : (cartSubtotal > 0 ? 40 : 0);
  const cartGrandTotal = cartSubtotal + cartTax + cartDelivery;

  // Checkout Process
  const handleInitiateOrder = async () => {
    if (!user) {
      setAuthModal('login');
      showToast('Please sign in or register to place your order', 'info');
      return;
    }

    if (cart.length === 0) {
      showToast('Your cart is empty', 'danger');
      return;
    }

    try {
      const orderPayload = {
        customerPhone: deliveryInfo.phone,
        deliveryAddress: deliveryInfo.address,
        items: cart.map(item => ({
          pizzaId: item.isCustom ? null : (item._id || item.id),
          name: item.name,
          isCustom: Boolean(item.isCustom),
          customConfig: item.customConfig || null,
          quantity: item.quantity,
          unitPrice: item.price,
          totalPrice: item.price * item.quantity
        }))
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(orderPayload)
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || 'Failed to initialize order');
      }

      // Initialize Razorpay payment
      const payRes = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ orderId: data.order._id || data.order.id })
      });
      const payData = await payRes.json();

      setPaymentModal({
        order: data.order,
        razorpayData: payData
      });
      setCartOpen(false);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  // Handle Razorpay Payment Confirmation (Test Mode Simulation)
  const confirmPayment = async (status = 'success') => {
    if (!paymentModal) return;
    const { order, razorpayData } = paymentModal;

    if (status === 'failure') {
      showToast('Payment was cancelled or failed', 'danger');
      setPaymentModal(null);
      return;
    }

    try {
      const res = await fetch('/api/payment/verify-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          orderId: order._id || order.id,
          razorpay_order_id: razorpayData.razorpayOrderId || 'order_mock_test',
          razorpay_payment_id: 'pay_rzp_' + Math.floor(100000 + Math.random() * 900000),
          razorpay_signature: 'simulated_success_signature',
          isSimulation: true
        })
      });

      const data = await res.json();
      if (data.success) {
        showToast('🎉 Payment confirmed! Your pizza is being prepared.', 'success');
        clearCart();
        setPaymentModal(null);
        setTrackingOrderId(data.order._id || data.order.id);
        setActiveOrder(data.order);
        setView('tracking');
      } else {
        showToast(data.message || 'Payment verification failed', 'danger');
      }
    } catch (e) {
      showToast('Payment verification network error', 'danger');
    }
  };

  // Sauce color mapping helper for visual pizza canvas
  const getSauceColor = (sauceName) => {
    switch (sauceName) {
      case 'Classic Marinara': return '#dc2626';
      case 'Spicy Peri-Peri': return '#991b1b';
      case 'Creamy Alfredo': return '#fef08a';
      case 'Tangy BBQ': return '#78350f';
      case 'Pesto Basilico': return '#15803d';
      default: return '#dc2626';
    }
  };

  return (
    <div className="app-wrapper">
      {/* Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          zIndex: 1100,
          background: toast.type === 'danger' ? '#ef4444' : (toast.type === 'info' ? '#0284c7' : '#10b981'),
          color: 'white',
          padding: '12px 20px',
          borderRadius: '10px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontWeight: 600,
          fontSize: '0.92rem',
          animation: 'slideUp 0.3s ease'
        }}>
          <i className={toast.type === 'danger' ? 'fas fa-exclamation-circle' : (toast.type === 'info' ? 'fas fa-info-circle' : 'fas fa-check-circle')}></i>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Atelier Announcement Ribbon */}
      <div className="atelier-ribbon">
        🔥 Wood-Fired Atelier • Free Delivery on Orders Over ₹500 • Live Kitchen Tracking
      </div>

      {/* Top Navigation */}
      <nav className="navbar">
        <div className="nav-container">
          <div className="brand-logo" onClick={() => setView('menu')}>
            <div className="brand-emblem">🍕</div>
            <div className="brand-text-group">
              <span className="brand-name">Oasis Pizza</span>
              <span className="brand-sub">Wood-Fired Atelier</span>
            </div>
          </div>

          <div className="nav-links">
            <button className={`nav-btn ${view === 'menu' ? 'active' : ''}`} onClick={() => setView('menu')}>
              <i className="fas fa-pizza-slice"></i>
              <span>Menu</span>
            </button>
            <button className={`nav-btn ${view === 'builder' ? 'active' : ''}`} onClick={() => setView('builder')}>
              <i className="fas fa-magic"></i>
              <span>Custom Builder</span>
            </button>
            <button className={`nav-btn ${view === 'tracking' ? 'active' : ''}`} onClick={() => {
              setView('tracking');
              fetchMyOrders();
            }}>
              <i className="fas fa-truck"></i>
              <span>Track Orders</span>
            </button>
            <button className={`nav-btn ${view === 'admin' ? 'active' : ''}`} onClick={() => setView('admin')}>
              <i className="fas fa-shield-alt"></i>
              <span>Admin Portal</span>
            </button>

            {/* Light / Dark Mode Toggle */}
            <button
              className="theme-toggle-btn"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle color theme"
            >
              <i className={theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon'}></i>
            </button>

            {/* Cart Button */}
            <button className="cart-btn" onClick={() => setCartOpen(true)}>
              <i className="fas fa-shopping-bag"></i>
              <span>Cart</span>
              {cart.length > 0 && <span className="cart-badge">{cart.reduce((s, i) => s + i.quantity, 0)}</span>}
            </button>

            {/* User Profile or Login */}
            {user ? (
              <div className="user-profile-badge">
                <i className="fas fa-user-circle" style={{ color: 'var(--primary)', fontSize: '1.15rem' }}></i>
                <span>{user.name}</span>
                {user.role === 'admin' && <span style={{ background: 'var(--primary)', color: 'white', fontSize: '0.65rem', padding: '2px 6px', borderRadius: 4 }}>ADMIN</span>}
                <button
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', marginLeft: 4 }}
                  title="Logout"
                  onClick={() => {
                    setUser(null);
                    setToken('');
                    showToast('Logged out successfully');
                  }}
                >
                  <i className="fas fa-sign-out-alt"></i>
                </button>
              </div>
            ) : (
              <button className="btn-outline" style={{ padding: '7px 14px', borderRadius: 9999 }} onClick={() => setAuthModal('login')}>
                <i className="fas fa-user"></i>
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Header (Visible on Menu view) */}
      {view === 'menu' && (
        <header className="hero-section">
          <div className="hero-pattern"></div>
          <div className="hero-container">
            <div>
              <div className="hero-tag">
                <i className="fas fa-fire"></i> Stone-Baked Daily • 72h Cold Fermented
              </div>
              <h1 className="hero-title">
                Wood-Fired Craft, <span>Delivered Hot</span> to Your Table.
              </h1>
              <p className="hero-desc">
                Hand-stretched Italian dough, San Marzano tomatoes, and fresh artisanal toppings. Order a chef signature or compose your own custom pizza layer by layer.
              </p>
              <div className="hero-actions">
                <button className="btn-primary" onClick={() => setView('builder')}>
                  <i className="fas fa-sliders-h"></i>
                  <span>Craft Custom Pizza</span>
                </button>
                <button className="btn-secondary" onClick={() => {
                  const el = document.getElementById('menu-grid-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}>
                  <i className="fas fa-utensils"></i>
                  <span>Explore Signature Menu</span>
                </button>
              </div>
              <div className="hero-metrics">
                <div className="hero-metric-item">
                  <strong>450°C</strong>
                  <span>Stone Deck Oven</span>
                </div>
                <div className="hero-metric-item">
                  <strong>5 Bases · 5 Sauces</strong>
                  <span>Custom Builder</span>
                </div>
                <div className="hero-metric-item">
                  <strong>Real-Time</strong>
                  <span>Live Order Dispatch</span>
                </div>
              </div>
            </div>

            <div className="hero-card-preview">
              <span className="hero-chef-badge">Chef's Pick</span>
              <img
                src="https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80"
                alt="Artisan Pizza"
                className="hero-pizza-img"
              />
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.25rem' }}>Truffle & Forest Funghi</div>
              <div style={{ color: '#ff9a76', fontFamily: 'var(--font-mono)', fontWeight: 700, marginTop: 6 }}>₹499 • Wood-Fired</div>
            </div>
          </div>
        </header>
      )}

      {/* MAIN VIEW CONTENT */}
      <main className="main-content">
        {/* VIEW 1: SIGNATURE PIZZA MENU */}
        {view === 'menu' && (
          <section id="menu-grid-section">
            <div className="section-header">
              <div className="section-pretitle">Gourmet Selection</div>
              <h2 className="section-title">Signature Pizzas</h2>
              <p className="section-subtitle">Baked fresh in our authentic high-temperature stone ovens.</p>
            </div>

            {/* Filter Chips */}
            <div className="category-tabs">
              {['All', 'Veg', 'Non-Veg'].map(cat => (
                <button
                  key={cat}
                  className={`filter-chip ${pizzaCategoryFilter === cat ? 'active' : ''}`}
                  onClick={() => setPizzaCategoryFilter(cat)}
                >
                  {cat === 'All' ? '🍕 All Pizzas' : (cat === 'Veg' ? '🥬 Pure Vegetarian' : '🍖 Meat & Poultry')}
                </button>
              ))}
            </div>

            {/* Grid */}
            <div className="pizza-grid">
              {pizzas
                .filter(p => pizzaCategoryFilter === 'All' || p.category === pizzaCategoryFilter)
                .map((pizza) => (
                  <div key={pizza._id || pizza.id} className="pizza-card">
                    <div className="pizza-img-wrap">
                      <img src={pizza.image} alt={pizza.name} className="pizza-img" />
                      <span className={`pizza-badge-category ${pizza.category === 'Veg' ? 'badge-veg' : 'badge-non-veg'}`}>
                        <i className={`fas fa-circle ${pizza.category === 'Veg' ? 'text-green' : 'text-red'}`} style={{ fontSize: '0.5rem' }}></i>
                        {pizza.category}
                      </span>
                    </div>

                    <div className="pizza-body">
                      <h3 className="pizza-title">{pizza.name}</h3>
                      <p className="pizza-desc">{pizza.description}</p>

                      <div className="pizza-specs">
                        <span className="spec-pill"><strong>Base:</strong> {pizza.base}</span>
                        <span className="spec-pill"><strong>Sauce:</strong> {pizza.sauce}</span>
                        <span className="spec-pill"><strong>Cheese:</strong> {pizza.cheese}</span>
                      </div>

                      <div className="pizza-footer">
                        <div className="pizza-price">
                          ₹{pizza.price} <small>incl. taxes</small>
                        </div>
                        <button className="btn-card-add" onClick={() => addToCart(pizza)}>
                          <i className="fas fa-plus"></i> Add
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}

        {/* VIEW 2: CUSTOM PIZZA BUILDER FLOW (4 STEPS + LIVE CANVAS) */}
        {view === 'builder' && (
          <section>
            <div className="section-header">
              <div className="section-pretitle">Interactive Pizza Studio</div>
              <h2 className="section-title">Build Your Custom Pizza</h2>
              <p className="section-subtitle">
                Select from 5 artisan bases, 5 sauces, premium cheeses, and unlimited fresh farm veggies. Watch your pizza come to life!
              </p>
            </div>

            <div className="builder-layout">
              {/* Left Canvas Preview Panel */}
              <div className="builder-canvas-panel">
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 14 }}>Live Pizza Preview</h3>
                
                <div className="pizza-canvas-wrapper">
                  <div className="pizza-canvas-board"></div>
                  {/* Crust Layer */}
                  <div className={`pizza-crust-layer ${customPizza.base === 'Cheese Burst' ? 'cheese-burst' : ''}`}></div>
                  {/* Sauce Layer */}
                  <div
                    className="pizza-sauce-layer"
                    style={{ backgroundColor: getSauceColor(customPizza.sauce) }}
                  ></div>
                  {/* Cheese Melt Layer */}
                  <div className="pizza-cheese-layer"></div>
                  {/* Interactive Topping Sprites */}
                  <div className="pizza-toppings-layer">
                    {customPizza.vegetables.includes('Bell Peppers') && (
                      <>
                        <span className="topping-sprite" style={{ top: '25%', left: '30%' }}>🫑</span>
                        <span className="topping-sprite" style={{ top: '65%', left: '55%' }}>🫑</span>
                        <span className="topping-sprite" style={{ top: '40%', left: '70%' }}>🫑</span>
                      </>
                    )}
                    {customPizza.vegetables.includes('Red Onions') && (
                      <>
                        <span className="topping-sprite" style={{ top: '30%', left: '60%' }}>🧅</span>
                        <span className="topping-sprite" style={{ top: '70%', left: '30%' }}>🧅</span>
                      </>
                    )}
                    {customPizza.vegetables.includes('Black Olives') && (
                      <>
                        <span className="topping-sprite" style={{ top: '50%', left: '45%' }}>🫒</span>
                        <span className="topping-sprite" style={{ top: '20%', left: '50%' }}>🫒</span>
                        <span className="topping-sprite" style={{ top: '75%', left: '45%' }}>🫒</span>
                      </>
                    )}
                    {customPizza.vegetables.includes('Button Mushrooms') && (
                      <>
                        <span className="topping-sprite" style={{ top: '40%', left: '25%' }}>🍄</span>
                        <span className="topping-sprite" style={{ top: '55%', left: '65%' }}>🍄</span>
                      </>
                    )}
                    {customPizza.vegetables.includes('Pickled Jalapeños') && (
                      <>
                        <span className="topping-sprite" style={{ top: '35%', left: '48%' }}>🌶️</span>
                        <span className="topping-sprite" style={{ top: '60%', left: '40%' }}>🌶️</span>
                      </>
                    )}
                    {customPizza.vegetables.includes('Golden Sweet Corn') && (
                      <>
                        <span className="topping-sprite" style={{ top: '25%', left: '70%' }}>🌽</span>
                        <span className="topping-sprite" style={{ top: '70%', left: '68%' }}>🌽</span>
                      </>
                    )}
                    {customPizza.vegetables.includes('Sundried Tomatoes') && (
                      <>
                        <span className="topping-sprite" style={{ top: '50%', left: '25%' }}>🍅</span>
                        <span className="topping-sprite" style={{ top: '35%', left: '35%' }}>🍅</span>
                      </>
                    )}
                    {customPizza.vegetables.includes('Baby Spinach') && (
                      <>
                        <span className="topping-sprite" style={{ top: '45%', left: '55%' }}>🥬</span>
                        <span className="topping-sprite" style={{ top: '65%', left: '25%' }}>🥬</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="builder-recipe-card">
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Selected Recipe:</div>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem', marginTop: 4, color: 'var(--text-main)' }}>
                    {customPizza.base} • {customPizza.sauce}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                    {customPizza.cheese}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Toppings ({customPizza.vegetables.length}): {customPizza.vegetables.join(', ') || 'No extra veggies'}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Estimated Price:</span>
                  <span style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>₹{calculatedCustomPrice}</span>
                </div>

                <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={addCustomPizzaToCart}>
                  <i className="fas fa-cart-plus"></i> Add Custom Pizza to Cart
                </button>
              </div>

              {/* Right Steps & Options Grid */}
              <div className="builder-options-panel">
                {/* 4 Steps Nav */}
                <div className="builder-step-nav">
                  <button className={`step-tab ${builderStep === 1 ? 'active' : ''}`} onClick={() => setBuilderStep(1)}>
                    <span>1. Base (5)</span>
                  </button>
                  <button className={`step-tab ${builderStep === 2 ? 'active' : ''}`} onClick={() => setBuilderStep(2)}>
                    <span>2. Sauce (5)</span>
                  </button>
                  <button className={`step-tab ${builderStep === 3 ? 'active' : ''}`} onClick={() => setBuilderStep(3)}>
                    <span>3. Cheese</span>
                  </button>
                  <button className={`step-tab ${builderStep === 4 ? 'active' : ''}`} onClick={() => setBuilderStep(4)}>
                    <span>4. Vegetables</span>
                  </button>
                </div>

                {/* STEP 1: CHOOSE A PIZZA BASE (5 options) */}
                {builderStep === 1 && (
                  <div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 6 }}>Step 1: Choose Your Pizza Crust</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 20 }}>
                      Select 1 of our 5 stone-baked crust variations.
                    </p>
                    <div className="ingredient-options-grid">
                      {builderOptions.bases.map((base) => (
                        <div
                          key={base._id || base.name}
                          className={`ingredient-card ${customPizza.base === base.name ? 'selected' : ''}`}
                          onClick={() => setCustomPizza({ ...customPizza, base: base.name })}
                        >
                          <div className="ingredient-header">
                            <span className="ingredient-name">{base.name}</span>
                            <span className="ingredient-price">+{base.price ? `₹${base.price}` : 'Free'}</span>
                          </div>
                          <p className="ingredient-desc">{base.description}</p>
                          <span className={`stock-indicator ${base.stock > base.threshold ? 'in-stock' : (base.stock > 0 ? 'low-stock' : 'out-of-stock')}`}>
                            <i className="fas fa-circle" style={{ fontSize: '0.5rem' }}></i>
                            {base.stock > 0 ? `${base.stock} in stock` : 'Out of Stock'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 2: CHOOSE A SAUCE (5 options) */}
                {builderStep === 2 && (
                  <div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 6 }}>Step 2: Choose Your Gourmet Sauce</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 20 }}>
                      Select 1 of our 5 signature simmered sauces.
                    </p>
                    <div className="ingredient-options-grid">
                      {builderOptions.sauces.map((sauce) => (
                        <div
                          key={sauce._id || sauce.name}
                          className={`ingredient-card ${customPizza.sauce === sauce.name ? 'selected' : ''}`}
                          onClick={() => setCustomPizza({ ...customPizza, sauce: sauce.name })}
                        >
                          <div className="ingredient-header">
                            <span className="ingredient-name">{sauce.name}</span>
                            <span className="ingredient-price">+{sauce.price ? `₹${sauce.price}` : 'Free'}</span>
                          </div>
                          <p className="ingredient-desc">{sauce.description}</p>
                          <span className={`stock-indicator ${sauce.stock > sauce.threshold ? 'in-stock' : (sauce.stock > 0 ? 'low-stock' : 'out-of-stock')}`}>
                            <i className="fas fa-circle" style={{ fontSize: '0.5rem' }}></i>
                            {sauce.stock > 0 ? `${sauce.stock} in stock` : 'Out of Stock'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 3: CHOOSE A CHEESE TYPE */}
                {builderStep === 3 && (
                  <div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 6 }}>Step 3: Choose Your Artisan Cheese</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 20 }}>
                      Choose your favorite melting cheese layer.
                    </p>
                    <div className="ingredient-options-grid">
                      {builderOptions.cheeses.map((cheese) => (
                        <div
                          key={cheese._id || cheese.name}
                          className={`ingredient-card ${customPizza.cheese === cheese.name ? 'selected' : ''}`}
                          onClick={() => setCustomPizza({ ...customPizza, cheese: cheese.name })}
                        >
                          <div className="ingredient-header">
                            <span className="ingredient-name">{cheese.name}</span>
                            <span className="ingredient-price">+{cheese.price ? `₹${cheese.price}` : 'Free'}</span>
                          </div>
                          <p className="ingredient-desc">{cheese.description}</p>
                          <span className={`stock-indicator ${cheese.stock > cheese.threshold ? 'in-stock' : (cheese.stock > 0 ? 'low-stock' : 'out-of-stock')}`}>
                            <i className="fas fa-circle" style={{ fontSize: '0.5rem' }}></i>
                            {cheese.stock > 0 ? `${cheese.stock} in stock` : 'Out of Stock'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 4: CHOOSE VEGETABLES (Multiple Select) */}
                {builderStep === 4 && (
                  <div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 6 }}>Step 4: Pick Farm-Fresh Vegetables</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 20 }}>
                      Multiple select: tap to add or remove toppings from your pizza.
                    </p>
                    <div className="ingredient-options-grid">
                      {builderOptions.veggies.map((veg) => {
                        const isSelected = customPizza.vegetables.includes(veg.name);
                        return (
                          <div
                            key={veg._id || veg.name}
                            className={`ingredient-card ${isSelected ? 'selected' : ''}`}
                            onClick={() => {
                              if (isSelected) {
                                setCustomPizza({
                                  ...customPizza,
                                  vegetables: customPizza.vegetables.filter(v => v !== veg.name)
                                });
                              } else {
                                setCustomPizza({
                                  ...customPizza,
                                  vegetables: [...customPizza.vegetables, veg.name]
                                });
                              }
                            }}
                          >
                            <div className="ingredient-header">
                              <span className="ingredient-name">{veg.name}</span>
                              <span className="ingredient-price">+{veg.price ? `₹${veg.price}` : 'Free'}</span>
                            </div>
                            <p className="ingredient-desc">{veg.description}</p>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span className={`stock-indicator ${veg.stock > veg.threshold ? 'in-stock' : (veg.stock > 0 ? 'low-stock' : 'out-of-stock')}`}>
                                <i className="fas fa-circle" style={{ fontSize: '0.5rem' }}></i>
                                {veg.stock} in stock
                              </span>
                              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: isSelected ? 'var(--primary)' : '#94a3b8' }}>
                                {isSelected ? '✓ Selected' : '+ Add'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Navigation Buttons */}
                <div className="builder-footer-controls">
                  <button
                    className="btn-outline"
                    disabled={builderStep === 1}
                    onClick={() => setBuilderStep(s => Math.max(1, s - 1))}
                  >
                    ← Previous Step
                  </button>

                  {builderStep < 4 ? (
                    <button className="btn-primary" onClick={() => setBuilderStep(s => Math.min(4, s + 1))}>
                      Next: Step {builderStep + 1} →
                    </button>
                  ) : (
                    <button className="btn-primary" onClick={addCustomPizzaToCart}>
                      Finish & Add to Cart (₹{calculatedCustomPrice})
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 3: REAL-TIME ORDER TRACKING DASHBOARD */}
        {view === 'tracking' && (
          <section>
            <div className="section-header">
              <div className="section-pretitle">Live Kitchen Dispatch</div>
              <h2 className="section-title">Real-Time Order Tracking</h2>
              <p className="section-subtitle">
                Watch your pizza progress live from kitchen prep to doorstep delivery!
              </p>
            </div>

            {activeOrder ? (
              <div className="tracking-card">
                <div className="tracking-header">
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Order Reference</div>
                    <div className="order-badge-id">{activeOrder.orderNumber}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <div className="live-indicator-pill">
                      <div className="pulse-dot"></div>
                      <span>{socketConnected ? 'Real-Time Connected' : 'Auto-Syncing'}</span>
                    </div>
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: 6,
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: activeOrder.paymentStatus === 'paid' ? '#dcfce7' : '#fee2e2',
                      color: activeOrder.paymentStatus === 'paid' ? '#15803d' : '#b91c1c'
                    }}>
                      Payment: {activeOrder.paymentStatus.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Stepper Display */}
                {(() => {
                  const stages = ['Order Received', 'In Kitchen', 'Sent to Delivery', 'Delivered'];
                  const currentIndex = stages.indexOf(activeOrder.orderStatus);
                  const progressPct = currentIndex >= 0 ? (currentIndex / (stages.length - 1)) * 100 : 0;

                  return (
                    <div className="tracking-stepper">
                      <div className="stepper-progress-fill" style={{ width: `${progressPct}%` }}></div>
                      {stages.map((stage, idx) => {
                        const isDone = currentIndex > idx;
                        const isActive = currentIndex === idx;
                        const iconClass = idx === 0 ? 'fas fa-receipt' : (idx === 1 ? 'fas fa-fire' : (idx === 2 ? 'fas fa-motorcycle' : 'fas fa-box-open'));

                        return (
                          <div key={stage} className={`stepper-node ${isActive ? 'active' : ''} ${isDone ? 'completed' : ''}`}>
                            <div className="node-icon-circle">
                              <i className={iconClass}></i>
                            </div>
                            <div className="node-label">{stage}</div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* Status Message Card */}
                <div className="tracking-status-banner">
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-main)' }}>
                    Current Status: <span style={{ color: 'var(--primary)' }}>{activeOrder.orderStatus}</span>
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: 4 }}>
                    {activeOrder.orderStatus === 'Order Received' && 'We have received your order and payment confirmation. Handing recipe to the chef!'}
                    {activeOrder.orderStatus === 'In Kitchen' && 'Our master pizzaiolo has stretched the dough and your pizza is currently baking in the 450°C stone oven!'}
                    {activeOrder.orderStatus === 'Sent to Delivery' && 'Your piping hot pizza has been boxed up and is on its way with our delivery executive!'}
                    {activeOrder.orderStatus === 'Delivered' && 'Delivered! Enjoy your handcrafted Oasis Pizza. Bon Appétit! 🎉'}
                  </p>
                </div>

                {/* Items & Delivery Details */}
                <div className="tracking-details-grid">
                  <div>
                    <h4 style={{ fontWeight: 700, marginBottom: 12 }}>Items in this Order</h4>
                    <div className="surface-box">
                      {activeOrder.items && activeOrder.items.map((it, idx) => (
                        <div key={idx} style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                          <div>
                            <strong>{it.quantity}x</strong> {it.name}
                            {it.isCustom && it.customConfig && (
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                {it.customConfig.base} | {it.customConfig.sauce} | {it.customConfig.vegetables?.join(', ')}
                              </div>
                            )}
                          </div>
                          <span style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>₹{it.totalPrice}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 style={{ fontWeight: 700, marginBottom: 12 }}>Delivery Address</h4>
                    <div className="surface-box" style={{ padding: 14, fontSize: '0.88rem' }}>
                      <div><strong>Recipient:</strong> {activeOrder.customerName}</div>
                      <div><strong>Phone:</strong> {activeOrder.customerPhone}</div>
                      <div style={{ marginTop: 4 }}><strong>Address:</strong> {activeOrder.deliveryAddress}</div>
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', fontWeight: 700, color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
                        Total Paid: ₹{activeOrder.totalAmount}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recent Orders List */}
                {myOrders.length > 1 && (
                  <div style={{ marginTop: 32, paddingTop: 24, borderTop: '1px solid var(--border)' }}>
                    <h4 style={{ fontWeight: 700, marginBottom: 12 }}>Order History</h4>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {myOrders.map(ord => (
                        <button
                          key={ord._id || ord.id}
                          className="btn-outline"
                          style={{
                            fontSize: '0.82rem',
                            padding: '6px 12px',
                            background: (activeOrder._id === ord._id || activeOrder.id === ord.id) ? 'var(--primary-soft)' : 'var(--bg-surface)',
                            borderColor: (activeOrder._id === ord._id || activeOrder.id === ord.id) ? 'var(--primary)' : 'var(--border)'
                          }}
                          onClick={() => {
                            setTrackingOrderId(ord._id || ord.id);
                            setActiveOrder(ord);
                          }}
                        >
                          {ord.orderNumber} ({ord.orderStatus})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="empty-state-box">
                <i className="fas fa-motorcycle" style={{ fontSize: '3rem', color: 'var(--text-muted)', marginBottom: 16 }}></i>
                <h3>No Active Orders Found</h3>
                <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
                  Craft a custom pizza or pick a signature recipe from our menu to begin live tracking.
                </p>
                <button className="btn-primary" onClick={() => setView('menu')}>
                  Browse Pizza Menu
                </button>
              </div>
            )}
          </section>
        )}

        {/* VIEW 4: ADMIN PORTAL (Separate Login, Inventory, Order Management & Automated Alerts) */}
        {view === 'admin' && (
          <section>
            {!adminLoggedIn ? (
              <div className="admin-auth-card">
                <div style={{ textAlign: 'center', marginBottom: 24 }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>🔐</div>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700 }}>Admin Portal Authentication</h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    Separate restricted administrative control panel
                  </p>
                </div>

                <form onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await fetch('/api/auth/admin-login', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(adminCreds)
                    });
                    const data = await res.json();
                    if (data.success) {
                      setUser(data.user);
                      setToken(data.token);
                      setAdminLoggedIn(true);
                      showToast('Admin authorization granted! Welcome.', 'success');
                    } else {
                      showToast(data.message || 'Invalid admin credentials', 'danger');
                    }
                  } catch (err) {
                    showToast('Admin login error', 'danger');
                  }
                }}>
                  <div className="form-group">
                    <label className="form-label">Administrator Email</label>
                    <input
                      type="email"
                      className="form-input"
                      value={adminCreds.email}
                      onChange={(e) => setAdminCreds({ ...adminCreds, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Admin Master Password</label>
                    <input
                      type="password"
                      className="form-input"
                      value={adminCreds.password}
                      onChange={(e) => setAdminCreds({ ...adminCreds, password: e.target.value })}
                      required
                    />
                  </div>

                  <div style={{ background: 'var(--bg-surface-alt)', padding: 12, borderRadius: 8, fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 18, border: '1px solid var(--border)' }}>
                    <strong>Pre-configured Demo Credentials:</strong><br />
                    Email: <code>admin@oasis.pizza</code><br />
                    Password: <code>Admin@12345</code>
                  </div>

                  <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                    Authorize & Open Admin Panel
                  </button>
                </form>
              </div>
            ) : (
              <div>
                {/* Admin Header */}
                <div className="admin-header">
                  <div className="admin-header-flex">
                    <div>
                      <div style={{ color: '#fb923c', fontWeight: 700, fontSize: '0.85rem' }}>KITCHEN COMMAND CENTER</div>
                      <h2 style={{ fontSize: '1.6rem', fontWeight: 800 }}>Administration & Stock Control</h2>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <button
                        className="btn-secondary"
                        onClick={async () => {
                          try {
                            const res = await fetch('/api/inventory/check-stock', {
                              method: 'POST',
                              headers: { Authorization: `Bearer ${token}` }
                            });
                            const data = await res.json();
                            showToast(data.result?.triggered ? `🚨 Alert Dispatched: ${data.result.count} items below threshold` : 'Inventory check complete: All items above threshold', 'info');
                            loadAdminData();
                          } catch (e) { showToast('Stock audit error', 'danger'); }
                        }}
                      >
                        <i className="fas fa-clock"></i> Run Stock Cron Audit
                      </button>
                      <button className="btn-secondary" onClick={() => loadAdminData()}>
                        <i className="fas fa-sync-alt"></i> Refresh Data
                      </button>
                    </div>
                  </div>
                </div>

                {/* KPI Metrics */}
                <div className="admin-stats-grid">
                  <div className="stat-card">
                    <div className="stat-title">Total Orders</div>
                    <div className="stat-value">{adminOrders.length}</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-title">In Kitchen Prep</div>
                    <div className="stat-value" style={{ color: 'var(--primary)' }}>
                      {adminOrders.filter(o => o.orderStatus === 'In Kitchen').length}
                    </div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-title">Out for Delivery</div>
                    <div className="stat-value" style={{ color: '#0284c7' }}>
                      {adminOrders.filter(o => o.orderStatus === 'Sent to Delivery').length}
                    </div>
                  </div>
                  <div className={`stat-card ${adminInventory.filter(i => i.stock <= i.threshold).length > 0 ? 'alert-card' : ''}`}>
                    <div className="stat-title">Low Stock Alerts (&lt;20)</div>
                    <div className="stat-value" style={{ color: adminInventory.filter(i => i.stock <= i.threshold).length > 0 ? 'var(--danger)' : 'var(--success)' }}>
                      {adminInventory.filter(i => i.stock <= i.threshold).length}
                    </div>
                  </div>
                </div>

                {/* Admin Tabs */}
                <div className="category-tabs" style={{ marginBottom: 20 }}>
                  <button
                    className={`filter-chip ${adminTab === 'orders' ? 'active' : ''}`}
                    onClick={() => setAdminTab('orders')}
                  >
                    📦 Order Management Panel ({adminOrders.length})
                  </button>
                  <button
                    className={`filter-chip ${adminTab === 'inventory' ? 'active' : ''}`}
                    onClick={() => setAdminTab('inventory')}
                  >
                    📊 Inventory Dashboard ({adminInventory.length} items)
                  </button>
                  <button
                    className={`filter-chip ${adminTab === 'emails' ? 'active' : ''}`}
                    onClick={() => setAdminTab('emails')}
                  >
                    📧 Automated Stock Email Log ({emailLogs.length})
                  </button>
                </div>

                {/* TAB 1: ORDER MANAGEMENT PANEL */}
                {adminTab === 'orders' && (
                  <div className="table-responsive">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Order #</th>
                          <th>Customer Details</th>
                          <th>Items Ordered</th>
                          <th>Total Amount</th>
                          <th>Payment</th>
                          <th>Live Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminOrders.length === 0 ? (
                          <tr><td colSpan="7" style={{ textAlign: 'center', padding: 30 }}>No orders placed yet.</td></tr>
                        ) : (
                          adminOrders.map((ord) => (
                            <tr key={ord._id || ord.id}>
                              <td style={{ fontWeight: 700 }}>{ord.orderNumber}</td>
                              <td>
                                <div><strong>{ord.customerName}</strong></div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{ord.customerEmail}</div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{ord.customerPhone}</div>
                              </td>
                              <td>
                                {ord.items && ord.items.map((it, idx) => (
                                  <div key={idx} style={{ fontSize: '0.85rem' }}>
                                    • {it.quantity}x {it.name}
                                    {it.isCustom && it.customConfig && (
                                      <span style={{ color: 'var(--primary)', fontSize: '0.75rem' }}> (Custom)</span>
                                    )}
                                  </div>
                                ))}
                              </td>
                              <td style={{ fontWeight: 800 }}>₹{ord.totalAmount}</td>
                              <td>
                                <span style={{
                                  fontSize: '0.75rem',
                                  padding: '3px 8px',
                                  borderRadius: 4,
                                  fontWeight: 700,
                                  background: ord.paymentStatus === 'paid' ? '#dcfce7' : '#fee2e2',
                                  color: ord.paymentStatus === 'paid' ? '#15803d' : '#b91c1c'
                                }}>
                                  {ord.paymentStatus.toUpperCase()}
                                </span>
                              </td>
                              <td>
                                <select
                                  className="status-dropdown"
                                  value={ord.orderStatus}
                                  onChange={async (e) => {
                                    const newStatus = e.target.value;
                                    try {
                                      const res = await fetch(`/api/orders/${ord._id || ord.id}/status`, {
                                        method: 'PUT',
                                        headers: {
                                          'Content-Type': 'application/json',
                                          Authorization: `Bearer ${token}`
                                        },
                                        body: JSON.stringify({ status: newStatus })
                                      });
                                      const data = await res.json();
                                      if (data.success) {
                                        showToast(`Status updated to "${newStatus}"! Real-time sync dispatched.`, 'success');
                                        setAdminOrders(prev => prev.map(o => (o._id === ord._id || o.id === ord.id) ? { ...o, orderStatus: newStatus } : o));
                                      }
                                    } catch (err) {
                                      showToast('Failed to update status', 'danger');
                                    }
                                  }}
                                >
                                  <option value="Order Received">Order Received</option>
                                  <option value="In Kitchen">In Kitchen</option>
                                  <option value="Sent to Delivery">Sent to Delivery</option>
                                  <option value="Delivered">Delivered</option>
                                  <option value="Cancelled">Cancelled</option>
                                </select>
                              </td>
                              <td>
                                <button
                                  className="nav-btn"
                                  style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                                  onClick={() => {
                                    setTrackingOrderId(ord._id || ord.id);
                                    setActiveOrder(ord);
                                    setView('tracking');
                                  }}
                                >
                                  Inspect →
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* TAB 2: INVENTORY DASHBOARD */}
                {adminTab === 'inventory' && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                        Stock auto-decrements on order placement. Configure thresholds to receive automated alerts before ingredients run out.
                      </p>
                    </div>

                    <div className="table-responsive">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Ingredient Name</th>
                            <th>Category</th>
                            <th>Current Stock</th>
                            <th>Alert Threshold</th>
                            <th>Stock Health</th>
                            <th>Manual Quick Update</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminInventory.map((item) => {
                            const isLow = item.stock <= item.threshold;
                            return (
                              <tr key={item._id || item.id} className={isLow ? 'low-stock-row' : ''}>
                                <td style={{ fontWeight: 700 }}>
                                  {item.name}
                                  {isLow && <span style={{ marginLeft: 8, background: 'var(--danger-soft)', color: 'var(--danger)', fontSize: '0.7rem', padding: '2px 6px', borderRadius: 4, fontWeight: 800 }}>LOW STOCK</span>}
                                </td>
                                <td style={{ textTransform: 'capitalize' }}>{item.category}</td>
                                <td style={{ fontWeight: 800, fontFamily: 'var(--font-mono)', color: isLow ? 'var(--danger)' : 'var(--text-main)' }}>
                                  {item.stock} {item.unit || 'units'}
                                </td>
                                <td>{item.threshold} units</td>
                                <td style={{ width: 140 }}>
                                  <div style={{ background: 'var(--border)', height: 8, borderRadius: 4, overflow: 'hidden' }}>
                                    <div style={{
                                      width: `${Math.min(100, (item.stock / 50) * 100)}%`,
                                      height: '100%',
                                      background: isLow ? 'var(--danger)' : 'var(--basil)'
                                    }}></div>
                                  </div>
                                </td>
                                <td>
                                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                    <button
                                      className="nav-btn"
                                      style={{ border: '1px solid #cbd5e1', padding: '4px 8px', fontSize: '0.75rem' }}
                                      onClick={async () => {
                                        const newStock = Math.max(0, item.stock - 5);
                                        const res = await fetch(`/api/inventory/${item._id || item.id}`, {
                                          method: 'PUT',
                                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                          body: JSON.stringify({ stock: newStock })
                                        });
                                        const data = await res.json();
                                        if (data.success) {
                                          setAdminInventory(prev => prev.map(i => (i._id === item._id || i.id === item.id) ? data.item : i));
                                        }
                                      }}
                                    >
                                      -5
                                    </button>
                                    <button
                                      className="nav-btn"
                                      style={{ border: '1px solid #cbd5e1', padding: '4px 8px', fontSize: '0.75rem' }}
                                      onClick={async () => {
                                        const newStock = item.stock + 10;
                                        const res = await fetch(`/api/inventory/${item._id || item.id}`, {
                                          method: 'PUT',
                                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                          body: JSON.stringify({ stock: newStock })
                                        });
                                        const data = await res.json();
                                        if (data.success) {
                                          showToast(`Added +10 to ${item.name}`, 'success');
                                          setAdminInventory(prev => prev.map(i => (i._id === item._id || i.id === item.id) ? data.item : i));
                                        }
                                      }}
                                    >
                                      +10
                                    </button>
                                    <button
                                      className="nav-btn"
                                      style={{ border: '1px solid #cbd5e1', padding: '4px 8px', fontSize: '0.75rem' }}
                                      onClick={async () => {
                                        const input = prompt(`Enter new exact stock count for ${item.name}:`, item.stock);
                                        if (input !== null && !isNaN(input)) {
                                          const res = await fetch(`/api/inventory/${item._id || item.id}`, {
                                            method: 'PUT',
                                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                            body: JSON.stringify({ stock: Number(input) })
                                          });
                                          const data = await res.json();
                                          if (data.success) {
                                            showToast(`Updated ${item.name} stock to ${input}`, 'success');
                                            setAdminInventory(prev => prev.map(i => (i._id === item._id || i.id === item.id) ? data.item : i));
                                          }
                                        }
                                      }}
                                    >
                                      Set
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* TAB 3: AUTOMATED STOCK EMAIL NOTIFICATIONS LOG */}
                {adminTab === 'emails' && (
                  <div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 16 }}>
                      Inspection viewer for automated emails dispatched by <code>node-cron</code> scheduled jobs and <code>nodemailer</code>.
                    </p>

                    <div style={{ display: 'grid', gap: 16 }}>
                      {emailLogs.length === 0 ? (
                        <div style={{ background: 'var(--bg-surface)', padding: 30, textAlign: 'center', borderRadius: 12, border: '1px solid var(--border)' }}>
                          No notification emails recorded yet in this session. Trigger one using "Run Stock Cron Audit"!
                        </div>
                      ) : (
                        emailLogs.map((mail) => (
                          <div key={mail.id} style={{ background: 'var(--bg-surface)', borderRadius: 12, border: '1px solid var(--border)', padding: 20 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                              <strong style={{ color: 'var(--primary)' }}>{mail.subject}</strong>
                              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(mail.sentAt).toLocaleString()}</span>
                            </div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
                              <strong>To:</strong> {mail.to} | <strong>From:</strong> {mail.from}
                            </div>
                            <div
                              style={{ background: '#ffffff', color: '#1c1816', padding: 16, borderRadius: 8, fontSize: '0.85rem', border: '1px solid var(--border)' }}
                              dangerouslySetInnerHTML={{ __html: mail.html }}
                            />
                            {mail.previewUrl && (
                              <div style={{ marginTop: 10 }}>
                                <a href={mail.previewUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.85rem', color: '#0284c7', fontWeight: 700 }}>
                                  🔗 Open Ethereal Web Preview →
                                </a>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {/* CART & ORDER SUMMARY MODAL */}
      {cartOpen && (
        <div className="modal-overlay" onClick={() => setCartOpen(false)}>
          <div className="modal-content" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setCartOpen(false)}>✕</button>
            <h3 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 18 }}>Order Summary</h3>

            {cart.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0' }}>
                <div style={{ fontSize: '3rem', marginBottom: 10 }}>🛒</div>
                <p style={{ color: 'var(--text-muted)' }}>Your cart is currently empty.</p>
              </div>
            ) : (
              <div>
                <div style={{ maxHeight: 220, overflowY: 'auto', marginBottom: 16, border: '1px solid var(--border)', borderRadius: 8 }}>
                  {cart.map((item, idx) => (
                    <div key={idx} style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{item.name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>₹{item.price} each</div>
                        {item.isCustom && item.customConfig && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {item.customConfig.base} • {item.customConfig.sauce} • {item.customConfig.cheese}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          style={{ width: 26, height: 26, borderRadius: '50%', border: '1px solid var(--border-strong)', background: 'var(--bg-surface)', color: 'var(--text-main)', cursor: 'pointer' }}
                          onClick={() => updateCartQuantity(idx, -1)}
                        >-</button>
                        <span style={{ fontWeight: 700, minWidth: 18, textAlign: 'center' }}>{item.quantity}</span>
                        <button
                          style={{ width: 26, height: 26, borderRadius: '50%', border: '1px solid var(--border-strong)', background: 'var(--bg-surface)', color: 'var(--text-main)', cursor: 'pointer' }}
                          onClick={() => updateCartQuantity(idx, 1)}
                        >+</button>
                        <span style={{ fontWeight: 800, fontFamily: 'var(--font-mono)', minWidth: 60, textAlign: 'right' }}>₹{item.price * item.quantity}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Delivery Form */}
                <div style={{ background: 'var(--bg-surface-alt)', padding: 14, borderRadius: 8, marginBottom: 16, border: '1px solid var(--border)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: 8 }}>Delivery Details</div>
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Delivery Address</label>
                    <input
                      type="text"
                      className="form-input"
                      value={deliveryInfo.address}
                      onChange={(e) => setDeliveryInfo({ ...deliveryInfo, address: e.target.value })}
                      placeholder="Street, Building, Flat #"
                      required
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Phone Number</label>
                    <input
                      type="text"
                      className="form-input"
                      value={deliveryInfo.phone}
                      onChange={(e) => setDeliveryInfo({ ...deliveryInfo, phone: e.target.value })}
                      placeholder="+91 Phone"
                      required
                    />
                  </div>
                </div>

                {/* Bill Breakdown */}
                <div style={{ fontSize: '0.9rem', marginBottom: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', marginBottom: 4 }}>
                    <span>Subtotal:</span>
                    <span>₹{cartSubtotal}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', marginBottom: 4 }}>
                    <span>GST (5%):</span>
                    <span>₹{cartTax}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', marginBottom: 8 }}>
                    <span>Delivery Fee:</span>
                    <span>{cartDelivery === 0 ? <strong style={{ color: '#16a34a' }}>FREE</strong> : `₹${cartDelivery}`}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', fontWeight: 800, borderTop: '2px dashed var(--border)', paddingTop: 10 }}>
                    <span>Grand Total:</span>
                    <span style={{ color: 'var(--primary)' }}>₹{cartGrandTotal}</span>
                  </div>
                </div>

                <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleInitiateOrder}>
                  <i className="fas fa-lock"></i> Proceed to Razorpay Checkout (₹{cartGrandTotal})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RAZORPAY TEST MODE CHECKOUT MODAL */}
      {paymentModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ background: '#0284c7', color: 'white', padding: '8px 12px', borderRadius: 8, fontWeight: 800 }}>
                Razorpay
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1rem' }}>Test Payment Gateway</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Order: {paymentModal.order.orderNumber}</div>
              </div>
            </div>

            <div style={{ background: 'var(--bg-surface-alt)', padding: 18, borderRadius: 10, textAlign: 'center', marginBottom: 20, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Total Payable Amount</div>
              <div style={{ fontSize: '2.2rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--text-main)' }}>
                ₹{paymentModal.order.totalAmount}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--info)', fontWeight: 700, marginTop: 4 }}>
                <i className="fas fa-check-shield"></i> Razorpay Test Mode Sandbox Active
              </div>
            </div>

            <div className="razorpay-simulation-box">
              <p style={{ fontSize: '0.85rem', color: '#0369a1', marginBottom: 14 }}>
                As required in Level 3 Task 1, clicking <strong>"Simulate Payment Success"</strong> verifies the Razorpay signature, decrements ingredient inventory, and confirms the order.
              </p>

              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  className="btn-primary"
                  style={{ flex: 1, justifyContent: 'center', background: '#16a34a' }}
                  onClick={() => confirmPayment('success')}
                >
                  <i className="fas fa-check"></i> Simulate Success
                </button>
                <button
                  className="btn-secondary"
                  style={{ color: '#ef4444', borderColor: '#fca5a5' }}
                  onClick={() => confirmPayment('failure')}
                >
                  Simulate Failure
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AUTHENTICATION MODALS (LOGIN / REGISTER / FORGOT / RESET) */}
      {authModal && (
        <div className="modal-overlay" onClick={() => setAuthModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setAuthModal(null)}>✕</button>

            {/* LOGIN FORM */}
            {authModal === 'login' && (
              <div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 6 }}>Sign In to Oasis Pizza</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>
                  Access your custom saved pizzas and live tracking.
                </p>

                <form onSubmit={async (e) => {
                  e.preventDefault();
                  const email = e.target.email.value;
                  const password = e.target.password.value;
                  try {
                    const res = await fetch('/api/auth/login', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ email, password })
                    });
                    const data = await res.json();
                    if (data.success) {
                      setUser(data.user);
                      setToken(data.token);
                      setAuthModal(null);
                      showToast(`Welcome back, ${data.user.name}!`, 'success');
                    } else {
                      showToast(data.message || 'Login failed', 'danger');
                    }
                  } catch (err) {
                    showToast('Network error during login', 'danger');
                  }
                }}>
                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input type="email" name="email" className="form-input" required defaultValue="john@example.com" />
                  </div>
                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <label className="form-label">Password</label>
                      <span
                        style={{ fontSize: '0.78rem', color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}
                        onClick={() => setAuthModal('forgot')}
                      >
                        Forgot password?
                      </span>
                    </div>
                    <input type="password" name="password" className="form-input" required defaultValue="Password@123" />
                  </div>

                  <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}>
                    Sign In
                  </button>
                </form>

                <div style={{ textAlign: 'center', marginTop: 20, fontSize: '0.85rem', color: '#64748b' }}>
                  Don't have an account?{' '}
                  <span style={{ color: 'var(--primary)', fontWeight: 700, cursor: 'pointer' }} onClick={() => setAuthModal('register')}>
                    Create Account
                  </span>
                </div>
              </div>
            )}

            {/* REGISTER FORM WITH EMAIL VERIFICATION */}
            {authModal === 'register' && (
              <div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 6 }}>Create New Account</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>
                  Enter your details. We will send an email verification link.
                </p>

                <form onSubmit={async (e) => {
                  e.preventDefault();
                  const name = e.target.name.value;
                  const email = e.target.email.value;
                  const password = e.target.password.value;
                  try {
                    const res = await fetch('/api/auth/register', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ name, email, password })
                    });
                    const data = await res.json();
                    if (data.success) {
                      setUser(data.user);
                      setToken(data.token);
                      setAuthModal(null);
                      showToast('Registration successful! Verification token sent to email.', 'success');
                      // Provide quick verify link shortcut for test convenience
                      if (data.verificationToken) {
                        setTimeout(() => {
                          if (confirm('Simulate clicking email verification link now?')) {
                            verifyEmailToken(data.verificationToken);
                          }
                        }, 500);
                      }
                    } else {
                      showToast(data.message || 'Registration failed', 'danger');
                    }
                  } catch (err) {
                    showToast('Registration error', 'danger');
                  }
                }}>
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input type="text" name="name" className="form-input" required placeholder="John Doe" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input type="email" name="email" className="form-input" required placeholder="john@example.com" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Password (Min. 6 chars)</label>
                    <input type="password" name="password" className="form-input" required placeholder="••••••••" />
                  </div>

                  <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}>
                    Register & Send Verification Link
                  </button>
                </form>

                <div style={{ textAlign: 'center', marginTop: 20, fontSize: '0.85rem', color: '#64748b' }}>
                  Already have an account?{' '}
                  <span style={{ color: 'var(--primary)', fontWeight: 700, cursor: 'pointer' }} onClick={() => setAuthModal('login')}>
                    Sign In
                  </span>
                </div>
              </div>
            )}

            {/* FORGOT PASSWORD FLOW */}
            {authModal === 'forgot' && (
              <div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 6 }}>Forgot Password</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>
                  Enter your registered email address to receive a password reset link.
                </p>

                <form onSubmit={async (e) => {
                  e.preventDefault();
                  const email = e.target.email.value;
                  try {
                    const res = await fetch('/api/auth/forgot-password', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ email })
                    });
                    const data = await res.json();
                    if (data.success) {
                      showToast('Password reset link sent to your email!', 'success');
                      if (data.resetToken) {
                        setResetTokenParam(data.resetToken);
                        setAuthModal('reset');
                      } else {
                        setAuthModal(null);
                      }
                    }
                  } catch (err) {
                    showToast('Error requesting password reset', 'danger');
                  }
                }}>
                  <div className="form-group">
                    <label className="form-label">Registered Email</label>
                    <input type="email" name="email" className="form-input" required placeholder="john@example.com" />
                  </div>

                  <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                    Send Password Reset Link
                  </button>
                </form>
              </div>
            )}

            {/* RESET PASSWORD FLOW */}
            {authModal === 'reset' && (
              <div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 6 }}>Set New Password</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>
                  Enter your reset verification token and choose a new password.
                </p>

                <form onSubmit={async (e) => {
                  e.preventDefault();
                  const tokenVal = e.target.token.value;
                  const newPassword = e.target.newPassword.value;
                  try {
                    const res = await fetch('/api/auth/reset-password', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ token: tokenVal, newPassword })
                    });
                    const data = await res.json();
                    if (data.success) {
                      showToast('Password successfully reset! Please sign in.', 'success');
                      setAuthModal('login');
                    } else {
                      showToast(data.message || 'Reset failed', 'danger');
                    }
                  } catch (err) {
                    showToast('Error resetting password', 'danger');
                  }
                }}>
                  <div className="form-group">
                    <label className="form-label">Reset Token</label>
                    <input type="text" name="token" className="form-input" required defaultValue={resetTokenParam} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">New Password (Min 6 chars)</label>
                    <input type="password" name="newPassword" className="form-input" required placeholder="••••••••" />
                  </div>

                  <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                    Update Password
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="site-footer">
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20 }}>
          <div>
            <div style={{ color: '#faf7f2', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.25rem', marginBottom: 6 }}>🍕 Oasis Pizza — Wood-Fired Atelier</div>
            <p style={{ maxWidth: 420 }}>Full-stack production platform for real-time artisanal pizza ordering, custom builder, and inventory threshold management.</p>
            <div style={{ marginTop: 8, color: 'var(--accent-gold)', fontWeight: 600 }}>OASIS INFOBYTE SIP — Web Development &amp; Design Track (Level 3 Task 1)</div>
          </div>
          <div>
            <div style={{ color: '#faf7f2', fontWeight: 700, marginBottom: 8 }}>Quick Portals</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <a href="#menu" style={{ color: '#a89f96', textDecoration: 'none' }} onClick={() => setView('menu')}>Signature Menu</a>
              <a href="#builder" style={{ color: '#a89f96', textDecoration: 'none' }} onClick={() => setView('builder')}>Custom Pizza Builder</a>
              <a href="#admin" style={{ color: '#a89f96', textDecoration: 'none' }} onClick={() => setView('admin')}>Admin Management Portal</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// Mount React Root
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<OasisPizzaApp />);
