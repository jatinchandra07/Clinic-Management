# Clinic Management API

A RESTful backend application for managing clinic operations, built using Node.js, Express.js, and MySQL.

The application supports patient and doctor registration, authentication, doctor search, appointment management, medical report uploads, and doctor notes.

## Features

### Authentication
- Patient and doctor registration.
- Secure password hashing using bcrypt.
- JWT-based authentication.
- Role-based access control.

### Doctor Management
- Search doctors by specialization.
- Doctors can view patient profiles when an accepted or completed appointment exists.

### Patient Management
- View and update patient profiles.
- Manage date of birth, blood group, and allergies.

### Appointment Management
- Patients can request appointments.
- Doctors can accept or reject appointment requests.
- Doctors can complete accepted appointments.
- Appointment statuses: REQUESTED, ACCEPTED, REJECTED, COMPLETED.
- Email notifications for new appointments and appointment decisions.

### Medical Reports
- Upload PDF, JPG, JPEG, and PNG files.
- Maximum upload size: 5 MB.
- File type and file signature validation.
- View, download, and delete personal medical reports.

### Doctor Notes
- Assigned doctors can add notes to accepted appointments.
- Patients and assigned doctors can view notes.
- One note per appointment.
- An appointment requires a doctor note before completion.

## Tech Stack

- Node.js
- Express.js
- MySQL
- MySQL2
- JWT
- bcryptjs
- Multer
- Nodemailer
- Swagger / OpenAPI
- dotenv

## Project Structure

```text
clinic-management/
│
├── database/
│   └── schema.sql
│
├── docs/
│   └── swagger.yaml
│
├── postman/
│   └── Clinic Management API.postman_collection.json
│
├── src/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── app.js
│   └── server.js
│
├── uploads/
│   └── reports/
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

## Prerequisites

- Node.js 20 or later
- MySQL Server
- MySQL Workbench (optional)
- npm

## Installation

Clone the repository:

```bash
git clone <your-github-repository-url>
cd clinic-management
```

Install dependencies:

```bash
npm install
```

## Database Setup

1. Start your MySQL server.
2. Open MySQL Workbench.
3. Open `database/schema.sql`.
4. Execute the SQL script to create the database and required tables.

The database name used by the application is:

```text
clinic_management
```

## Environment Variables

Create a `.env` file in the project root using `.env.example` as a reference.

Configure your own credentials:

```env
PORT=5000

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=clinic_management

JWT_SECRET=your_secure_random_secret
JWT_EXPIRES_IN=1d

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_gmail_app_password
EMAIL_FROM=your_email@gmail.com
```

Never commit your `.env` file or expose your credentials.

## Run the Application

Development mode:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

The API runs at:

```text
http://localhost:5000
```

Health check:

```text
GET http://localhost:5000/
```

## API Documentation

Swagger UI provides interactive API documentation.

After starting the server, open:

```text
http://localhost:5000/api-docs
```

## Postman Collection

The Postman collection is included in the `postman/` directory.

**Collection file:**

`postman/Clinic Management API.postman_collection.json`

To use it:

1. Open Postman.
2. Click Import.
3. Select the collection JSON file.
4. Import the collection.
5. Configure the `baseUrl` and authentication token variables.
6. Send requests to test the API endpoints.

## API Endpoints

All protected endpoints require JWT bearer authentication.

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a patient or doctor |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get authenticated user |

### Doctors

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/doctors?specialization=Cardiologist` | Search doctors |
| GET | `/api/doctors/patients/:patientId/profile` | View authorized patient profile |

### Patients

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/patients/profile` | Get patient profile |
| PUT | `/api/patients/profile` | Update patient profile |

### Appointments

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/appointments` | Request appointment |
| GET | `/api/appointments` | Get user's appointments |
| PATCH | `/api/appointments/:id/accept` | Accept appointment |
| PATCH | `/api/appointments/:id/reject` | Reject appointment |
| PATCH | `/api/appointments/:id/complete` | Complete appointment |

### Doctor Notes

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/appointments/:id/notes` | Add doctor note |
| GET | `/api/appointments/:id/notes` | View appointment notes |

The application also exposes alternative note routes under `/api/notes/:id`.

### Medical Reports

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/reports` | Upload medical report |
| GET | `/api/reports` | List medical reports |
| GET | `/api/reports/:id/download` | Download report |
| DELETE | `/api/reports/:id` | Delete report |

For report uploads, use `multipart/form-data` with:

- `title`: Report title
- `report`: PDF, JPG, JPEG, or PNG file (maximum 5 MB)

## Appointment Workflow

```text
REQUESTED
    |
    | Doctor accepts
    v
ACCEPTED
    |
    | Doctor adds a note
    |
    | Doctor completes
    v
COMPLETED
```

A doctor can also reject an appointment while it is in the REQUESTED state.

Patients cannot modify appointment statuses.

## Email Notifications

Email notifications are sent for:

- New appointment requests to doctors.
- Appointment acceptance to patients.
- Appointment rejection to patients.

Email delivery failures do not undo successful appointment status updates.

## Security

- Passwords are hashed using bcrypt.
- JWT authentication protects private endpoints.
- Role-based authorization restricts access.
- Patient data is protected through ownership checks.
- Medical reports are validated by extension, MIME type, and file signature.
- Uploaded filenames are generated securely.
- Doctor access to patient profiles and notes is restricted by appointment authorization.

## License

This project was developed as a clinic management backend assignment.# Clinic-Management
