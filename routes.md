# Greedhunter Academy Backend API Routes Documentation

This document provides comprehensive testing guide for all backend API endpoints using Postman. Each endpoint includes:
- HTTP method and URL
- Required headers
- Request body schema with sample data
- Response examples
- Authentication requirements
- Special Postman configurations

## Base URL
```
http://localhost:5000/api
```

## Authentication
Most endpoints require authentication. Include the JWT token in headers:
```
Authorization: Bearer <your_jwt_token>
```

## Common Headers
```
Content-Type: application/json
Authorization: Bearer <token> (for protected routes)
```

---

## 1. Authentication Routes (`/auth`)

### 1.1 User Signup
**POST** `/auth/signup`

**Headers:**
```
Content-Type: application/json
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123",
  "name": "John Doe",
  "phone": "9876543210"
}
```

**Notes:**
- `name` and `phone` are optional
- Password must be 8-100 chars with uppercase, lowercase, and number

### 1.2 User Login
**POST** `/auth/login`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

**Response:** Returns JWT tokens

### 1.3 Refresh Token
**POST** `/auth/refresh`

**Request Body:**
```json
{
  "refreshToken": "your_refresh_token_here"
}
```

### 1.4 Send OTP
**POST** `/auth/send-otp`

**Request Body:**
```json
{
  "email": "user@example.com",
  "type": "verify_email"
}
```

### 1.5 Forgot Password
**POST** `/auth/forgot-password`

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "If the email exists, a password reset OTP has been sent"
}
```

### 1.6 Verify OTP
**POST** `/auth/verify-otp`

**Request Body:**
```json
{
  "email": "user@example.com",
  "otp": "123456",
  "type": "verify_email"
}
```

### 1.7 Reset Password
**POST** `/auth/reset-password`

**Request Body:**
```json
{
  "email": "user@example.com",
  "otp": "123456",
  "newPassword": "NewSecurePass123"
}
```

### 1.7 Logout
**POST** `/auth/logout`

**Headers:** `Authorization: Bearer <token>`

### 1.8 Change Password
**POST** `/auth/change-password`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "currentPassword": "OldPass123",
  "newPassword": "NewPass123"
}
```

### 1.9 Get Current User
**GET** `/auth/me`

**Headers:** `Authorization: Bearer <token>`

---

## 2. User Management Routes (`/users`)

### 2.1 Get Profile
**GET** `/users/profile`

**Headers:** `Authorization: Bearer <token>`

### 2.2 Update Profile
**PUT** `/users/profile`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "name": "Updated Name",
  "phone": "9876543210"
}
```

### 2.3 Upload Avatar
**POST** `/users/avatar`

**Headers:** 
```
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

**Body:** Form-data with key `avatar` (file)

### 2.4 Get Users (Admin)
**GET** `/users`

**Headers:** `Authorization: Bearer <admin_token>`

**Query Params:**
```
?page=1&limit=10&search=john&role=student&isBlocked=false
```

### 2.5 Create User (Admin)
**POST** `/users`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "email": "newuser@example.com",
  "password": "TempPass123",
  "name": "New User",
  "phone": "9876543210",
  "role": "student"
}
```

### 2.6 Get User by ID (Admin)
**GET** `/users/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 2.7 Update User (Admin)
**PUT** `/users/:id`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "name": "Updated Name",
  "phone": "9876543210",
  "role": "instructor",
  "isEmailVerified": true,
  "isPhoneVerified": true,
  "isActive": true
}
```

### 2.8 Block/Unblock User (Admin)
**PATCH** `/users/:id/block`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "isBlocked": true
}
```

### 2.9 Delete User (Admin)
**DELETE** `/users/:id`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 3. Course Management Routes (`/courses`)

### 3.1 Get Course Categories
**GET** `/courses/categories`

### 3.2 Get Courses
**GET** `/courses`

**Query Params:**
```
?page=1&limit=10&search=react&type=live&status=published&level=beginner&category=programming&isFeatured=true
```

### 3.3 Get Course by ID
**GET** `/courses/:id`

### 3.4 Get Course by Slug
**GET** `/courses/slug/:slug`

### 3.5 Get Course Details
**GET** `/courses/:id/details`

### 3.6 Get Courses (Admin)
**GET** `/courses/admin/all`

**Headers:** `Authorization: Bearer <token>`

### 3.7 Create Course
**POST** `/courses`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

**Request Body:**
```json
{
  "title": "Complete React Development Course",
  "slug": "complete-react-development",
  "description": "Learn React from basics to advanced",
  "shortDescription": "Master React development",
  "type": "live",
  "price": "4999.00",
  "originalPrice": "6999.00",
  "thumbnailUrl": "https://example.com/thumbnail.jpg",
  "previewVideoUrl": "https://example.com/preview.mp4",
  "category": "Web Development",
  "level": "intermediate",
  "tags": ["react", "javascript", "frontend"],
  "durationMinutes": 2400
}
```

### 3.8 Update Course
**PUT** `/courses/:id`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

**Request Body:** (same fields as create, all optional)

### 3.9 Publish Course
**PATCH** `/courses/:id/publish`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

**Request Body:**
```json
{
  "published": true
}
```

### 3.10 Upload Course Image
**POST** `/courses/:id/image`

**Headers:** 
```
Authorization: Bearer <instructor_or_admin_token>
Content-Type: multipart/form-data
```

**Body:** Form-data with key `image` (file)

### 3.11 Feature Course (Admin)
**PATCH** `/courses/:id/feature`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "featured": true
}
```

### 3.12 Delete Course (Admin)
**DELETE** `/courses/:id`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 4. Enrollment Routes (`/enrollments`)

### 4.1 Get My Enrollments
**GET** `/enrollments/my`

**Headers:** `Authorization: Bearer <token>`

### 4.2 Check Enrollment
**GET** `/enrollments/check/:courseId`

**Headers:** `Authorization: Bearer <token>`

### 4.3 Get Enrollments (Admin)
**GET** `/enrollments`

**Headers:** `Authorization: Bearer <admin_token>`

**Query Params:**
```
?page=1&limit=10&userId=uuid&courseId=uuid&status=active
```

### 4.4 Get Enrollment by ID (Admin)
**GET** `/enrollments/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 4.5 Get User Enrollments (Admin)
**GET** `/enrollments/user/:userId`

**Headers:** `Authorization: Bearer <admin_token>`

### 4.6 Get Course Enrollment Stats (Admin)
**GET** `/enrollments/course/:courseId/stats`

**Headers:** `Authorization: Bearer <admin_token>`

### 4.7 Create Manual Enrollment (Admin)
**POST** `/enrollments`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "userId": "user-uuid",
  "courseId": "course-uuid",
  "batchId": "batch-uuid",
  "expiresAt": "2025-12-31T23:59:59Z"
}
```

### 4.8 Update Enrollment Status (Admin)
**PATCH** `/enrollments/:id/status`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "status": "cancelled"
}
```

### 4.9 Extend Enrollment (Admin)
**PATCH** `/enrollments/:id/extend`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "expiresAt": "2026-12-31T23:59:59Z"
}
```

### 4.10 Cancel Enrollment (Admin)
**PATCH** `/enrollments/:id/cancel`

**Headers:** `Authorization: Bearer <admin_token>`

### 4.11 Delete Enrollment (Admin)
**DELETE** `/enrollments/:id`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 5. Payment Routes (`/payments`)

### 5.1 Create Order
**POST** `/payments/order`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "courseId": "course-uuid",
  "batchId": "batch-uuid",
  "couponCode": "DISCOUNT10"
}
```

### 5.2 Verify Payment
**POST** `/payments/verify`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "paymentId": "payment-uuid",
  "razorpayOrderId": "order_xyz123",
  "razorpayPaymentId": "pay_abc456",
  "razorpaySignature": "signature_here"
}
```

### 5.3 Check Coupon
**POST** `/payments/check-coupon`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "code": "DISCOUNT10",
  "courseId": "course-uuid",
  "amount": 4999
}
```

### 5.4 Get My Payments
**GET** `/payments/my`

**Headers:** `Authorization: Bearer <token>`

### 5.5 Get Payments (Admin)
**GET** `/payments`

**Headers:** `Authorization: Bearer <admin_token>`

**Query Params:**
```
?page=1&limit=10&userId=uuid&status=captured&method=card&dateFrom=2024-01-01&dateTo=2024-12-31
```

### 5.6 Get Payment Stats (Admin)
**GET** `/payments/stats`

**Headers:** `Authorization: Bearer <admin_token>`

### 5.7 Get Payment by ID (Admin)
**GET** `/payments/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 5.8 Process Refund (Admin)
**POST** `/payments/:id/refund`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "amount": 2500,
  "reason": "Customer requested refund"
}
```

### 5.9 Get Coupons (Admin)
**GET** `/payments/coupons`

**Headers:** `Authorization: Bearer <admin_token>`

### 5.10 Get Coupon by ID (Admin)
**GET** `/payments/coupons/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 5.11 Create Coupon (Admin)
**POST** `/payments/coupons`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "code": "WELCOME20",
  "description": "Welcome discount",
  "type": "percentage",
  "value": 20,
  "minPurchaseAmount": 1000,
  "maxDiscountAmount": 2000,
  "usageLimit": 100,
  "perUserLimit": 1,
  "courseId": "course-uuid",
  "isActive": true,
  "startsAt": "2024-01-01T00:00:00Z",
  "expiresAt": "2024-12-31T23:59:59Z"
}
```

### 5.12 Update Coupon (Admin)
**PUT** `/payments/coupons/:id`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:** (same as create, all optional)

### 5.13 Delete Coupon (Admin)
**DELETE** `/payments/coupons/:id`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 6. Batch Routes (`/batches`)

### 6.1 Get Batches
**GET** `/batches`

**Query Params:**
```
?page=1&limit=10&courseId=uuid&status=active
```

### 6.2 Get Batch by ID
**GET** `/batches/:id`

### 6.3 Create Batch (Admin/Instructor)
**POST** `/batches`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

**Request Body:**
```json
{
  "courseId": "course-uuid",
  "name": "Morning Batch",
  "description": "Morning session batch",
  "startDate": "2024-02-01T09:00:00Z",
  "endDate": "2024-04-01T11:00:00Z",
  "maxStudents": 50,
  "schedule": [
    {
      "day": "monday",
      "startTime": "09:00",
      "endTime": "11:00"
    }
  ],
  "isActive": true
}
```

### 6.4 Update Batch (Admin/Instructor)
**PUT** `/batches/:id`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

### 6.5 Delete Batch (Admin)
**DELETE** `/batches/:id`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 7. Quiz Routes (`/quizzes`)

### 7.1 Get Quizzes
**GET** `/quizzes`

**Headers:** `Authorization: Bearer <token>`

### 7.2 Get Quiz by ID
**GET** `/quizzes/:id`

**Headers:** `Authorization: Bearer <token>`

### 7.3 Create Quiz (Admin/Instructor)
**POST** `/quizzes`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

**Request Body:**
```json
{
  "courseId": "course-uuid",
  "title": "React Basics Quiz",
  "description": "Test your React knowledge",
  "durationMinutes": 30,
  "totalQuestions": 10,
  "passingScore": 70,
  "isActive": true,
  "questions": [
    {
      "question": "What is JSX?",
      "options": ["JavaScript XML", "Java Syntax Extension", "JSON XML"],
      "correctAnswer": 0,
      "explanation": "JSX is JavaScript XML"
    }
  ]
}
```

### 7.4 Update Quiz (Admin/Instructor)
**PUT** `/quizzes/:id`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

### 7.5 Delete Quiz (Admin)
**DELETE** `/quizzes/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 7.6 Submit Quiz
**POST** `/quizzes/:id/submit`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "answers": [0, 1, 2]
}
```

---

## 8. Assignment Routes (`/assignments`)

### 8.1 Get Assignments
**GET** `/assignments`

**Headers:** `Authorization: Bearer <token>`

### 8.2 Get Assignment by ID
**GET** `/assignments/:id`

**Headers:** `Authorization: Bearer <token>`

### 8.3 Create Assignment (Admin/Instructor)
**POST** `/assignments`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

**Request Body:**
```json
{
  "courseId": "course-uuid",
  "title": "Build a Todo App",
  "description": "Create a React todo application",
  "instructions": "Use React hooks and local storage",
  "dueDate": "2024-02-15T23:59:59Z",
  "maxScore": 100,
  "isActive": true
}
```

### 8.4 Update Assignment (Admin/Instructor)
**PUT** `/assignments/:id`

**Headers:** `Authorization: Bearer <instructor_or_admin_token>`

### 8.5 Delete Assignment (Admin)
**DELETE** `/assignments/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 8.6 Submit Assignment
**POST** `/assignments/:id/submit`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "submission": "Link to GitHub repo: https://github.com/user/todo-app",
  "notes": "Used React hooks and Context API"
}
```

---

## 9. Community Routes (`/community`)

### 9.1 Get Posts
**GET** `/community/posts`

### 9.2 Get Post by ID
**GET** `/community/posts/:id`

### 9.3 Create Post
**POST** `/community/posts`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "title": "Help with React state management",
  "content": "I'm having trouble with useState...",
  "tags": ["react", "state"],
  "isAnonymous": false
}
```

### 9.4 Update Post
**PUT** `/community/posts/:id`

**Headers:** `Authorization: Bearer <token>`

### 9.5 Delete Post
**DELETE** `/community/posts/:id`

**Headers:** `Authorization: Bearer <token>`

### 9.6 Add Comment
**POST** `/community/posts/:id/comments`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "content": "Try using useReducer for complex state",
  "isAnonymous": false
}
```

---

## 10. Announcement Routes (`/announcements`)

### 10.1 Get Announcements
**GET** `/announcements`

### 10.2 Get Announcement by ID
**GET** `/announcements/:id`

### 10.3 Create Announcement (Admin)
**POST** `/announcements`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "title": "New Course Launch",
  "content": "We're excited to announce our new AI course",
  "type": "info",
  "targetAudience": "all",
  "isActive": true,
  "expiresAt": "2024-03-01T00:00:00Z"
}
```

### 10.4 Update Announcement (Admin)
**PUT** `/announcements/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 10.5 Delete Announcement (Admin)
**DELETE** `/announcements/:id`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 11. Notification Routes (`/notifications`)

### 11.1 Get My Notifications
**GET** `/notifications/my`

**Headers:** `Authorization: Bearer <token>`

### 11.2 Mark as Read
**PATCH** `/notifications/:id/read`

**Headers:** `Authorization: Bearer <token>`

### 11.3 Mark All as Read
**PATCH** `/notifications/read-all`

**Headers:** `Authorization: Bearer <token>`

### 11.4 Get Notifications (Admin)
**GET** `/notifications`

**Headers:** `Authorization: Bearer <admin_token>`

### 11.5 Create Notification (Admin)
**POST** `/notifications`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "title": "Course Update",
  "message": "New module added to React course",
  "type": "info",
  "userId": "user-uuid",
  "courseId": "course-uuid"
}
```

---

## 12. Ticket Routes (`/tickets`)

### 12.1 Get My Tickets
**GET** `/tickets/my`

**Headers:** `Authorization: Bearer <token>`

### 12.2 Get My Ticket by ID
**GET** `/tickets/my/:id`

**Headers:** `Authorization: Bearer <token>`

### 12.3 Create Ticket
**POST** `/tickets`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "subject": "Payment issue",
  "description": "Unable to complete payment",
  "priority": "medium",
  "category": "payment"
}
```

### 12.4 Add Message to Ticket
**POST** `/tickets/:id/messages`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "message": "Please help resolve this issue",
  "isInternal": false
}
```

### 12.5 Get Tickets (Admin)
**GET** `/tickets`

**Headers:** `Authorization: Bearer <admin_token>`

### 12.6 Get Ticket by ID (Admin)
**GET** `/tickets/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 12.7 Update Ticket (Admin)
**PUT** `/tickets/:id`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "status": "in_progress",
  "priority": "high",
  "assignedTo": "admin-uuid"
}
```

### 12.8 Update Ticket Status (Admin)
**PATCH** `/tickets/:id/status`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "status": "resolved"
}
```

### 12.9 Assign Ticket (Admin)
**PATCH** `/tickets/:id/assign`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "assignedTo": "admin-uuid"
}
```

### 12.10 Delete Ticket (Admin)
**DELETE** `/tickets/:id`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 13. Review Routes (`/reviews`)

### 13.1 Get Reviews
**GET** `/reviews`

**Query Params:**
```
?courseId=uuid&page=1&limit=10
```

### 13.2 Get Review by ID
**GET** `/reviews/:id`

### 13.3 Create Review
**POST** `/reviews`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "courseId": "course-uuid",
  "rating": 5,
  "title": "Excellent course!",
  "content": "Learned a lot, highly recommend",
  "isAnonymous": false
}
```

### 13.4 Update Review
**PUT** `/reviews/:id`

**Headers:** `Authorization: Bearer <token>`

### 13.5 Delete Review
**DELETE** `/reviews/:id`

**Headers:** `Authorization: Bearer <token>`

---

## 14. Certificate Routes (`/certificates`)

### 14.1 Get My Certificates
**GET** `/certificates/my`

**Headers:** `Authorization: Bearer <token>`

### 14.2 Get Certificate by ID
**GET** `/certificates/:id`

**Headers:** `Authorization: Bearer <token>`

### 14.3 Generate Certificate
**POST** `/certificates/generate`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "courseId": "course-uuid"
}
```

### 14.4 Get Certificates (Admin)
**GET** `/certificates`

**Headers:** `Authorization: Bearer <admin_token>`

### 14.5 Verify Certificate
**GET** `/certificates/verify/:certificateId`

---

## 15. Progress Routes (`/progress`)

### 15.1 Get My Progress
**GET** `/progress/my`

**Headers:** `Authorization: Bearer <token>`

### 15.2 Get Course Progress
**GET** `/progress/course/:courseId`

**Headers:** `Authorization: Bearer <token>`

### 15.3 Update Progress
**PUT** `/progress`

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "courseId": "course-uuid",
  "resourceId": "resource-uuid",
  "progress": 75,
  "completed": false
}
```

### 15.4 Get Progress (Admin)
**GET** `/progress`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 16. Dashboard Routes (`/dashboard`)

### 16.1 Get Student Dashboard
**GET** `/dashboard/student`

**Headers:** `Authorization: Bearer <token>`

### 16.2 Get Instructor Dashboard
**GET** `/dashboard/instructor`

**Headers:** `Authorization: Bearer <instructor_token>`

### 16.3 Get Admin Dashboard
**GET** `/dashboard/admin`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 17. Admin Routes (`/admin`)

### 17.1 Get Dashboard Stats
**GET** `/admin/dashboard`

**Headers:** `Authorization: Bearer <admin_token>`

### 17.2 Block User
**POST** `/admin/users/:id/block`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "reason": "Violation of terms"
}
```

### 17.3 Change User Role
**POST** `/admin/users/:id/role`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "role": "instructor"
}
```

### 17.4 Initiate Refund
**POST** `/admin/payments/:id/refund`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "amount": 5000,
  "reason": "Customer dissatisfaction"
}
```

### 17.5 Create Coupon
**POST** `/admin/coupons`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "code": "ADMIN20",
  "type": "percentage",
  "value": 20,
  "usageLimit": 100
}
```

### 17.6 Update Coupon
**PUT** `/admin/coupons/:id`

**Headers:** `Authorization: Bearer <admin_token>`

### 17.7 Create Announcement
**POST** `/admin/announcements`

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "title": "Maintenance Notice",
  "content": "Site will be down for maintenance",
  "type": "warning",
  "targetAudience": "all"
}
```

### 17.8 Get Users List
**GET** `/admin/users`

**Headers:** `Authorization: Bearer <admin_token>`

**Query Params:**
```
?page=1&limit=10&search=email&role=student&isBlocked=false
```

### 17.9 Get Payments List
**GET** `/admin/payments`

**Headers:** `Authorization: Bearer <admin_token>`

### 17.10 Get Tickets List
**GET** `/admin/tickets`

**Headers:** `Authorization: Bearer <admin_token>`

### 17.11 Get Audit Logs
**GET** `/admin/audit-logs`

**Headers:** `Authorization: Bearer <admin_token>`

---

## 18. Webhook Routes (`/webhooks`)

### 18.1 Razorpay Webhook
**POST** `/webhooks/razorpay`

**Headers:**
```
X-Razorpay-Signature: <signature>
Content-Type: application/json
```

**Notes:** Webhook endpoint for Razorpay payments

---

## Postman Configuration Tips

1. **Environment Variables:**
   - Set `base_url` to `http://localhost:5000/api`
   - Set `token` for authenticated requests
   - Set `admin_token` for admin operations

2. **Tests Scripts:**
   Add this to login request:
   ```javascript
   if (pm.response.code === 200) {
       const response = pm.response.json();
       pm.environment.set("token", response.accessToken);
       pm.environment.set("refresh_token", response.refreshToken);
   }
   ```

3. **File Uploads:**
   - Use `form-data` for file uploads
   - Set appropriate `Content-Type` headers

4. **Rate Limiting:**
   - Auth endpoints have stricter limits
   - Check response headers for rate limit info

5. **Error Handling:**
   - 400: Validation errors
   - 401: Unauthorized
   - 403: Forbidden
   - 404: Not found
   - 429: Rate limited
   - 500: Server error

6. **Pagination:**
   - Use `page` and `limit` query params
   - Default limit is usually 10

7. **Filtering:**
   - Most list endpoints support filtering via query params
   - Check specific endpoint docs for available filters

This documentation covers all major endpoints. For detailed response schemas and additional parameters, refer to the actual API responses during testing.</content>
<parameter name="filePath">/home/genius/Desktop/greedhunteracademy/routes.md