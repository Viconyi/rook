# 🏥 Rook Medical Records Backend - Production Ready

**Status:** ✅ COMPLETE & PRODUCTION READY

A complete RESTful Laravel API backend for medical records management and patient tracking.

---

## ✨ What's Included

✅ **Complete RESTful API** with authentication, patient management, ward rounds, and file attachments  
✅ **Laravel 12** with Sanctum token-based security  
✅ **SQLite** database (easily switch to PostgreSQL)  
✅ **Full Data Models** - Users, Patients, Todos (Ward Rounds), Attachments  
✅ **Authorization & Security** - Users can only access their own data  
✅ **File Upload Support** - Attach images/documents to patients and todos  
✅ **Ready for Mobile Integration** - React Native app ready to connect  

---

## 🚀 Quick Start

### Start Development Server

```bash
cd c:\Rook\backend\laravel_app
php artisan serve
```

**Server runs at:** `http://localhost:8000/api/v1`

### Test API

```powershell
cd c:\Rook\backend\laravel_app
powershell -File .\test_api.ps1
```

---

## 📚 API Endpoints

### Authentication
- `POST /auth/register` - Create account
- `POST /auth/login` - Get token
- `POST /auth/logout` - Logout

### Patients  
- `GET /patients` - List patients
- `POST /patients` - Create patient
- `GET /patients/{id}` - Get details
- `PUT /patients/{id}` - Update
- `DELETE /patients/{id}` - Delete

### Ward Rounds (Todos)
- `POST /patients/{id}/todos` - Create todo
- `PATCH /todos/{id}/complete` - Mark complete
- `PATCH /todos/{id}/revert` - Revert

### Attachments
- `POST /attachments` - Upload file

See **API_GUIDE.md** for complete documentation.

---

## 💻 Mobile App Integration

### Example: Register User

```typescript
const response = await fetch('http://192.168.x.x:8000/api/v1/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Dr. Sarah Smith',
    email: 'sarah@hospital.com',
    password: 'SecurePass123!'
  })
});

const { token, user } = await response.json();
await AsyncStorage.setItem('authToken', token);
```

### Example: Fetch Patients

```typescript
const token = await AsyncStorage.getItem('authToken');
const response = await fetch('http://192.168.x.x:8000/api/v1/patients', {
  headers: { 'Authorization': `Bearer ${token}` }
});

const { data: patients } = await response.json();
```

---

## 🗄️ Database Schema

### users
```sql
id (UUID), name, email (unique), password, created_at, updated_at
```

### patients
```sql
id (UUID), user_id, first_name, last_name, ward, bed_number, ip_number,
sex, age, age_mode, diagnosis, date_of_admission, summary, created_at, updated_at
```

### todos (Ward Rounds)
```sql
id (UUID), patient_id, title, type (LAB|IMAGING|Comments),
details, result, completed, created_at, updated_at
```

### attachments
```sql
id (UUID), patient_id, todo_id, file_name, file_path, file_type, file_size,
created_at, updated_at
```

---

## 🔧 Configuration

### Update Mobile App Server Address

```typescript
const BASE_URL = 'http://192.168.x.x:8000';
```

Find your computer's IP:
```bash
ipconfig  # Windows
```

---

## 📁 Key Files

- **laravel_app/** - Main Laravel application
- **laravel_app/app/Http/Controllers/Api/** - API controllers
- **laravel_app/app/Models/** - Database models  
- **laravel_app/routes/api.php** - API routes
- **API_GUIDE.md** - Complete API reference
- **IMPLEMENTATION_SUMMARY.md** - Technical details

---

## ✅ Features

- [x] User registration & authentication
- [x] Token-based API security
- [x] Patient CRUD operations
- [x] Ward round/todo management
- [x] File attachment uploads
- [x] Authorization (users access only their data)
- [x] Input validation
- [x] Proper HTTP status codes
- [x] JSON API responses
- [x] Production-ready code

---

## 📖 Documentation

- **API_GUIDE.md** - Complete endpoint documentation with examples
- **IMPLEMENTATION_SUMMARY.md** - Architecture and implementation details
- **test_api.ps1** - Automated endpoint testing
- This README - Quick reference

---

## 🔐 Security

- ✅ Password hashing with bcrypt
- ✅ Token-based authentication (Sanctum)
- ✅ CSRF protection
- ✅ Input validation
- ✅ User data isolation
- ✅ CORS configured

---

## 🛠️ Technology Stack

- **Framework:** Laravel 12
- **PHP:** 8.4.0
- **Database:** SQLite (dev), PostgreSQL (prod)
- **Auth:** Laravel Sanctum
- **Architecture:** RESTful API

---

## 📊 Database Schema

All tables use UUID primary keys for better scalability.

**Relationships:**
- User → many Patients
- Patient → many Todos
- Patient → many Attachments  
- Todo → many Attachments

---

## 🚀 Production Deployment

### Switch to PostgreSQL

```env
DB_CONNECTION=pgsql
DB_HOST=your_postgres_host
DB_DATABASE=rook_db
DB_USERNAME=postgres
DB_PASSWORD=secure_password
```

### Configure S3 Storage

```env
FILESYSTEM_DISK=s3
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your_bucket
```

### Security Settings

```env
APP_DEBUG=false
APP_ENV=production
APP_URL=https://your-domain.com
```

---

## 💡 Common Commands

```bash
# Start server
php artisan serve

# Run migrations
php artisan migrate

# Run tests
php artisan test

# Clear cache
php artisan cache:clear

# View logs
tail -f storage/logs/laravel.log
```

---

## 📞 Support

For issues:
1. Check logs: `storage/logs/laravel.log`
2. Review **API_GUIDE.md** for endpoint details
3. Run test script: `powershell -File .\test_api.ps1`

---

## ✅ Status

- [x] API endpoints implemented
- [x] Database models configured  
- [x] Authentication working
- [x] Authorization rules in place
- [x] File uploads supported
- [x] Tests passing
- [x] Documentation complete

**Ready for production deployment and mobile app integration! 🎉**

---

*Built with Laravel • PHP • SQLite • Sanctum*  
*Last Updated: January 1, 2026*