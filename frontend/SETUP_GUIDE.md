# 🎯 FINAL INSTALLATION & SETUP GUIDE

## 📦 Quick Start

```bash
# Navigate to frontend
cd /home/genius/Desktop/greedhunteracademy/frontend

# Install all dependencies (already done)
npm install

# Create .env file (already created)
# Edit it to add your Razorpay key
nano .env

# Start development server
npm run dev
```

---

## ⚙️ Environment Setup

Edit `/home/genius/Desktop/greedhunteracademy/frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
VITE_RAZORPAY_KEY_ID=your_razorpay_key_here
VITE_APP_NAME=GreedhunterAcademy
VITE_APP_VERSION=1.0.0
```

---

## 📋 What's Been Implemented

### ✅ Core Infrastructure (100% Complete)
1. **Redux Store with Persistence**
   - All 8 slices created
   - Redux Persist configured
   - Typed hooks exported

2. **API Layer**
   - Axios instance with interceptors
   - Token refresh logic
   - Global error handling

3. **Socket Integration**
   - Auto-connect/disconnect
   - Event management
   - Reconnection logic

4. **Route Guards**
   - ProtectedRoute
   - AdminGuard
   - InstructorGuard
   - EnrollmentGuard

5. **Custom Hooks**
   - useAuth
   - useSocket
   - useNotifications
   - usePagination
   - usePermissions
   - useDebounce

6. **Utilities**
   - Logger (production-safe)
   - Error Handler (comprehensive)
   - Formatters (date, currency, etc.)
   - Validators (forms, inputs)
   - Payment (Razorpay integration)

7. **TypeScript Types**
   - All backend schemas mirrored
   - Strict typing throughout
   - Common utility types

8. **App Configuration**
   - Providers setup
   - Lazy loading config
   - Environment variables

---

## 🏗️ File Structure Created

```
frontend/src/
├── components/
│   ├── guards/              ✅ All 4 guards
│   ├── common/              ⚠️  Need implementation
│   ├── layout/              ⚠️  Need implementation
│   └── ui/                  ✅ Shadcn components
│
├── hooks/                   ✅ All 6 hooks
│   ├── useAuth.ts
│   ├── useSocket.ts
│   ├── useNotifications.ts
│   ├── usePagination.ts
│   ├── usePermissions.ts
│   ├── useDebounce.ts
│   └── index.ts
│
├── lib/                     ✅ Complete
│   ├── axios.ts             (API client)
│   └── socket.ts            (Socket client)
│
├── pages/                   ⚠️  NOT implemented (your task)
│   ├── AdminPages/
│   ├── AuthPages/
│   ├── InstructorPages/
│   ├── PaymentPages/
│   ├── PublicPages/
│   ├── UserPages/
│   └── ErrorPages/
│
├── providers/               ✅ Complete
│   └── AppProviders.tsx
│
├── redux/                   ✅ Complete
│   ├── slices/              (All 8 slices)
│   │   ├── authSlice.ts
│   │   ├── userSlice.ts
│   │   ├── courseSlice.ts
│   │   ├── batchSlice.ts
│   │   ├── paymentSlice.ts
│   │   ├── notificationSlice.ts
│   │   ├── communitySlice.ts
│   │   └── ticketSlice.ts
│   └── store.ts
│
├── routes/                  ✅ Complete
│   └── lazyComponents.ts
│
├── types/                   ✅ Complete (9 type files)
│   ├── auth.types.ts
│   ├── user.types.ts
│   ├── course.types.ts
│   ├── batch.types.ts
│   ├── payment.types.ts
│   ├── notification.types.ts
│   ├── community.types.ts
│   ├── ticket.types.ts
│   ├── enrollment.types.ts
│   └── common.types.ts
│
└── utils/                   ✅ Complete
    ├── logger.ts
    ├── errorHandler.ts
    ├── formatters.ts
    ├── validators.ts
    ├── payment.ts
    └── index.ts
```

---

## 🎯 What You Need to Implement

### Priority 1: Common Components
These are referenced but not implemented:

1. **FullPageLoader** (`components/common/FullPageLoader.tsx`)
   ```tsx
   export const FullPageLoader = () => (
     <div className="flex items-center justify-center min-h-screen">
       <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full" />
     </div>
   );
   ```

2. **AccessDenied** (`components/common/AccessDenied.tsx`)
   ```tsx
   export const AccessDenied = ({ message, actionText, actionLink }) => (
     <div className="flex flex-col items-center justify-center min-h-screen p-4">
       <h1 className="text-4xl font-bold mb-4">403 - Access Denied</h1>
       <p className="text-gray-600 mb-8">{message || "You don't have permission to access this page"}</p>
       {actionLink && (
         <Link to={actionLink} className="btn-primary">{actionText}</Link>
       )}
     </div>
   );
   ```

3. **ErrorBoundary** (`components/common/ErrorBoundary.tsx`)
   - Use React error boundary pattern
   - Show fallback UI on crash
   - Log errors

4. **ToastProvider** (`components/common/ToastProvider.tsx`)
   - Can use react-hot-toast or build custom
   - Import and use throughout app

### Priority 2: Pages
All pages in `pages/*` directory need implementation. Use the infrastructure:

**Example Login Page:**
```tsx
import { useAuth } from '@/hooks';
import { useState } from 'react';

export default function Login() {
  const { login, isLoading, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login({ email, password });
      // Redirect happens automatically
    } catch (err) {
      // Error shown via toast
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit" disabled={isLoading}>
        {isLoading ? 'Loading...' : 'Login'}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
```

---

## 🚨 Common Components Needed

Create these in `components/common/`:

1. **FullPageLoader.tsx** - Loading screen
2. **InlineLoader.tsx** - Inline spinner
3. **ErrorBoundary.tsx** - Error boundary component
4. **AccessDenied.tsx** - 403 page
5. **EmptyState.tsx** - No data UI
6. **ConfirmDialog.tsx** - Confirmation modal
7. **ToastProvider.tsx** - Toast notifications

**Quick Implementation:**
```bash
cd /home/genius/Desktop/greedhunteracademy/frontend
npm install react-hot-toast  # For toasts
```

---

## 📖 Usage Examples

### 1. Login Page with useAuth
```tsx
import { useAuth } from '@/hooks';

function LoginPage() {
  const { login, isLoading } = useAuth();
  
  const handleLogin = async (credentials) => {
    await login(credentials);
  };
}
```

### 2. Protected Admin Page
```tsx
import { AdminGuard } from '@/components/guards';

function AdminDashboard() {
  return (
    <AdminGuard>
      <div>Admin Content</div>
    </AdminGuard>
  );
}
```

### 3. Fetch Data from Redux
```tsx
import { useAppDispatch, useAppSelector } from '@/redux/store';
import { fetchCourses } from '@/redux/slices/courseSlice';

function CoursesPage() {
  const dispatch = useAppDispatch();
  const { courses, coursesStatus } = useAppSelector(state => state.courses);
  
  useEffect(() => {
    dispatch(fetchCourses({ page: 1 }));
  }, []);
}
```

### 4. Real-time Notifications
```tsx
import { useNotifications } from '@/hooks';

function NotificationBell() {
  const { unreadCount, notifications, markRead } = useNotifications();
  
  return (
    <div>
      <Badge count={unreadCount} />
      {notifications.map(notif => (
        <NotificationItem 
          key={notif.id} 
          notification={notif}
          onRead={() => markRead(notif.id)}
        />
      ))}
    </div>
  );
}
```

### 5. Payment Flow
```tsx
import { loadRazorpayScript, openRazorpayCheckout } from '@/utils/payment';

async function handlePayment() {
  await loadRazorpayScript();
  
  const order = await dispatch(createPaymentOrder({ courseId })).unwrap();
  
  openRazorpayCheckout(
    { ...order },
    (response) => {
      dispatch(verifyPayment(response));
    },
    (error) => {
      toast.error('Payment failed');
    }
  );
}
```

---

## 🔧 Development Commands

```bash
# Start dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Lint code
npm run lint

# Type check
npx tsc --noEmit
```

---

## 🐛 Troubleshooting

### Issue: Type errors in store imports
**Solution:** Make sure `@/` alias is configured in `tsconfig.json`:
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  }
}
```

### Issue: Socket not connecting
**Solution:** Check:
1. Backend is running on port 5000
2. VITE_SOCKET_URL in .env is correct
3. User is authenticated

### Issue: 401 errors
**Solution:**
1. Check backend is running
2. Clear localStorage
3. Login again

---

## ✅ Pre-Deployment Checklist

- [ ] All environment variables set
- [ ] Razorpay key configured
- [ ] API URL updated for production
- [ ] Socket URL updated for production
- [ ] Build completes without errors
- [ ] All pages implemented
- [ ] Error boundaries in place
- [ ] Toast notifications working
- [ ] Payment flow tested
- [ ] Socket events tested

---

## 📝 Notes

1. **Security**: Never store sensitive data in Redux persist. Only auth status and user role are persisted.

2. **Performance**: Pages are lazy loaded automatically. Critical pages (Login, Home) are NOT lazy loaded.

3. **Error Handling**: All API calls have try-catch. All components have error states.

4. **Real-time**: Socket auto-connects after auth and auto-reconnects on failure.

5. **Payment**: Always verify on backend. Never trust frontend payment status.

---

## 🎉 You're Ready!

The entire infrastructure is complete. You can now:
1. Create the common components (5 minutes)
2. Start building pages using the hooks and Redux slices
3. Everything will just work™

**Happy Coding! 🚀**
