# Laravel Backend API - Setup & Integration Guide

## Overview
This is a fully functional RESTful API backend built with Laravel 12 and Sanctum for token-based authentication. It's designed to work seamlessly with your React Native mobile app.

## Quick Start

### 1. Start the Development Server
```bash
cd c:\Rook\backend\laravel_app
php artisan serve --host=0.0.0.0 --port=8000
```

The API will be available at `http://localhost:8000/api/v1`

### 2. Database
The project uses SQLite for development. Database file is located at:
```
database/database.sqlite
```

All tables are automatically created when migrations run.

## API Endpoints

### Authentication

#### Register User
```
POST /api/v1/auth/register
Content-Type: application/json

{
  "name": "Dr. John Smith",
  "email": "john@example.com",
  "password": "password123"
}

Response (201):
{
  "message": "User registered successfully",
  "user": {
    "id": "uuid-here",
    "name": "Dr. John Smith",
    "email": "john@example.com",
    "created_at": "2026-01-01T...",
    "updated_at": "2026-01-01T..."
  },
  "token": "1|token-string-here"
}
```

#### Login User
```
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}

Response (200):
{
  "message": "Login successful",
  "user": { ... },
  "token": "1|token-string-here"
}
```

#### Logout User
```
POST /api/v1/auth/logout
Authorization: Bearer {token}

Response (200):
{
  "message": "Logged out successfully"
}
```

### Patients

#### List All Patients (for current user)
```
GET /api/v1/patients?page=1
Authorization: Bearer {token}

Response (200):
{
  "data": [
    {
      "id": "patient-uuid",
      "user_id": "user-uuid",
      "first_name": "John",
      "last_name": "Doe",
      "ward": "A1",
      "bed_number": "101",
      "ip_number": "12345",
      "sex": "Male",
      "age": 45,
      "age_mode": "years",
      "diagnosis": "Hypertension",
      "date_of_admission": "2026-01-01T...",
      "summary": "Patient summary text",
      "todos": [],
      "attachments": [],
      "created_at": "...",
      "updated_at": "..."
    }
  ],
  "links": { ... },
  "meta": { ... }
}
```

#### Create Patient
```
POST /api/v1/patients
Authorization: Bearer {token}
Content-Type: application/json

{
  "first_name": "John",
  "last_name": "Doe",
  "ward": "A1",
  "bed_number": "101",
  "ip_number": "12345",
  "sex": "Male",
  "age": 45,
  "age_mode": "years",
  "diagnosis": "Hypertension",
  "date_of_admission": "2026-01-01",
  "summary": "Initial assessment"
}

Response (201): { Patient object }
```

#### Get Patient Details
```
GET /api/v1/patients/{patient-id}
Authorization: Bearer {token}

Response (200): { Patient object }
```

#### Update Patient
```
PUT /api/v1/patients/{patient-id}
Authorization: Bearer {token}
Content-Type: application/json

{
  "diagnosis": "Updated diagnosis",
  "summary": "Updated summary"
}

Response (200): { Updated patient object }
```

#### Delete Patient
```
DELETE /api/v1/patients/{patient-id}
Authorization: Bearer {token}

Response (200):
{
  "message": "Patient deleted successfully"
}
```

### Ward Rounds (Todos)

#### Create Ward Round/Todo
```
POST /api/v1/patients/{patient-id}/todos
Authorization: Bearer {token}
Content-Type: application/json

{
  "title": "Complete blood work",
  "type": "LAB",
  "details": "Full CBC, metabolic panel"
}

Response (201): { Todo object }
```

#### Complete a Todo
```
PATCH /api/v1/todos/{todo-id}/complete
Authorization: Bearer {token}
Content-Type: application/json

{
  "result": "All values within normal range"
}

Response (200): { Completed todo object }
```

#### Revert Completed Todo
```
PATCH /api/v1/todos/{todo-id}/revert
Authorization: Bearer {token}

Response (200): { Reverted todo object }
```

### Attachments

#### Upload Attachment
```
POST /api/v1/attachments
Authorization: Bearer {token}
Content-Type: multipart/form-data

Parameters:
- file: (binary file data, max 10MB)
- patient_id: (optional UUID)
- todo_id: (optional UUID)

Response (201): { Attachment object }
```

## Mobile App Integration

### 1. Setup

Store the token from registration/login response in your app's secure storage:

```typescript
// After registration or login
const token = response.data.token;
// Store securely - AsyncStorage for dev, Keychain for production
await AsyncStorage.setItem('authToken', token);
```

### 2. Make Authenticated Requests

Include the token in all authenticated requests:

```typescript
const makeApiRequest = async (method, endpoint, data = null) => {
  const token = await AsyncStorage.getItem('authToken');
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  const config = {
    method,
    headers,
    ...(data && { body: JSON.stringify(data) })
  };

  const response = await fetch(
    `http://your-server:8000/api/v1${endpoint}`,
    config
  );

  return response.json();
};
```

### 3. Common Workflows

**Register and Login:**
```typescript
// Register
const registerResponse = await fetch('http://localhost:8000/api/v1/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Dr. Smith',
    email: 'smith@hospital.com',
    password: 'secure_password'
  })
});

const { token } = await registerResponse.json();
await AsyncStorage.setItem('authToken', token);
```

**Create and Manage Patients:**
```typescript
// Create patient
const patientResponse = await makeApiRequest('POST', '/patients', {
  first_name: 'John',
  last_name: 'Doe',
  ward: 'A1',
  age: 45,
  diagnosis: 'Hypertension'
});
const patientId = patientResponse.data.id;

// Add ward round todo
await makeApiRequest('POST', `/patients/${patientId}/todos`, {
  title: 'Complete blood work',
  type: 'LAB',
  details: 'Full CBC'
});

// Complete todo
const todos = patientResponse.data.todos;
await makeApiRequest('PATCH', `/todos/${todos[0].id}/complete`, {
  result: 'All values normal'
});
```

**Upload Attachments:**
```typescript
const uploadAttachment = async (fileUri, patientId) => {
  const formData = new FormData();
  formData.append('file', {
    uri: fileUri,
    name: 'patient_scan.jpg',
    type: 'image/jpeg'
  });
  formData.append('patient_id', patientId);

  const token = await AsyncStorage.getItem('authToken');
  const response = await fetch('http://localhost:8000/api/v1/attachments', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    },
    body: formData
  });

  return response.json();
};
```

## Error Handling

All endpoints return standard error responses:

```json
{
  "message": "Error description",
  "errors": {
    "field_name": ["Error message"]
  }
}
```

Common HTTP Status Codes:
- `200`: Success
- `201`: Created successfully
- `400`: Validation error
- `401`: Unauthorized (missing/invalid token)
- `403`: Forbidden (no access to resource)
- `404`: Not found
- `500`: Server error

## Database Schema

### Users
- `id` (UUID string)
- `name`
- `email` (unique)
- `password` (hashed)
- `created_at`, `updated_at`

### Patients
- `id` (UUID string)
- `user_id` (foreign key)
- `first_name`, `last_name`
- `ward`, `bed_number`, `ip_number`
- `sex`, `age`, `age_mode`
- `diagnosis`, `summary`
- `date_of_admission`
- `created_at`, `updated_at`

### Todos (Ward Rounds)
- `id` (UUID string)
- `patient_id` (foreign key)
- `title`, `type` (LAB|IMAGING|Comments)
- `details`, `result`
- `completed` (boolean)
- `created_at`, `updated_at`

### Attachments
- `id` (UUID string)
- `patient_id` (nullable foreign key)
- `todo_id` (nullable foreign key)
- `file_name`, `file_path`
- `file_type` (MIME type), `file_size`
- `created_at`, `updated_at`

## Environment Configuration

Key variables in `.env`:
```
APP_URL=http://localhost:8000
DB_CONNECTION=sqlite
SANCTUM_STATEFUL_DOMAINS=localhost:8100,localhost:3000
```

## Production Deployment

For production, update:

1. **Database**: Switch from SQLite to PostgreSQL
```env
DB_CONNECTION=pgsql
DB_HOST=your_postgres_host
DB_DATABASE=rook_db
DB_USERNAME=postgres
DB_PASSWORD=secure_password
```

2. **Storage**: Configure S3 for file uploads
```env
FILESYSTEM_DISK=s3
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your_bucket
```

3. **Security**:
   - Set `APP_DEBUG=false`
   - Update `APP_KEY`
   - Configure CORS properly
   - Use HTTPS
   - Set up rate limiting

## Development Commands

```bash
# Run migrations
php artisan migrate

# Run tests
php artisan test

# Clear cache
php artisan cache:clear
php artisan config:clear

# Generate new APP_KEY
php artisan key:generate

# Create backup of database
php artisan backup:run
```

## Support

For issues or questions, check the logs:
```bash
tail -f storage/logs/laravel.log
```

All API responses are JSON-formatted for easy integration with your React Native app.
