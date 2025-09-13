#!/usr/bin/env node

/**
 * Test script for the dedicated authentication endpoints
 * Run this to verify all endpoints work correctly
 */

const BASE_URL = 'http://localhost:3000';

async function testEndpoint(endpoint, payload, description) {
  console.log(`\n🧪 Testing ${description}`);
  console.log(`📍 Endpoint: ${endpoint}`);
  console.log(`📝 Payload:`, JSON.stringify(payload, null, 2));
  
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    });
    
    const data = await response.json();
    
    console.log(`📊 Status: ${response.status} ${response.statusText}`);
    console.log(`📋 Response:`, JSON.stringify(data, null, 2));
    
    if (response.ok && data.success) {
      console.log(`✅ ${description} - SUCCESS`);
    } else {
      console.log(`❌ ${description} - FAILED`);
    }
    
    return { success: response.ok && data.success, data };
  } catch (error) {
    console.log(`💥 ${description} - ERROR:`, error.message);
    return { success: false, error: error.message };
  }
}

async function runTests() {
  console.log('🚀 Starting API Endpoint Tests');
  console.log('================================\n');
  
  // Test data
  const facultyData = {
    fullName: 'Jane Smith',
    employee_id: 'EMP001',
    password: 'password123'
  };
  
  const studentData = {
    fullName: 'John Doe', 
    enroll_id: 'ST001',
    password: 'password123'
  };
  
  const facultyLoginData = {
    employee_id: 'EMP001',
    password: 'password123'
  };
  
  const studentLoginData = {
    enroll_id: 'ST001', 
    password: 'password123'
  };
  
  // Test registration endpoints
  const facultyRegResult = await testEndpoint(
    '/api/faculty/register',
    facultyData,
    'Faculty Registration'
  );
  
  const studentRegResult = await testEndpoint(
    '/api/student/register',
    studentData,
    'Student Registration' 
  );
  
  // Test login endpoints (only if registration succeeded)
  if (facultyRegResult.success) {
    await testEndpoint(
      '/api/faculty/login',
      facultyLoginData,
      'Faculty Login'
    );
  }
  
  if (studentRegResult.success) {
    await testEndpoint(
      '/api/student/login', 
      studentLoginData,
      'Student Login'
    );
  }
  
  // Test error scenarios
  console.log('\n🧪 Testing Error Scenarios');
  console.log('============================');
  
  // Test duplicate registration
  await testEndpoint(
    '/api/faculty/register',
    facultyData,
    'Faculty Duplicate Registration (Should Fail)'
  );
  
  // Test invalid login
  await testEndpoint(
    '/api/faculty/login',
    { employee_id: 'EMP001', password: 'wrongpassword' },
    'Faculty Invalid Password (Should Fail)'
  );
  
  // Test non-existent user login
  await testEndpoint(
    '/api/student/login',
    { enroll_id: 'NONEXISTENT', password: 'password123' },
    'Student Non-existent User (Should Fail)'
  );
  
  console.log('\n🎉 API Tests Complete!');
}

// Run the tests
runTests().catch(console.error);