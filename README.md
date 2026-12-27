# PetStuff 🐾

PetStuff is a marketplace for pet supplies built with React, Node.js, Express and MongoDB. I built it to understand what happens on the seller’s side after a customer places an order.

If you buy dog food from one shop and a leash from another, you check out once. Each seller gets a separate order and can ship their items when they’re ready.

[Storefront](https://petstuff-a-pet-stuff-fullstack-ecom.vercel.app/) · [Video walkthrough](https://youtu.be/V12FLbvmKPc) · [Dashboard screenshots](https://mohdsayam.github.io/#petstuff)

> Use a sample address when trying checkout. The demo doesn’t take payments or arrange deliveries.

| Shop | Seller dashboard |
| --- | --- |
| ![Pet supplies with category and price filters](docs/shop.webp) | ![Monthly sales and stock levels in the seller dashboard](docs/analytics.webp) |

## Key Features

### Customer Experience

- **Account** — Sign up with email or Google, edit your profile and reset your password.
- **Shopping** — Search by name, filter by pet, category or price, and browse a particular store.
- **Cart** — Keep items between visits in the same browser and select which ones to buy.
- **Orders** — Review past purchases, track current orders and cancel before shipping.

### Admin Dashboard

Each seller signs up as a **Store Manager**. The code calls this role `admin`.

- **Store** — Create a storefront and update the details customers see.
- **Products** — Upload photos, set prices and discounts, and update stock.
- **Orders** — See your store’s orders and mark them as processing, shipped or delivered.
- **Analytics** — Follow monthly sales and see how many products are out of stock or running low (1–5 units left).

## 🛠️ Tech Stack

### Frontend

| Technology | What I used it for |
| --- | --- |
| React, Vite and React Router | Build the storefront and dashboard, and link pages together |
| Tailwind CSS and Lucide React | Responsive layouts and icons |
| Context API and local storage | Share login and cart state across pages and restore them on refresh |
| Axios and React Hot Toast | Send API requests and show feedback after actions |
| Recharts | Plot monthly sales and stock levels |

### Backend

| Technology | What I used it for |
| --- | --- |
| Node.js and Express | Handle requests for accounts, products, stores and orders |
| MongoDB and Mongoose | Store records and update orders and inventory in one transaction |
| bcryptjs, JWT and Passport.js | Hash passwords, verify requests and handle Google sign-in |
| Nodemailer | Send verification and password reset emails |
| Multer and Cloudinary | Receive product images in memory and upload them to Cloudinary |

## Folder Structure

```text
petstuff/
├── backend/             Express API, database models and order tests
├── frontend/            React storefront and seller dashboard
├── docs/
│   ├── shop.webp        Product catalog screenshot
│   └── analytics.webp   Seller dashboard screenshot
├── .gitignore           Keeps local settings and generated files out of Git
└── README.md            Project overview and setup
```

### Frontend · [frontend/](frontend/)

This is what the customer or store manager sees in the browser. Start with [main.jsx](frontend/src/main.jsx), which makes the account and cart available to every page. [App.jsx](frontend/src/App.jsx) decides which page to show for a URL.

| Folder | What happens here |
| --- | --- |
| [src/pages/](frontend/src/pages/) | The home page, registration, email verification and password recovery all live here. |
| [src/pages/customer/](frontend/src/pages/customer/) | Shoppers browse products, select cart items, enter a delivery address and check previous orders. |
| [src/pages/admin/](frontend/src/pages/admin/) | Store managers edit listings, update order status and check their sales. [AdminAnalytics.jsx](frontend/src/pages/admin/AdminAnalytics.jsx) turns the API response into charts. |
| [src/components/customer/](frontend/src/components/customer/) | The search bar and filters change the shop URL. [ShopPage.jsx](frontend/src/pages/customer/ShopPage.jsx) uses those choices to fetch matching products. |
| [src/components/layout/](frontend/src/components/layout/) and [common/](frontend/src/components/common/) | Layouts provide the navigation around a page. Route checks decide whether to show it or redirect to login. |
| [src/context/](frontend/src/context/) | [CartContext.jsx](frontend/src/context/CartContext.jsx) remembers quantities and selected items. [AuthProvider.jsx](frontend/src/context/AuthProvider.jsx) restores the signed-in account. |
| [src/api/](frontend/src/api/) | [axios.js](frontend/src/api/axios.js) adds the API address and the user’s login token to requests. |
| [src/loading/](frontend/src/loading/) and [public/](frontend/public/) | Loading components show the paw animation while a page waits. Static files such as the tab icon live in `public/`. |

### Backend · [backend/](backend/)

[server.js](backend/server.js) connects Express to MongoDB and sends each request to the right route. The API uses the store owner to decide who can ship an order. It also calculates checkout prices from the database.

| Folder | What happens here |
| --- | --- |
| [config/](backend/config/) | [db.js](backend/config/db.js) reuses the database connection. [passport.js](backend/config/passport.js) links a Google account to a PetStuff user. |
| [routes/](backend/routes/) | A route pairs an HTTP method and URL with the checks and function that should run. For example, `GET /api/store/analytics` goes through [storeRoutes.js](backend/routes/storeRoutes.js). |
| [middlewares/](backend/middlewares/) | These functions check the login token, seller role and product ownership, handle image uploads and format errors. |
| [controllers/](backend/controllers/) | Controllers read a request and return the result. The monthly sales and low-stock calculations live in [productController.js](backend/controllers/productController.js), even though the dashboard calls a store route. |
| [services/](backend/services/) | [checkout.js](backend/services/checkout.js) checks quantities against stock, reads current prices and creates one order per store. |
| [models/](backend/models/) | These files define the records MongoDB stores. [ProductSchema.js](backend/models/ProductSchema.js) calculates the sale price. [OrderSchema.js](backend/models/OrderSchema.js) keeps the price paid at checkout. |
| [utils/](backend/utils/) | Shared functions upload photos to Cloudinary and send verification and password reset emails. |
| [tests/](backend/tests/) | [orders.test.js](backend/tests/orders.test.js) places orders against a temporary database and checks the resulting stock, totals and seller access. |

### Follow an order through the code

1. [CheckoutPage.jsx](frontend/src/pages/customer/CheckoutPage.jsx) sends the selected products, quantities, address and displayed total to `POST /api/orders/create`.
2. [orderRoutes.js](backend/routes/orderRoutes.js) checks that the buyer is signed in, then calls [createOrder](backend/controllers/orderController.js).
3. [checkout.js](backend/services/checkout.js) checks prices and stock, splits the cart by store and shares a single shipping fee across the orders. If the leash sells out, the dog food stock stays unchanged and neither order is saved.
4. [AdminOrders.jsx](frontend/src/pages/admin/AdminOrders.jsx) lets each seller update their order. The buyer sees the new status in [OrdersDetailsPage.jsx](frontend/src/pages/customer/OrdersDetailsPage.jsx).

<details>
<summary><strong>Backend files</strong> — open the full file tree</summary>

```text
backend/
├── server.js                  Starts Express and connects requests to the API routes
├── config/
│   ├── db.js                  Opens and reuses the MongoDB connection
│   └── passport.js            Sets up Google sign-in and finds or creates the user
├── routes/
│   ├── authRoutes.js          Registration, login, email links and profile updates
│   ├── productRoutes.js       Public catalog and seller product actions
│   ├── storeRoutes.js         Store settings, public storefront and analytics
│   └── orderRoutes.js         Checkout, order history, status changes and cancellations
├── middlewares/
│   ├── authMiddleware.js      Checks login, seller role and product ownership
│   ├── uploadMiddleware.js    Holds uploads in memory and limits each file to 5 MB
│   └── errorMiddleware.js     Handles missing routes and formats error responses
├── controllers/
│   ├── authController.js      Verifies emails, issues tokens and resets passwords
│   ├── productController.js   Filters products and calculates sales and stock totals
│   ├── storeController.js     Creates, reads, edits and removes stores
│   └── orderController.js     Checks order ownership and restores stock on cancellation
├── services/
│   └── checkout.js            Checks cart totals, reserves stock and creates orders
├── models/
│   ├── UserSchema.js          Account details, role and verification fields
│   ├── StoreSchema.js         Store details and the link to the owner
│   ├── ProductSchema.js       Product stock, images and discount calculation
│   └── OrderSchema.js         Buyer, store, items, prices, address and order status
├── utils/
│   ├── cloudinary.js          Sends image data to Cloudinary
│   └── sendEmail.js           Sends account emails through Gmail
├── tests/
│   └── orders.test.js         Checks stock, totals, store access and cancellations
├── .gitignore                 Excludes local settings, dependencies and logs
├── .env.example               Settings to copy into backend/.env
├── package.json               API dependencies and start, dev and test commands
├── package-lock.json          Exact dependency versions for npm ci
└── vercel.json                Sends requests to server.js and schedules a daily check
```

</details>

<details>
<summary><strong>Frontend files</strong> — open the full file tree</summary>

```text
frontend/
├── index.html                 HTML page that loads the React app
├── public/vite.svg            Browser tab icon
├── src/
│   ├── main.jsx               Mounts React, the router and the account and cart providers
│   ├── App.jsx                Maps URLs to pages and applies layouts and access checks
│   ├── index.css              Shared styles and Tailwind setup
│   ├── api/axios.js           Sets the API address and attaches the login token
│   ├── context/
│   │   ├── AuthContext.jsx    Shares account state with components
│   │   ├── AuthProvider.jsx   Handles login, logout and restoring a session
│   │   └── CartContext.jsx    Saves items, tracks selections and calculates totals
│   ├── components/
│   │   ├── common/
│   │   │   ├── UserRoute.jsx      Redirects signed-out visitors to login
│   │   │   └── AdminRoute.jsx     Restricts dashboard pages to store managers
│   │   ├── customer/
│   │   │   ├── ProductFilter.jsx  Changes the search filters in the URL
│   │   │   ├── UserNavbar.jsx     Search, navigation and cart shortcuts
│   │   │   └── UserFooter.jsx     Storefront footer and links
│   │   └── layout/
│   │       ├── UserLayout.jsx     Wraps shop pages with the navigation and footer
│   │       ├── AuthLayout.jsx     Shared layout for account forms
│   │       ├── AdminLayout.jsx    Shared layout for seller pages
│   │       └── AdminSidebar.jsx   Navigation between seller tools
│   ├── loading/
│   │   ├── FullPageLoader.jsx     Full-screen loading state
│   │   └── Pawloader.jsx          Animated paw shown while waiting
│   └── pages/
│       ├── Home.jsx               Storefront landing page and new arrivals
│       ├── Register.jsx           Customer or store manager registration
│       ├── Login.jsx              Email and Google sign-in
│       ├── AuthCallback.jsx       Finishes Google sign-in and redirects by role
│       ├── CheckEmail.jsx         Offers to resend the verification email
│       ├── VerifyPage.jsx         Checks the token in the verification link
│       ├── ForgotPassword.jsx     Requests a reset email
│       ├── ResetPassword.jsx      Sets a new password using the emailed link
│       ├── ComingSoon.jsx         Placeholder for unfinished pages
│       ├── customer/
│       │   ├── CustomerDashboard.jsx  Shortcuts to shopping, orders and profile
│       │   ├── ShopPage.jsx           Fetches products using the current filters
│       │   ├── StoreDetailsPage.jsx   Displays one store and its products
│       │   ├── ProductDetails.jsx     Shows a product and related items
│       │   ├── CartPage.jsx           Changes quantities and selects items to buy
│       │   ├── CheckoutPage.jsx       Collects the address and submits the order
│       │   ├── OrdersPage.jsx         Lists the buyer’s orders by page
│       │   ├── OrdersDetailsPage.jsx  Shows one order and handles cancellation
│       │   └── ProfilePage.jsx        Edits customer details and password
│       └── admin/
│           ├── AdminDashboard.jsx     Store overview and first steps for new sellers
│           ├── CreateStoreForm.jsx    Registers a new store
│           ├── AdminStore.jsx         Edits store details or removes the store
│           ├── AdminProducts.jsx      Lists inventory and handles product removal
│           ├── ProductForm.jsx        Adds or edits product details and images
│           ├── AdminOrders.jsx        Lists store orders and updates their status
│           ├── AdminAnalytics.jsx     Draws the sales and stock charts
│           └── AdminProfile.jsx       Updates the seller’s account details
├── .gitignore                 Excludes local settings, dependencies and builds
├── .env.example               Local API address
├── package.json               UI dependencies and dev, lint and build commands
├── package-lock.json          Exact dependency versions for npm ci
├── vite.config.js             React and Tailwind build settings
├── eslint.config.js           Code checks for the frontend
└── vercel.json                Routes direct page visits to the React app
```

</details>

## Getting Started

### Prerequisites

- Node.js 24 and npm
- MongoDB Atlas or a local MongoDB replica set. Checkout saves orders and updates stock together, which requires transactions.
- A Cloudinary account for product images and a Gmail account for verification emails

### 1. Clone the repository and install dependencies

Run these commands in Bash. The commands in parentheses return you to the project root when they finish.

```sh
git clone https://github.com/MohdSayam/petstuff.git
cd petstuff
(cd backend && npm ci && cp -n .env.example .env)
(cd frontend && npm ci && cp -n .env.example .env)
```

### 2. Configure the environment variables

Edit the two local `.env` files. Keep your credentials out of Git.

**Backend** · [backend/.env.example](backend/.env.example)

| Variable | What to put in `backend/.env` |
| --- | --- |
| `PORT` | `8080` |
| `MONGO_URI` | Connection string for your development database |
| `JWT_SECRET` | A private, randomly generated value for signing login tokens |
| `CLOUDINARY_URL` | Cloudinary connection URL. The server needs this at startup. |
| `EMAIL_USERNAME` | Gmail address for account emails |
| `EMAIL_PASSWORD` | Gmail app password for that account |
| `FRONTEND_URL` | `http://localhost:5173` for redirects and email links |
| `GOOGLE_CLIENT_ID` | Optional Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Optional Google OAuth client secret |

For Google sign-in, register `http://localhost:8080/api/auth/google/callback` as an authorized redirect URI in Google Cloud. [passport.js](backend/config/passport.js) sets the callback path. Leave both Google variables blank to skip this step.

**Frontend** · [frontend/.env.example](frontend/.env.example)

| Variable | What to put in `frontend/.env` |
| --- | --- |
| `VITE_API_URL` | `http://localhost:8080/api` |

### 3. Start the app

Open two terminals in the `petstuff` folder.

**Terminal 1 — API**

```sh
cd backend
npm start
```

**Terminal 2 — storefront**

```sh
cd frontend
npm run dev
```

Check [API health](http://localhost:8080/api/health), then open [PetStuff](http://localhost:5173/).

**Try both sides of an order.** Register as a **Store Manager**, create a store and add a product. In a separate browser profile, register as a customer and buy that product using a sample address. Mark the order as processing in the seller dashboard, then refresh the customer’s order page.

### Run the tests

From the project root, run the [order tests](backend/tests/orders.test.js) and check the frontend.

```sh
(cd backend && npm test)
(cd frontend && npm run lint && npm run build)
```

The tests start a temporary MongoDB replica set. The first run may download MongoDB. They cover checkout totals, two shoppers trying to buy the last item, orders from multiple stores and stock after cancellation.

## ☁️ Deployment on Vercel

Use two Vercel projects connected to this repository.

1. **Backend** — Set the root directory to `backend`. Add the backend settings, using a temporary `FRONTEND_URL` if needed. Deploy and copy the API’s public origin.
2. **Frontend** — Set the root directory to `frontend`. Set `VITE_API_URL` to the backend origin followed by `/api`, then deploy.
3. **Connect the two** — Set `FRONTEND_URL` on the backend to the deployed storefront origin, without a trailing slash. Redeploy the backend so redirects and email links point to the storefront.
4. **Google sign-in** — If enabled, add the backend origin followed by `/api/auth/google/callback` to the authorized redirect URIs in Google Cloud.

## Author

**Mohd Sayam**

I study Data Science and Applications at IIT Madras. I enjoy writing backend logic for everyday tasks like placing an order or cancelling it.

[Portfolio](https://mohdsayam.github.io/) · [GitHub](https://github.com/MohdSayam) · [LinkedIn](https://www.linkedin.com/in/mohd-sayam-b29106322/)
