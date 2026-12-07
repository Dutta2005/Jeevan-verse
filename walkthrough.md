# Jeevan Verse — Complete Project Walkthrough 🌐💉

> **"Connecting Healthcare, Empowering Lives"**

Jeevan Verse is a **full-stack healthcare platform** built as a hackathon project that connects patients, donors, medical professionals, and health organizations. It features Umeed, an AI-powered health assistant with multi-modal prescription analysis and persistent memory, a real-time blood donation network, community discussion forums, and organization-driven health campaigns.

---

## 1. High-Level Architecture

![alt text](./screenshots/hld.png)

### Architecture Pattern

- **Client**: Single Page Application (SPA) using React 19 + TypeScript + Vite
- **Server**: RESTful API + WebSocket server using Express.js + Socket.IO
- **Database**: MongoDB with Mongoose ODM
- **Auth**: JWT-based (Access + Refresh token pair) with HTTP-only cookies
- **Real-time**: Socket.IO for live notifications (blood requests, comments)
- **AI**: Gemini 2.5 Flash for chat & vision, and Pinecone Vector DB for RAG memory
- **File Storage**: Cloudinary for image uploads
- **Email**: Gmail HTTPS API or Nodemailer SMTP. Local development can use the Mailtrap sandbox.

---

## 2. Technology Stack

### Frontend

| Technology                        | Purpose                                                  |
| --------------------------------- | -------------------------------------------------------- |
| **React 19**                      | Core UI framework                                        |
| **TypeScript**                    | Type safety                                              |
| **Vite 6**                        | Build tool & dev server                                  |
| **React Router v7**               | Client-side routing                                      |
| **Redux Toolkit + Redux Persist** | Global state management (persisted to localStorage)      |
| **Axios**                         | HTTP client for API calls                                |
| **Socket.IO Client**              | Real-time WebSocket communication                        |
| **TailwindCSS 3**                 | Utility-first CSS styling                                |
| **ShadCN/UI (Maia style)**    | Pre-built accessible UI components (Radix UI primitives) |
| **Lucide React**                  | Icon library                                             |
| **React Hook Form + Zod**         | Form handling & validation                               |
| **Framer Motion**                 | Animations                                               |
| **React Markdown**                | Rendering markdown (for chatbot responses)               |
| **date-fns**                      | Date formatting                                          |
| **country-state-city**            | Location dropdowns for address fields                    |

### Backend

| Technology                      | Purpose                                 |
| ------------------------------- | --------------------------------------- |
| **Node.js**                     | JavaScript runtime                      |
| **Express.js 4**                | HTTP server framework                   |
| **Mongoose 8**                  | MongoDB ODM                             |
| **Socket.IO 4**                 | WebSocket server                        |
| **@google/generative-ai**       | Google Gemini API client                |
| **@pinecone-database/pinecone** | Vector database for RAG memory          |
| **pdf-parse**                   | PDF text extraction for prescriptions   |
| **jsonwebtoken**                | JWT creation & verification             |
| **bcryptjs**                    | Password hashing                        |
| **Cloudinary**                  | Image upload & management               |
| **Multer**                      | File upload middleware (memory storage) |
| **Nodemailer**                  | Email sending                           |
| **cookie-parser**               | HTTP cookie parsing                     |
| **cors**                        | Cross-Origin Resource Sharing           |
| **dotenv**                      | Environment variable management         |

### Deployment

| Service          | Purpose                              |
| ---------------- | ------------------------------------ |
| **Vercel**       | Frontend hosting (SPA with rewrites) |
| **Backend host** | Express + Socket.IO server           |

---

## 3. Project Folder Structure

```
hackwars/
├── .gitignore
├── Readme.md
├── client/                          # Frontend SPA
│   ├── index.html                   # HTML entry point
│   ├── package.json                 # Dependencies & scripts
│   ├── vite.config.ts               # Vite build config (@ alias)
│   ├── tailwind.config.js           # TailwindCSS theme & design tokens
│   ├── components.json              # ShadCN/UI configuration
│   ├── vercel.json                  # Vercel SPA rewrites
│   ├── .env / .env.example          # VITE_API_URL
│   └── src/
│       ├── main.tsx                 # ★ App entry — routing, providers, lazy loading
│       ├── App.tsx                  # ★ Root component — Navbar, theme, WebSocket init
│       ├── App.css                  # Global styles
│       ├── index.css                # Tailwind base imports
│       ├── api/
│       │   └── api.ts               # Axios instance (baseURL, withCredentials)
│       ├── store/
│       │   ├── store.ts             # Redux store config + persist
│       │   ├── authSlice.ts         # Auth state (user/org, role, isAuthenticated)
│       │   ├── themeSlice.ts        # Dark/Light theme toggle
│       │   └── notificationSlice.ts # Shared notification inbox state
│       ├── utils/
│       │   ├── socket.ts            # Socket.IO client init + event handlers
│       │   └── userMenu.ts          # Navigation menu options config
│       ├── hooks/
│       │   └── use-toast.ts         # Toast notification hook (ShadCN)
│       ├── lib/
│       │   └── utils.ts             # Tailwind class merge utility (cn)
│       ├── pages/
│       │   ├── Home.tsx             # Conditional: Dashboard (auth) or LandingPage
│       │   ├── LandingPage.tsx      # Public landing with hero + feature sections
│       │   ├── Chatbot.tsx          # Umeed AI Health Assistant
│       │   ├── BloodBridge.tsx      # Blood donation hub (tabs)
│       │   ├── BloodBridgeRequest.tsx # Individual blood request detail
│       │   ├── BloodDonationGuidelines.tsx # Static guidelines page
│       │   ├── Discussions.tsx      # Discussion forum listing (Chit Chat)
│       │   ├── account/
│       │   │   ├── Login.tsx        # User login form
│       │   │   ├── Signup.tsx       # User registration (multi-field)
│       │   │   └── NotificationPage.tsx # Full notification center
│       │   └── organisation/
│       │       ├── Layout.tsx       # Organisation-specific layout wrapper
│       │       ├── OrgHome.tsx      # Organisation dashboard/landing
│       │       ├── OrgPost.tsx      # Single org post view
│       │       ├── OrgPostPage.tsx  # All org posts listing (Campaigns)
│       │       ├── OrgProfile.tsx   # Organisation profile page
│       │       └── auth/
│       │           ├── OrganisationLogin.tsx
│       │           └── OrganisationSignup.tsx
│       └── components/
│           ├── chatbot/             # Umeed AI Assistant features
│           │   ├── SessionSidebar.tsx
│           │   ├── FileUpload.tsx
│           │   ├── PrescriptionCard.tsx
│           │   └── BehaviorInsights.tsx
│           ├── BackButton.tsx       # Reusable back navigation
│           ├── CommentSection.tsx   # Threaded comments with replies
│           ├── LoadingScreen.tsx    # Suspense fallback spinner
│           ├── Logoutbtn.tsx        # User logout button
│           ├── MessageComponent.tsx # Chat message renderer (markdown)
│           ├── ui/                  # 24 ShadCN/UI components
│           ├── navbar/
│           │   ├── Navbar.tsx       # Main navigation bar
│           │   ├── Sidebar.tsx      # Mobile sidebar menu
│           │   └── Notifications.tsx # Navbar notification bell/dropdown
│           ├── layouts/
│           │   ├── Protected.tsx    # Auth guard (role-based)
│           │   └── Public.tsx       # Public-only route guard
│           ├── dashboard/
│           │   ├── Dashboard.tsx    # User dashboard container
│           │   ├── PersonalDetails.tsx # User profile display
│           │   └── LatestsPosts.tsx # Recent org posts feed
│           ├── discussion/
│           │   ├── CreatePost.tsx   # New discussion post dialog
│           │   ├── PostCard.tsx     # Discussion post card
│           │   ├── DiscussionPost.tsx # Full post view + comments
│           │   └── DiscussionPostSkeleton.tsx
│           ├── blood bridge/
│           │   ├── RequestForm.tsx  # Create blood request form
│           │   ├── Requests.tsx     # All blood requests listing
│           │   ├── UserRequests.tsx # User's own requests
│           │   ├── EditRequest.tsx  # Edit blood request
│           │   └── BeVolunteer.tsx  # Volunteer for a request
│           ├── landing page/
│           │   ├── Umeed.tsx        # AI chatbot feature section
│           │   ├── BloodBridge.tsx  # Blood bridge feature section
│           │   ├── ChitChat.tsx     # Discussion feature section
│           │   └── Campaign.tsx     # Campaigns feature section
│           ├── organisation/
│           │   ├── OrgLandingPage.tsx # Org public landing
│           │   ├── OrgLogoutBtn.tsx
│           │   ├── navbar/         # Org-specific navbar
│           │   ├── dashboard/      # Org dashboard components
│           │   └── post/           # Org post form component
│           ├── footer/
│           │   └── Footer.tsx
│           └── errors/
│               ├── Error404.tsx
│               └── SomethingWrong.tsx
│
└── server/                          # Backend API
    ├── package.json                 # Dependencies & scripts
    ├── .env / .env.example          # All config variables
    ├── .prettierrc                  # Code formatting
    ├── api/
    │   └── index.js                 # ★ Server entry — connects DB, starts HTTP+WS
    └── src/
        ├── app.js                   # ★ Express app — middleware, routes, WS init
        ├── constants.js             # DB_NAME = "hackwars"
        ├── db/
        │   └── index.js             # MongoDB connection via Mongoose
        ├── models/                  # 9 Mongoose schemas
        │   ├── user.model.js
        │   ├── organization.model.js
        │   ├── post.model.js
        │   ├── comment.model.js
        │   ├── bloodRequest.model.js
        │   ├── notification.model.js
        │   ├── orgPost.model.js
        │   ├── chatSession.model.js  # Chat history & metadata
        │   └── prescription.model.js # Extracted prescription data
        ├── controllers/             # 8 controller files
        │   ├── user.controller.js
        │   ├── organization.controller.js
        │   ├── chatbot.controller.js
        │   ├── post.controller.js
        │   ├── comment.controller.js
        │   ├── bloodRequest.controller.js
        │   ├── notification.controller.js
        │   └── orgPost.controller.js
        ├── routes/                  # 8 route files
        │   ├── user.routes.js
        │   ├── organization.routes.js
        │   ├── chatbot.routes.js
        │   ├── post.routes.js
        │   ├── comment.routes.js
        │   ├── orgPost.routes.js
        │   ├── bloodRequest.routes.js
        │   └── notification.routes.js
        ├── middlewares/
        │   ├── auth.middleware.js    # User JWT verification
        │   ├── org.middleware.js     # Organization JWT verification
        │   └── multer.middleware.js  # File upload (memory, 3MB limit)
        ├── utils/
        │   ├── apiError.js          # Custom error class
        │   ├── apiResponse.js       # Standard response class
        │   ├── asynchandler.js      # Async error wrapper
        │   ├── cloudinary.js        # Cloudinary upload/delete
        │   └── webSocket.js         # Socket.IO server setup
        └── service/
            ├── email.js             # Email transport (Mailtrap/Gmail)
            ├── rag.service.js       # Pinecone integration for RAG
            ├── behavior.service.js  # User conversation metadata extraction
            ├── prescription.service.js # PDF/Image analysis via Gemini
            └── emailTemplates/
                └── bloodBridge.js   # HTML email template for blood requests
```

---

## 4. Database Schema (MongoDB + Mongoose)

![alt text](./screenshots/erd.png)

### Key Model Features

| Model            | Notable Details                                                                                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **User**         | Password auto-hashed via `pre("save")` hook. Has `generateAccessToken()` and `generateRefreshToken()` methods. Stores address (state/district/city) and medical info (blood group, height, weight). |
| **Organization** | Parallel auth system to User. Same JWT token generation pattern. Types: hospital, ngo, research, other.                                                                                             |
| **Post**         | Supports anonymous posting — author is stored but hidden when `isAnonymous: true`.                                                                                                                  |
| **Comment**      | Supports **threaded replies** via `parentComment` + `replies[]` refs. Has a `pre('validate')` hook ensuring either `user` or `organization` is set. Works for both Post and OrgPost.                |
| **BloodRequest** | Hierarchical location-based donor matching (city → district → state). Has a volunteers array with privacy preferences (`canShareDetails`).                                                          |
| **Notification** | Linked to users, supports deduplication for grouped comments within a 5-minute window.                                                                                                              |
| **ChatSession**  | Stores conversation history. Enforces a 20-session cap per user. Metadata includes mood and specific health topics.                                                                                 |
| **Prescription** | Stores Cloudinary URL of uploaded prescriptions along with Gemini-extracted structured data (medications, dosage, diagnosis).                                                                       |

---

## 5. Authentication System

### Dual-Entity Auth

The system supports **two independent authentication entities**: **Users** and **Organizations**. Each has its own:

- Registration / Login / Logout endpoints
- JWT middleware (`auth.middleware.js` vs `org.middleware.js`)
- Redux state slice (user vs organization)

### Token Flow

![alt text](./screenshots/token.png)

### Cookie Configuration

- `httpOnly: true` — prevents JavaScript access (XSS protection)
- `secure: true` — HTTPS only
- `sameSite: "none"` — allows cross-origin requests (frontend on different domain)
- `withCredentials: true` on Axios — sends cookies with every request

### Comment Routes — Dual Auth

The comment routes use a **unique dual-auth fallback** pattern:

```javascript
// First tries User JWT, if fails, tries Organization JWT
router.use((req, res, next) => {
  verifyJWT(req, res, (err) => {
    if (err) {
      verifyOrgJWT(req, res, next);
    } else {
      next();
    }
  });
});
```

This allows both users AND organizations to comment on posts.

---

## 6. API Routes — Complete Reference

### Base URL: `/api/v1`

#### Users (`/users`)

| Method | Endpoint                | Auth    | Description                  |
| ------ | ----------------------- | ------- | ---------------------------- |
| POST   | `/register`             | ❌      | Register new user            |
| POST   | `/login`                | ❌      | Login user                   |
| GET    | `/:id`                  | ❌      | Get user by ID               |
| POST   | `/logout`               | ❌      | Clear session cookies and revoke a matching refresh token |
| POST   | `/refresh-token`        | ❌      | Refresh access token         |
| POST   | `/change-password`      | ✅ User | Change password              |
| PATCH  | `/update`               | ✅ User | Update profile               |
| GET    | `/search`               | ✅ User | Search blood donors          |
| PATCH  | `/donation-status`      | ✅ User | Toggle donation availability |
| GET    | `/current-user/details` | ✅ User | Get current user info        |

#### Organizations (`/organizations`)

| Method | Endpoint           | Auth   | Description           |
| ------ | ------------------ | ------ | --------------------- |
| POST   | `/register`        | ❌     | Register organization |
| POST   | `/login`           | ❌     | Login organization    |
| GET    | `/profile/:id`     | ❌     | Get org profile by ID |
| POST   | `/logout`          | ❌     | Clear session cookies and revoke a matching refresh token |
| POST   | `/refresh-token`   | ❌     | Refresh token         |
| POST   | `/change-password` | ✅ Org | Change password       |
| PATCH  | `/update`          | ✅ Org | Update profile        |
| GET    | `/profile`         | ✅ Org | Get own profile       |

#### AI Chatbot (`/chat`)

| Method | Endpoint                | Auth    | Description                          |
| ------ | ----------------------- | ------- | ------------------------------------ |
| GET    | `/sessions`             | ✅ User | List all chat sessions               |
| POST   | `/sessions`             | ✅ User | Create new chat session (max 20)     |
| GET    | `/sessions/:id`         | ✅ User | Get full session chat history        |
| DELETE | `/sessions/:id`         | ✅ User | Delete session and vectors           |
| POST   | `/sessions/:id/message` | ✅ User | Send message with Pinecone RAG       |
| POST   | `/sessions/:id/upload`  | ✅ User | Upload image/PDF prescription        |
| GET    | `/behavior`             | ✅ User | Get behavior insights (mood, topics) |

#### Discussion Posts (`/posts`)

| Method | Endpoint      | Auth    | Description                            |
| ------ | ------------- | ------- | -------------------------------------- |
| GET    | `/`           | ❌      | Get all posts (paginated, 15/page)     |
| GET    | `/:id`        | ❌      | Get post by ID                         |
| GET    | `/user/:id`   | ❌      | Get posts by user (non-anonymous only) |
| POST   | `/create`     | ✅ User | Create new post                        |
| PATCH  | `/edit/:id`   | ✅ User | Edit own post                          |
| DELETE | `/delete/:id` | ✅ User | Delete own post                        |

#### Organization Posts (`/org-posts`)

| Method | Endpoint            | Auth   | Description                         |
| ------ | ------------------- | ------ | ----------------------------------- |
| GET    | `/`                 | ❌     | Get all org posts (paginated)       |
| GET    | `/:id`              | ❌     | Get org post by ID                  |
| GET    | `/organization/:id` | ❌     | Get posts by organization           |
| POST   | `/create`           | ✅ Org | Create post (with thumbnail upload) |
| PATCH  | `/edit/:id`         | ✅ Org | Edit post                           |
| DELETE | `/delete/:id`       | ✅ Org | Delete post (+ Cloudinary cleanup)  |

#### Comments (`/comments`)

| Method | Endpoint                    | Auth | Description                              |
| ------ | --------------------------- | ---- | ---------------------------------------- |
| GET    | `/post/:postId`             | ✅   | Get top-level comments for a post        |
| GET    | `/comment/:parentCommentId` | ✅   | Get replies to a comment                 |
| POST   | `/post/:postId`             | ✅   | Add comment to post                      |
| POST   | `/comment/:parentCommentId` | ✅   | Reply to a comment                       |
| PATCH  | `/:commentId`               | ✅   | Update own comment                       |
| DELETE | `/:commentId`               | ✅   | Delete own comment (soft if has replies) |

#### Blood Requests (`/blood-requests`)

| Method | Endpoint                     | Auth    | Description                        |
| ------ | ---------------------------- | ------- | ---------------------------------- |
| GET    | `/`                          | ✅ User | Get all blood requests (paginated) |
| GET    | `/status`                    | ✅ User | Filter by status                   |
| GET    | `/blood-group`               | ✅ User | Filter by blood group              |
| GET    | `/:id`                       | ✅ User | Get request by ID                  |
| GET    | `/user/:id`                  | ✅ User | Get user's requests                |
| POST   | `/create`                    | ✅ User | Create blood request               |
| PATCH  | `/update/:id`                | ✅ User | Update request                     |
| PATCH  | `/status/:id`                | ✅ User | Update request status              |
| DELETE | `/delete/:id`                | ✅ User | Delete request                     |
| POST   | `/:id/volunteer`             | ✅ User | Volunteer for a request            |
| PATCH  | `/:id/volunteer-preferences` | ✅ User | Update volunteer privacy           |

#### Notifications (`/notifications`)

| Method | Endpoint                     | Auth    | Description                       |
| ------ | ---------------------------- | ------- | --------------------------------- |
| GET    | `/`                          | ✅ User | Get all notifications             |
| PATCH  | `/mark-read/:notificationId` | ✅ User | Mark one as read                  |
| PATCH  | `/mark-all-read`             | ✅ User | Mark all as read                  |
| DELETE | `/delete/:notificationId`    | ✅ User | Delete one                        |
| DELETE | `/delete-all`                | ✅ User | Delete all                        |
| GET    | `/after`                     | ✅ User | Get notifications after timestamp |

---

## 7. Feature Deep-Dives

### 7.1 🩺 Umeed — AI Symptom Checker

![alt text](./screenshots/umeed.png)
![alt text](./screenshots/umeed-arch.png)

**Key Details:**

- Uses **Gemini 2.5 Flash** model with custom generation config (maxTokens: 500, temp: 0.7)
- **Personalised**: Injects logged-in user's blood group, height, weight, and calculated BMI into the system prompt
- **Chat context**: Full conversation history is maintained and sent with each request
- **Safety filter retry**: If Gemini blocks for safety, retries up to 2 times with rephrasing suggestion
- **Markdown rendering**: Responses are rendered using `react-markdown` in the client

### 7.2 🩸 Blood Bridge — Blood Donation Network

![alt text](./screenshots/bloodBridge.png)

**Key Details:**

- **Location-Based Matching**: Uses hierarchical fallback — first searches donors in the same city, then district, then state
- **Multi-channel notification**: Each matching donor gets a WebSocket real-time notification, an in-app notification, AND an email
- **Volunteer system**: Donors can volunteer with a `canShareDetails` privacy preference
- **Privacy**: Non-creator viewers don't see volunteer contact details if `canShareDetails: false`
- **Blood groups supported**: A+, A-, B+, B-, AB+, AB-, O+, O-
- **Urgency levels**: low, medium, high
- **Status tracking**: pending → completed | rejected

### 7.3 💬 Chit Chat — Discussion Forums

**Key Details:**

- **Anonymous posting**: Users can create posts anonymously — author ID is stored (for ownership) but hidden from other viewers
- **Threaded comments**: Comments support nested replies via `parentComment` + `replies[]` references
- **Dual-entity comments**: Both Users AND Organizations can comment (dual JWT fallback in middleware)
- **Comment notifications**: When someone comments on your post, you get a real-time WebSocket notification + in-app notification
- **Deduplication**: If multiple people comment within 5 minutes, notifications are grouped ("3 people commented on your post")
- **Soft delete**: Comments with replies are marked as `[Deleted]` rather than removed (preserves thread)
- **Pagination**: Posts are paginated at 15 per page

### 7.4 📣 Health Campaigns — Organization Posts

**Key Details:**

- **Organization-only creation**: Only authenticated organizations can create campaign posts
- **Thumbnail support**: Posts support image thumbnails uploaded via Multer → Cloudinary
- **File size limit**: 3MB max for uploads
- **Cloudinary cleanup**: When a post with a thumbnail is deleted, the image is also removed from Cloudinary
- **Public viewing**: All users (including unauthenticated on some routes) can view campaign posts
- **Organisation profiles**: Each org has a public profile page showing description, type, website, and their posts

---

## 8. Real-Time System (WebSocket)

![alt text](./screenshots/ws.png)

**Socket Events:**

| Event          | Direction       | Purpose                                              |
| -------------- | --------------- | ---------------------------------------------------- |
| `roomJoined`   | Server → Client | Confirms the authenticated notification room is ready |
| `bloodRequest` | Server → Client | Signals new blood request activity                   |
| `comment`      | Server → Client | Signals new or grouped comment activity              |

The server assigns the room from the authenticated account. The client loads notification records from the authenticated API after a room join or activity signal. Users can refresh the inbox manually when live updates are unavailable.

---

## 9. Client-Side State Management

![alt text](./screenshots/state.png)

**Key Decisions:**

- **Redux Persist**: Auth and theme state survive a page refresh. The notification inbox is kept in memory and loaded for the signed-in account.
- **Serializable check**: Redux middleware configured to ignore redux-persist's internal actions
- **Shared notifications**: The bell and inbox read from the same Redux state. The bell counts unread records and previews the five newest items.

---

## 10. Client-Side Routing

![alt text](./screenshots/route.png)

**Legend**: ★ = Protected (requires auth), ☆ = Public-only (redirects if logged in)

### Route Guards

- **`<Protected role="user">`**: Redirects to `/login` if not authenticated as user
- **`<Protected role="organization">`**: Redirects to `/signin` if not authenticated as org
- **`<PublicRoutes>`**: Only renders children if NOT authenticated (prevents login page when already logged in)

### Lazy Loading

All pages are lazy-loaded with `React.lazy()` + `<Suspense>` for code splitting, showing a `<LoadingScreen>` spinner during load.

---

## 11. Design System

### Preset and Color Palette

The client uses shadcn preset `b2C6zag7s`: Maia style, stone neutrals,
emerald actions and charts, DM Sans, small radius, Lucide icons, and subtle
menu highlights. It retains the existing Radix primitives and component APIs.

Theme values live in `client/src/index.css` as semantic CSS variables for
light and dark modes. Shared components consume `background`, `foreground`,
`card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`,
`border`, `input`, and `ring`. Secondary and accent are neutral interaction
surfaces; emerald `primary` carries brand actions. Legacy `light-*` and
`dark-*` utilities resolve to the same background and foreground tokens.
Status-specific red, amber, and green treatments remain separate from brand
colors.

### Typography

- **DM Sans Variable**: Self-hosted body and heading font from `@fontsource-variable/dm-sans`.
- **Samarkan**: Decorative font for "Jeevan" in the brand name.

### Public landing page

The public landing uses a photographic, editorial layout with a large
typographic hero and anchored sections for Umeed, Blood Bridge, community
discussions, and organizations. Account and service links lead to existing
routes; protected services retain their sign-in requirements. Examples of
questions are illustrative, and no campaign dates or community counts are
presented as live data.

Landing styles are scoped in `client/src/pages/LandingPage.module.css` and
follow the selected preset in both themes. Responsive visitor navigation
includes section links, account actions, and a direct light/dark toggle.
The theme button dispatches the existing Redux action without opening a
menu; the signed-in account menu remains available for logout.
Local photography and its license references are in `client/public/images/`.

The public `/organisation` page follows the same typography and theme. It
introduces organization profiles and publishing with a clearly marked example
post, a community section, and account setup steps. Registration and sign-in
link to `/register` and `/signin`. Its header also offers a direct theme toggle.
The former static campaign carousel and unsubstantiated feature claims have
been replaced by the confirmed profile and post capabilities.

### Signed-in workspace

Community discovery lives at `/discussions`, with All, Discussions, and Organizations
source tabs. The individual `/posts` route redirects to `/discussions?type=organization`;
organization admin screens remain at `/organisation/posts`. Existing discussion
and organization detail URLs remain valid. The feed uses self-contained cards,
optional organization images, explicit organization authorship, and cursor-based
Load more. Changing tabs resets the loaded list and cancels obsolete requests.

The feed uses self-contained `FeedPostCard` components with author identity,
optional full-width media, and readable captions. Long captions expand in place;
Comments opens a shadcn Dialog over the feed, keeping the current route and scroll
position. Desktop media posts show the image beside the conversation; narrow
views use one column. Full post content is fetched on demand through the existing
detail endpoint and cached while the card remains mounted. Comment lists load
only when their dialog is open. Feed cards do not link to a separate detail page;
the modal includes owner edit/delete actions. Saving edits updates the card in
place, and deletion requires confirmation. Existing detail URLs still resolve
for old links. The feed has no new reactions or saves.

Post cards use a native dialog trigger stretched over the card, so the title,
image, and empty card area open the same modal. Profile links and Read more sit
above that trigger; closing the dialog restores focus to the control used to open
it. `commentCount` includes top-level comments and all nested replies, counted in
a batched aggregation for only the returned feed page. Legacy replies store no
post id, so `comment-counts.js` follows indexed `parentComment` links recursively.
Comment-list responses retain `totalComments` for top-level pagination and add
`totalDiscussionComments` for the entire thread. CommentSection forwards that
total after reloads so adding or deleting comments/replies updates the card.

Doctor and medical-student comments and replies have distinct, subdued highlights
and role badges. These come from the existing profile `status`, are labeled as
self-reported, and do not claim credential verification.

`GET /api/v1/community/feed` is a public read endpoint matching the visibility of
the existing two feeds. It queries at most `limit + 1` posts from each included
source using a `createdAt`/`_id` boundary, then merges by creation time, id, and
source type before limiting the result. Compound `{ createdAt: -1, _id: -1 }`
indexes support those reads. Cursors are validated and bound to the source
filter; the default limit is 20 and maximum is 50. Anonymous discussion authors
are masked and only names/ids are returned for other authors. Creation, editing,
deletion, comments, and role-specific authorization use their existing endpoints.
The API contract is recorded in `docs/api/community-feed.openapi.yaml`.

Discussion and organization post details share `PostDetailLayout.tsx`: a reading
column, author/date metadata, tags, post body, optional organization image, and
comments. Feed links retain the selected source in their return destination.
Comments use compact text actions and lightly indented threads; indentation stops
growing after two levels so long reply chains retain space on phones. Existing
comment endpoints and author-only editing/deletion rules are unchanged.

Individual and organization routes share `components/layouts/ProtectedLayout.tsx`:
a persistent desktop sidebar, compact toolbar, mobile navigation sheet, account
menu, and direct theme toggle. Account-specific routes and authorization guards
remain separate. Controls use the shared component defaults.

Individual Home shows its page heading in the toolbar, the user's posts, and a
compact profile. The toolbar displays the current page name; Umeed, Blood Bridge,
and discussions remain in navigation. The sidebar collapses below desktop width, and the toolbar becomes
non-sticky on smaller or short viewports. Dashboard columns respond to the
workspace width; secondary profile details use a shadcn Collapsible, without
adding an inner dashboard scrollbar. Profile information is
self-reported and does not establish donor eligibility. Organization Home shows
the organization name, a create-post action, and published posts with edit/delete
menus. Published organization posts can be filtered by title or tag. Create post
opens `/organisation/create` in a right-side drawer over the dashboard, expanding
to the full viewport width on mobile. Its form stays visible while publishing;
Cancel and Close return to organization Home. Editing remains a separate route.
Organization profiles use an about section and a details panel, with retry and
missing-profile states. The former inactive Edit Profile button is removed;
the profile update API remains available, but this screen has no editing UI.
Both dashboards retain loading, empty, and error states. The not-found screen
offers a context-aware Home link, history navigation, and useful destinations.

### Umeed workspace

On `/chatbot`, `UmeedProvider` shares the in-memory conversation state between
the app sidebar and chat pane. Recent chat titles, title filtering, New chat,
deletion confirmation, and Health insights live below app navigation. The mobile
navigation drawer exposes the same history, without a second sidebar in the page.
History is ordered by last activity; searching filters loaded titles, not message
contents. Leaving Umeed unmounts this state rather than persisting health chat
contents in browser storage.

The conversation uses shadcn Message, Bubble, and MessageScroller primitives,
with one message scroll region and a multiline shadcn Input Group composer.
The textarea is available before selecting or creating a chat; the first send
creates a session through the existing endpoint. Starter prompts fill an editable
draft without sending it. On desktop Enter sends and Shift+Enter adds a line;
on touch devices Enter adds a line and the Send button submits. The textarea
grows to a bounded height, and attachment, symptom, and send controls share its
footer. Symptom notes expand on request; prescription uploads retain their
existing API and analysis rendering.
The UI describes Umeed as informational support, removes internal retrieval
status labels and unverified memory claims, and retains clinical and urgent-care
guidance. Failed message requests restore the draft for retry.

### Blood Bridge request flow

`/bloodbridge` leads with open requests in Browse requests and a My requests tab, with a persistent
Create request action. Creation and editing use right-side shadcn Sheets that
become full-width on phones. Forms group blood needed, location, contact details,
and an optional message; their body scrolls independently of the header and
actions. Creation drafts stay in component memory when dismissed. State changes
clear dependent district/city values; city suggestions allow manual town entry.
Registration and blood-request forms share a generated India-only location
subset from the installed `country-state-city` dependency. The small state list
loads with the forms; city names use a dynamic import after state selection,
with loading feedback and retry on failure. The full worldwide city dataset is
not included in the browser bundle. Regenerate the committed data with
`npm.cmd run generate:locations` from `client/` after changing the dependency.
Validation identifies fields, focuses the first error, preserves failed drafts,
and prevents duplicate submissions. Successful creation opens the request detail.

The browse sidebar offers independent blood-group and request-status filters.
Both are passed to `GET /blood-requests` as optional `bloodGroup` and `status`
query parameters. The controller validates enum values and applies the same
combined predicate to the count and paginated result query, newest first. On
narrow workspaces the controls move into a filter Sheet. On desktop the sidebar
can be hidden or expanded without clearing filters; the list fills the recovered
space and the collapsed control shows the active-filter count. Selections persist in
the URL and reset pagination when changed; older single-filter URLs still work.
The removed Oldest option only reversed one page. My requests uses a
proper page query and supports pagination, completion, editing, and confirmed
deletion. Overview cards prioritize blood group, urgency, status, location, and
actions; contact details remain available in request details.

The request detail page uses the same visual hierarchy, with phone/email links,
status-aware volunteering, and the owner's consent-aware volunteer roster.
Owners can return directly to My requests for management. List filters and page
numbers are kept in the URL and retained by the Back to requests link.

Volunteering still submits the explicit `canShareDetails` choice. The detail
controller now redacts an opted-out volunteer's phone/email for other viewers,
including the request creator, while allowing that volunteer to see their own
information. No donor eligibility or guaranteed donation claim is made.

The guidelines page is a quiet reading layout with section navigation, donor
screening context, preparation, aftercare, and links to WHO, India's 2025 donor
selection guidance, and eRaktKosh. It avoids blanket exclusions and universal
waiting periods; the donation centre confirms eligibility under local rules.

### Account screens

Individual (`/login`, `/signup`) and organization (`/signin`, `/register`)
forms share `components/auth/AuthLayout.tsx`, a responsive split layout with
account-type navigation and a direct theme toggle. Field labels and validation
messages use the shared field primitives; longer registration forms group
existing inputs into profile, location, health, and security sections.
Submission payloads and authentication endpoints remain unchanged.

Password recovery is available for individuals at `/forgot-password` and
`/reset-password`, and for organizations at `/organisation/forgot-password` and
`/organisation/reset-password`. Each account API exposes public POST
`/forgot-password` (email) and `/reset-password` (token, newPassword,
confirmPassword) endpoints. Email links carry a single-use token in the URL
fragment; only its digest is stored, and links expire after 15 minutes. Durable
request throttling and generic confirmations protect account privacy. Recovery
invalidates existing access and refresh credentials and disconnects the
individual account's sockets. Reset pages remain reachable with stale persisted
authentication and return to the correct sign-in page without automatic login.

Configure server `FRONTEND_URL` to the client origin using HTTPS in production.
Both Blood Bridge alerts and password recovery use Gmail over HTTPS when
`EMAIL_TRANSPORT=gmail-api`. Use this mode on Render Free, which blocks
outbound Gmail SMTP. [Render SMTP documentation](https://render.com/articles/can-i-send-email-over-smtp-from-render)

1. Enable the Gmail API in Google Cloud and create an OAuth client for the sender.
   Authorize the sender with the `https://www.googleapis.com/auth/gmail.send`
   scope and offline access to obtain a refresh token. For OAuth Playground, use
   your own OAuth client credentials and register `https://developers.google.com/oauthplayground`
   as an authorized redirect URI. An external OAuth app in Testing generally
   issues Gmail refresh tokens that expire after seven days. Use an OAuth configuration
   suitable for ongoing production delivery. [OAuth offline access](https://developers.google.com/identity/protocols/oauth2/web-server#offline) · [Refresh token expiration](https://developers.google.com/identity/protocols/oauth2#expiration)
2. In Render's backend environment, set `EMAIL_TRANSPORT=gmail-api`, `GMAIL_USER`
   to the authorized sender address, and `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`,
   and `GMAIL_REFRESH_TOKEN` to the OAuth credentials. Set `MAIL_FROM` only if
   Gmail allows the authenticated account to send from that address.
3. Redeploy and verify a reset link arrives for a test account you control.
   Verify Blood Bridge email using a controlled matching account in a test
   environment. Automated tests mock provider delivery.

With `EMAIL_TRANSPORT` unset, SMTP remains available. Gmail SMTP uses
`GMAIL_USER` and the app password in `GMAIL_PASS`. The local Mailtrap sandbox uses
`MAILTRAP_HOST`, `MAILTRAP_PORT`, `MAILTRAP_USER`, and `MAILTRAP_PASS` and captures
messages in its test inbox. Missing recovery configuration returns a safe
service-unavailable response. Recovery sends the email asynchronously to keep
the confirmation independent of delivery and account existence. A server
restart can interrupt a pending email.

Logout clears access and refresh cookies even after the access token expires.
It revokes the stored refresh token only when the signed refresh cookie matches
the current token and version for that account. Browser logout requests must
come from the API's own origin or the frontend origin in `CORS_ORIGIN`. If an
HTTPS reverse proxy serves both frontend and API on one public origin, set
`CORS_ORIGIN` to that public origin so the server recognizes it.

Individual signup still
uses the existing homepage destinations for Terms of Service and Privacy Policy;
dedicated legal content remains unresolved.

### Component Library

Shared shadcn components use Maia-inspired control geometry and the preset's
semantic tokens. Existing forwarded refs, split variant exports, and custom
toast variants are preserved. Page-specific layouts and decorative treatments
still require a separate redesign pass.

### Theme System

- **Dark mode by default** (`initialState: { theme: "dark" }`)
- Toggle directly from the public navigation or signed-in toolbar
- Implemented via TailwindCSS `dark:` class strategy
- Theme preference persisted in localStorage via Redux Persist

---

## 12. Data Flow — End-to-End User Journey

![alt text](./screenshots/dataFlow.png)

---

## 13. Deployment Architecture

![alt text](./screenshots/deployment.png)

### Environment Variables

**Server** (`.env`):

- `PORT`, `MONGODB_URI`, `CORS_ORIGIN`
- `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIARY`
- `REFRESH_TOKEN_SECRET`, `REFRESH_TOKEN_EXPIARY`
- `GEMINI_API_KEY`, `GEMINI_MODEL_ID`, `PINECONE_API_KEY`, `PINECONE_HOST`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `MAILTRAP_*` (dev) / `GMAIL_*` (prod)
- `FRONTEND_URL`

**Client** (`.env`):

- `VITE_API_URL` — Backend server URL

---

## 14. Key Design Patterns & Decisions

| Pattern                           | Where                    | Description                                                                         |
| --------------------------------- | ------------------------ | ----------------------------------------------------------------------------------- |
| **Async Handler**                 | All controllers          | Wraps async route handlers to catch errors without try/catch boilerplate            |
| **ApiError / ApiResponse**        | All controllers          | Standardised error/success response format                                          |
| **Dual-Entity Auth**              | Auth system              | Separate auth flows for Users and Organizations sharing the same JWT infrastructure |
| **Hierarchical Location Search**  | Blood requests           | City → District → State fallback for finding matching donors                        |
| **Comment Notification Grouping** | Comment controller       | Deduplicates notifications within 5-minute windows                                  |
| **Soft Delete**                   | Comments                 | Comments with replies show `[Deleted]` instead of being removed                     |
| **Privacy Controls**              | Blood request volunteers | Volunteers choose whether to share contact details                                  |
| **Anonymous Posting**             | Discussion posts         | Author stored internally but hidden from public API responses                       |
| **Lazy Loading**                  | Client routing           | All pages lazy-loaded for code splitting                                            |
| **Redux Persist**                 | Client state             | Auth and theme state survives page refreshes                                        |
| **Notification Refresh**        | Client socket            | Refreshes saved notification records after live activity and reconnects             |

---

## 15. Quick Summary for Presentations

> **Jeevan Verse** is a full-stack healthcare platform built with React, Node.js, Express, MongoDB, Socket.IO, and Google Gemini AI. It has four core features:
>
> 1. **Umeed (AI Health Assistant)** — A personalized medical chatbot with RAG memory (Pinecone) and multi-modal prescription analysis (Gemini Vision) that provides tailored health guidance and tracks user behavior insights.
> 2. **Blood Bridge** — A real-time blood donation coordination system with location-based donor matching, WebSocket notifications, email alerts, and a volunteer management system with privacy controls.
> 3. **Chit Chat (Discussion Forums)** — Community health discussion spaces with anonymous posting, threaded comments supporting both users and organizations, and real-time comment notifications.
> 4. **Health Campaigns** — Organization-driven health awareness posts with image uploads to Cloudinary, enabling hospitals, NGOs, and research organizations to publish health education content.
>
> The platform uses JWT-based authentication with dual-entity support (Users + Organizations), real-time WebSocket communication via Socket.IO, Redux with persistence for client state management, and is deployed on Vercel (frontend) with a Node.js backend.
