# Logistics Startup REST API

## Product vision

This API lets customers register, book parcels, track shipments, and cancel pending bookings. Administrators manage shipments, rider assignments, COD collections, and delivery confirmation. The unique backend features are COD tracking and OTP-protected delivery, so the application can support real-world cash settlements and proof of delivery.

## Setup

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set `MONGO_URI`, `JWT_SECRET`, and the optional OTP variables.
4. Start MongoDB locally or configure a MongoDB Atlas cluster.
5. Run `npm run seed` to create demo data and credentials.
6. Run `npm run dev` for development or `npm start` for production.

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/logistics
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
OTP_EXPIRES_MINUTES=10
OTP_MAX_ATTEMPTS=5
```

## Demo credentials

- Admin: `admin@logistics.demo` / `Admin123!`
- Customer: `customer@logistics.demo` / `Customer123!`

The seed script also creates the rider `Demo Rider`, phone `+92-300-0000003`, and a sample shipment with tracking ID `TRK-DEMO01`.

## Database design

- `User`: name, unique normalized email, bcrypt-hashed password, phone, and customer/admin role.
- `Shipment`: customer reference, sender/receiver details, package details, server-calculated price, tracking ID, status, status history, COD fields, assigned rider, and OTP data.
- `Rider`: name, phone, and active status. Riders are separate from login users because PDF login roles are only `customer` and `admin`.
- `deliveryOtp.hash` is bcrypt-hashed. The OTP expires after ten minutes by default and is limited to five attempts.

## Status rules

`Pending` -> `Picked Up` -> `In Transit` -> `Out for Delivery` -> `Delivered`.

`Pending`, `Picked Up`, `In Transit`, or `Out for Delivery` can also become `Cancelled`. `Delivered` and `Cancelled` are terminal states. Every status change appends a history entry.

## Unique features

### COD tracking

Admin APIs update `cod.amount`, `cod.collected`, and `cod.settled`. Public tracking includes COD amount and flags but never includes private sender/receiver details.

### Rider assignment and OTP delivery

1. Admin creates a rider with `POST /api/admin/riders`.
2. Admin assigns it using `PATCH /api/admin/shipments/:id/assign-rider`.
3. When status is `Out for Delivery`, admin requests an OTP using `POST /api/admin/shipments/:id/delivery-otp`.
4. Admin or the authorized delivery workflow confirms it using `POST /api/admin/shipments/:id/delivery-otp/confirm`.
5. Only a valid, unexpired OTP can move the shipment to `Delivered`.

The development response includes the generated OTP for demonstration. Production returns a generic sent message and OTP delivery must be connected to SMS or another notification provider.

## API endpoints

Use `Authorization: Bearer <token>` for private endpoints.

### Health

`GET /health`

Response:

```json
{ "success": true, "status": "ok" }
```

### Auth

`POST /api/auth/register`

```json
{
  "name": "New Customer",
  "email": "new@example.com",
  "password": "Secret123",
  "phone": "+92-300-1234567"
}
```

The client-sent `role` is ignored and every registration is created as `customer`.

`POST /api/auth/login`

```json
{ "email": "customer@logistics.demo", "password": "Customer123!" }
```

`GET /api/auth/me`

### Shipments

`GET /api/shipments/track/:trackingId` is public.

Response hides sender/receiver phones and addresses:

```json
{
  "success": true,
  "shipment": {
    "trackingId": "TRK-DEMO01",
    "status": "Out for Delivery",
    "history": []
  }
}
```

`POST /api/shipments`

```json
{
  "sender": {
    "name": "Sender",
    "phone": "+92-300-1111111",
    "city": "Lahore",
    "address": "12 Main Road"
  },
  "receiver": {
    "name": "Receiver",
    "phone": "+92-300-2222222",
    "city": "Karachi",
    "address": "44 Beach Road"
  },
  "packageDetails": {
    "category": "Documents",
    "weightKg": 2,
    "deliveryType": "Standard"
  },
  "cod": {
    "amount": 1500
  }
}
```

Price examples:

- Standard 2 kg: `200 + 80 × 2 = 360 PKR`
- Express 2 kg: `350 + 130 × 2 = 610 PKR`

`GET /api/shipments/my-shipments?status=Pending`

`PATCH /api/shipments/:id/cancel`

### Admin

- `GET /api/admin/stats`
- `GET /api/admin/shipments?status=Pending&search=lahore&page=1&limit=20`
- `PATCH /api/admin/shipments/:id/status`
- `DELETE /api/admin/shipments/:id`
- `POST /api/admin/riders`
- `GET /api/admin/riders`
- `PATCH /api/admin/shipments/:id/assign-rider`
- `PATCH /api/admin/shipments/:id/cod`
- `POST /api/admin/shipments/:id/delivery-otp`
- `POST /api/admin/shipments/:id/delivery-otp/confirm`

Status request:

```json
{
  "status": "Picked Up",
  "note": "Collected from sender"
}
```

To deliver, request an OTP and confirm it:

```json
{ "otp": "123456" }
```

COD request:

```json
{
  "amount": 1500,
  "collected": true,
  "settled": false
}
```

Rider assignment:

```json
{ "riderId": "64b000000000000000000001" }
```

Create rider:

```json
{
  "name": "Ali Rider",
  "phone": "+92-300-9999999",
  "active": true
}
```

## Error format

```json
{
  "success": false,
  "message": "Only Pending shipments can be cancelled"
}
```

Development responses include `stack`; production responses omit it.

## Testing

Run `npm test`. The tests cover price calculation, positive-weight validation, status transitions, and search regex escaping.

### Test in Postman

1. Start MongoDB and run `npm run seed`.
2. Start the API with `npm run dev`.
3. In Postman, import [postman_collection.json](./postman_collection.json).
4. Import [postman_environment.json](./postman_environment.json).
5. Select **Logistics Local** as the active environment.
6. Run requests in this order:
   - Setup: Health
   - Setup: Login Demo Customer
   - Setup: Login Demo Admin
   - Customer: Get profile, public tracking, create shipment
   - Admin: dashboard stats, shipments, shipment status updates
   - Riders and OTP: create rider, assign rider, request OTP, confirm OTP
7. The customer login and admin login requests automatically save `customerToken` and `adminToken`.
8. Create Shipment automatically saves `shipmentId` and `trackingId`.
9. Create Rider automatically saves `riderId`.
10. Request Delivery OTP automatically saves `otp` only in development mode.

To test OTP delivery, move the created shipment through:

`Pending -> Picked Up -> In Transit -> Out for Delivery`

Then run Request Delivery OTP and Confirm Delivery OTP.

## Deploy to Render

1. Push the project to GitHub.
2. In Render, create a new **Web Service** and connect the repository.
3. Use build command `npm install`.
4. Use start command `npm start`.
5. Add environment variables: `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, `NODE_ENV=production`, `OTP_EXPIRES_MINUTES=10`, and `OTP_MAX_ATTEMPTS=5`.
6. Use MongoDB Atlas and allow Render network access, or configure Atlas IP access as required.
7. Deploy and verify `https://<service-name>.onrender.com/health`.
"# logistics-backend-" 
