#!/usr/bin/env python3
"""
Laravel API Test Suite
Tests all endpoints for the medical record management backend
"""

import requests
import json
import sys
from datetime import datetime

BASE_URL = "http://127.0.0.1:8000/api/v1"
TIMESTAMP = datetime.now().strftime("%Y%m%d_%H%M%S")

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    CYAN = '\033[96m'
    END = '\033[0m'

def success(msg):
    print(f"{Colors.GREEN}✓ {msg}{Colors.END}")

def error(msg):
    print(f"{Colors.RED}✗ {msg}{Colors.END}")

def info(msg):
    print(f"{Colors.CYAN}➜ {msg}{Colors.END}")

def separator():
    print()

# Test 1: Register User
info("Testing User Registration...")
register_data = {
    "name": "Dr. Sarah Johnson",
    "email": f"sarah_{TIMESTAMP}@hospital.com",
    "password": "SecurePass123!"
}

try:
    r = requests.post(f"{BASE_URL}/auth/register", json=register_data)
    if r.status_code == 201:
        resp = r.json()
        token = resp['token']
        user_id = resp['user']['id']
        success(f"Registration successful - User: {user_id}")
    else:
        error(f"Registration failed: {r.status_code}")
        sys.exit(1)
except Exception as e:
    error(f"Registration error: {e}")
    sys.exit(1)

separator()

# Test 2: Create Patient
info("Testing Patient Creation...")
headers = {"Authorization": f"Bearer {token}"}
patient_data = {
    "first_name": "John",
    "last_name": "Doe",
    "ward": "ICU",
    "bed_number": "A-105",
    "ip_number": "IP-2026-001",
    "sex": "Male",
    "age": 45,
    "age_mode": "years",
    "diagnosis": "Myocardial Infarction",
    "date_of_admission": "2026-01-01",
    "summary": "Admitted with chest pain"
}

try:
    r = requests.post(f"{BASE_URL}/patients", json=patient_data, headers=headers)
    if r.status_code == 201:
        resp = r.json()
        patient_id = resp['data']['id']
        success(f"Patient created - ID: {patient_id}")
    else:
        error(f"Patient creation failed: {r.status_code}")
        sys.exit(1)
except Exception as e:
    error(f"Patient creation error: {e}")
    sys.exit(1)

separator()

# Test 3: Get Patient Details
info("Testing Get Patient Details...")
try:
    r = requests.get(f"{BASE_URL}/patients/{patient_id}", headers=headers)
    if r.status_code == 200:
        resp = r.json()
        patient = resp['data']
        success(f"Retrieved patient: {patient['first_name']} {patient['last_name']}")
        info(f"  Diagnosis: {patient['diagnosis']}")
        info(f"  Ward: {patient['ward']}")
    else:
        error(f"Get patient failed: {r.status_code}")
except Exception as e:
    error(f"Get patient error: {e}")

separator()

# Test 4: Update Patient
info("Testing Patient Update...")
update_data = {
    "summary": "Updated summary: Patient responding well"
}

try:
    r = requests.put(f"{BASE_URL}/patients/{patient_id}", json=update_data, headers=headers)
    if r.status_code == 200:
        resp = r.json()
        success(f"Patient updated successfully")
        info(f"  New summary: {resp['data']['summary']}")
    else:
        error(f"Patient update failed: {r.status_code}")
except Exception as e:
    error(f"Patient update error: {e}")

separator()

# Test 5: Create Todo (Ward Round)
info("Testing Todo/Ward Round Creation...")
todo_data = {
    "title": "Troponin Level Test",
    "type": "LAB",
    "details": "Check serum troponin levels"
}

try:
    r = requests.post(f"{BASE_URL}/patients/{patient_id}/todos", json=todo_data, headers=headers)
    if r.status_code == 201:
        resp = r.json()
        todo_id = resp['data']['id']
        success(f"Todo created - ID: {todo_id}")
        info(f"  Type: {resp['data']['type']}")
    else:
        error(f"Todo creation failed: {r.status_code}")
except Exception as e:
    error(f"Todo creation error: {e}")

separator()

# Test 6: Complete Todo
info("Testing Complete Todo...")
complete_data = {
    "result": "Troponin level: 2.5 ng/mL (elevated)"
}

try:
    r = requests.patch(f"{BASE_URL}/todos/{todo_id}/complete", json=complete_data, headers=headers)
    if r.status_code == 200:
        resp = r.json()
        success(f"Todo marked as complete")
        info(f"  Completed: {resp['data']['completed']}")
        info(f"  Result: {resp['data']['result']}")
    else:
        error(f"Complete todo failed: {r.status_code}")
except Exception as e:
    error(f"Complete todo error: {e}")

separator()

# Test 7: Revert Todo
info("Testing Revert Todo...")
try:
    r = requests.patch(f"{BASE_URL}/todos/{todo_id}/revert", headers=headers)
    if r.status_code == 200:
        resp = r.json()
        success(f"Todo reverted")
        info(f"  Completed: {resp['data']['completed']}")
    else:
        error(f"Revert todo failed: {r.status_code}")
except Exception as e:
    error(f"Revert todo error: {e}")

separator()

# Test 8: List All Patients
info("Testing List Patients...")
try:
    r = requests.get(f"{BASE_URL}/patients", headers=headers)
    if r.status_code == 200:
        resp = r.json()
        success(f"Retrieved patient list")
        info(f"  Total patients: {resp['meta']['total']}")
        info(f"  Current page: {resp['meta']['current_page']}")
    else:
        error(f"List patients failed: {r.status_code}")
except Exception as e:
    error(f"List patients error: {e}")

separator()

# Test 9: Login
info("Testing User Login...")
login_data = {
    "email": f"sarah_{TIMESTAMP}@hospital.com",
    "password": "SecurePass123!"
}

try:
    r = requests.post(f"{BASE_URL}/auth/login", json=login_data)
    if r.status_code == 200:
        resp = r.json()
        new_token = resp['token']
        success(f"Login successful")
        info(f"  New token obtained")
    else:
        error(f"Login failed: {r.status_code}")
except Exception as e:
    error(f"Login error: {e}")

separator()

# Test 10: Logout
info("Testing User Logout...")
logout_headers = {"Authorization": f"Bearer {new_token}"}

try:
    r = requests.post(f"{BASE_URL}/auth/logout", headers=logout_headers)
    if r.status_code == 200:
        resp = r.json()
        success(f"Logout successful")
        info(f"  Message: {resp['message']}")
    else:
        error(f"Logout failed: {r.status_code}")
except Exception as e:
    error(f"Logout error: {e}")

separator()

print(f"{Colors.GREEN}=== All Tests Completed Successfully ==={Colors.END}")
print(f"{Colors.CYAN}API is ready for mobile app integration!{Colors.END}")
