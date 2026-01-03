# GreedhunterAcademy Frontend Infrastructure

## 🎯 Production-Grade Architecture

This frontend follows enterprise-level best practices for:
- **Zero Trust Security**: Backend validates everything
- **Performance Optimization**: Lazy loading, code splitting, caching
- **Error Resilience**: Comprehensive error handling, retry logic, fallbacks
- **Real-time Updates**: Socket.io integration with automatic reconnection
- **Type Safety**: Full TypeScript coverage
- **State Management**: Redux Toolkit with persistence

---

## 📁 Project Structure

```
src/
├── components/
│   ├── common/           # Reusable components
│   ├── guards/           # Route protection components
│   ├── layout/           # Layout wrappers
│   ├── notifications/    # Notification components
│   └── ui/              # UI primitives
├── hooks/               # Custom React hooks
│   ├── useAuth.ts       # Authentication hook
│   ├── useSocket.ts     # Socket.io hook
│   ├── useNotifications.ts
│   ├── usePagination.ts
│   ├── usePermissions.ts
│   └── useDebounce.ts
├── lib/                 # Core libraries
│   ├── axios.ts         # API client with interceptors
│   └── socket.ts        # Socket.io client
├── pages/              # Page components (lazy loaded)
│   ├── AdminPages/
│   ├── AuthPages/
│   ├── InstructorPages/
│   ├── PaymentPages/
│   ├── PublicPages/
│   └── UserPages/
├── providers/          # App-level providers
│   └── AppProviders.tsx
├── redux/             # State management
│   ├── slices/        # Redux slices
│   │   ├── authSlice.ts
│   │   ├── userSlice.ts
│   │   ├── courseSlice.ts
│   │   ├── batchSlice.ts
│   │   ├── paymentSlice.ts
│   │   ├── notificationSlice.ts
│   │   ├── communitySlice.ts
│   │   └── ticketSlice.ts
│   └── store.ts       # Store configuration
├── routes/            # Route configuration
│   └── lazyComponents.ts
├── types/             # TypeScript types
│   ├── auth.types.ts
│   ├── user.types.ts
│   ├── course.types.ts
│   ├── batch.types.ts
│   ├── payment.types.ts
│   ├── notification.types.ts
│   ├── community.types.ts
│   ├── ticket.types.ts
│   └── common.types.ts
└── utils/             # Utility functions
    ├── logger.ts
    ├── errorHandler.ts
    ├── formatters.ts
    ├── validators.ts
    └── payment.ts
```

---

## 🔐 Authentication Flow

1. **Login/Signup** → User credentials sent to backend
2. **Token Receipt** → Access token stored in Redux, Refresh token in HTTP-only cookie
3. **Auto-Refresh** → Axios interceptor handles token refresh on 401
4. **Session Validation** → Backend verifies every request
5. **Logout** → Clears all state and redirects to login

**Security Rules:**
- ✅ Never store JWT in localStorage
- ✅ HTTP-only cookies for refresh tokens
- ✅ Auto-refresh with retry logic
- ✅ Force logout on auth failure

---

## 🔌 Socket Integration

**Connection Lifecycle:**
1. Socket connects AFTER successful authentication
2. Access token sent in auth handshake
3. Auto-reconnection with exponential backoff
4. Disconnects on logout

**Real-time Events:**
- Notifications (in-app, push)
- Community posts (new, updated, deleted)
- Ticket messages (user ↔ admin)
- Class reminders
- Batch status changes

---

## 💳 Payment Flow

**Razorpay Integration:**
1. Create order on backend
2. Open Razorpay checkout with order ID
3. User completes payment
4. Razorpay callback with signature
5. Verify signature on backend
6. Enroll user in course

**Payment States:**
- `creating` → Order being created
- `processing` → User at Razorpay checkout
- `verifying` → Backend verifying signature
- `succeeded` → Payment confirmed, enrollment active
- `failed` → Payment failed, can retry

**Safety Rules:**
- ✅ Disable button on submit
- ✅ Show processing screen
- ✅ Handle refresh safely
- ✅ Never assume success
- ✅ Always wait for backend confirmation

---

## 🛡️ Error Handling

**Error Types:**
- `network` → Connection issues (retryable)
- `auth` → Authentication failures (logout)
- `validation` → Form validation errors (user fixable)
- `server` → Backend errors (retryable)
- `payment` → Payment gateway errors (specific handling)

**Error Strategy:**
- Centralized error parser
- User-friendly messages
- Inline errors for forms
- Toast for recoverable errors
- Full-page fallback for fatal errors

---

## ⚡ Performance Optimizations

**Code Splitting:**
- Route-level lazy loading
- Heavy components on-demand
- Admin pages separate bundle
- Instructor pages separate bundle

**Caching Strategy:**
- Redux as cache layer
- API responses cached with timestamps
- Stale-while-revalidate pattern
- Optimistic updates for UX

**Bundle Optimization:**
- Tree shaking
- Dynamic imports
- Icon optimization
- Image compression

---

## 🚦 Route Guards

**Protected Route:**
- Ensures user is authenticated
- Revalidates with backend every 5 minutes
- Redirects to login if not authenticated

**Admin Guard:**
- Requires `admin` role
- Shows access denied for non-admins

**Instructor Guard:**
- Requires `instructor` or `admin` role
- Used for teaching features

**Enrollment Guard:**
- Checks if user is enrolled in course
- Admins/instructors bypass check
- Redirects to course page if not enrolled

---

## 🎨 Redux Slices

**Auth Slice:**
- User object, role, auth status
- Login, signup, logout actions
- Token refresh state

**Course Slice:**
- Course list with pagination
- Current course detail
- Resources and enrollment status

**Payment Slice:**
- Current payment lifecycle
- Order creation and verification
- Payment history

**Notification Slice:**
- In-app notifications
- Unread count
- Real-time updates via socket

**Community Slice:**
- Posts feed with infinite scroll
- Optimistic updates
- Like/comment actions

**Ticket Slice:**
- Support tickets list
- Current ticket with messages
- Real-time message updates

---

## 🔧 Custom Hooks

**useAuth:**
- Login, signup, logout methods
- User state and role checks
- Session management

**useSocket:**
- Auto-connect on auth
- Event listeners with cleanup
- Emit events with type safety

**useNotifications:**
- Load notifications with pagination
- Mark as read/unread
- Delete notifications

**usePermissions:**
- Role-based permission checks
- Feature access control

**usePagination:**
- Page state management
- Next/prev/go-to-page methods
- Pagination info display

---

## 📦 Dependencies

**Core:**
- React 19
- TypeScript 5.9
- Vite 7

**State Management:**
- @reduxjs/toolkit
- react-redux
- redux-persist

**Networking:**
- axios
- socket.io-client

**UI:**
- Tailwind CSS 4
- Radix UI
- Lucide React (icons)

**Development:**
- ESLint
- TypeScript ESLint
- Vite DevServer

---

## 🚀 Getting Started

```bash
# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

---

## 🌐 Environment Variables

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
VITE_RAZORPAY_KEY_ID=your_key_here
VITE_APP_NAME=GreedhunterAcademy
VITE_APP_VERSION=1.0.0
```

---

## ✅ Production Checklist

- [ ] Environment variables configured
- [ ] API endpoints verified
- [ ] Razorpay keys added
- [ ] Socket URL updated
- [ ] Error tracking enabled (Sentry)
- [ ] Analytics setup (GA4)
- [ ] Build optimized
- [ ] CDN configured for static assets
- [ ] Service worker enabled (optional)
- [ ] Logs disabled in production

---

## 📝 Development Guidelines

**State Management:**
- Use Redux for global state
- Use React state for local UI state
- Never store sensitive data in Redux
- Always validate with backend

**API Calls:**
- Always use axios instance from `lib/axios.ts`
- Handle errors with try-catch
- Show loading states
- Never block UI

**Styling:**
- Use Tailwind utility classes
- Create components for repeated patterns
- Mobile-first approach
- Accessible by default

**Security:**
- Sanitize user input
- Escape HTML in community posts
- Validate forms client + server side
- Use HTTPS in production

---

## 🐛 Debugging

**Redux DevTools:**
- Available in development mode
- View state changes in real-time
- Time-travel debugging

**Logger:**
- Automatic request/response logging (dev)
- Error tracking (all environments)
- Performance measurements

**Network:**
- Check browser DevTools → Network tab
- Verify API responses
- Check WebSocket connection

---

## 📚 Further Reading

- [Redux Toolkit Docs](https://redux-toolkit.js.org/)
- [React Router v6](https://reactrouter.com/)
- [Socket.io Client](https://socket.io/docs/v4/client-api/)
- [Razorpay Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/)
- [Axios Interceptors](https://axios-http.com/docs/interceptors)

---

## 🤝 Contributing

1. Follow TypeScript strict mode
2. Add types for all props and functions
3. Write descriptive commit messages
4. Test on multiple browsers
5. Check for console errors/warnings

---

## 📄 License

Proprietary - GreedhunterAcademy © 2024
