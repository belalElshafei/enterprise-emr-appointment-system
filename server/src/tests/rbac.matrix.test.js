import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';

describe('E2E RBAC Matrix Audit', () => {
  let app;
  let adminToken;
  let recToken;
  let docToken;
  let docId;
  let apptId;

  beforeAll(async () => {
    await connectDB();
    app = createApp();

    // Login Super Admin
    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@clinic.com', password: 'Password123!' });
    adminToken = adminRes.body.data.accessToken;

    // Login Receptionist
    const recRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'reception1@clinic.com', password: 'Password123!' });
    recToken = recRes.body.data.accessToken;

    // Login Doctor
    const docRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'dr.house@clinic.com', password: 'Password123!' });
    docToken = docRes.body.data.accessToken;
    docId = docRes.body.data.user.doctorProfile._id;

    // Create unique slot for arrival/completion lifecycle
    const uniqueTime = `${String(Math.floor(Math.random() * 2) + 14).padStart(2, '0')}:00`;
    const apptRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        doctorId: docId,
        date: '2099-01-05',
        slotStart: '15:30',
        newPatient: { name: `RBAC Patient ${Date.now()}`, mobile: '5554443322' },
      });
    apptId = apptRes.body.data?._id;
  }, 30000);

  afterAll(async () => {
    await disconnectDB();
  });

  it('POST /users/doctors - SUPER_ADMIN only (RECEPTIONIST & DOCTOR => 403)', async () => {
    const payload = {
      name: 'Dr. New RBAC',
      email: `dr.rbac.${Date.now()}@clinic.com`,
      password: 'Password123!',
      departmentId: '6ad14eec25386520c3454a2a',
      specialization: 'Internal Medicine',
    };

    const recRes = await request(app)
      .post('/api/v1/users/doctors')
      .set('Authorization', `Bearer ${recToken}`)
      .send(payload);
    expect(recRes.status).toBe(403);

    const docRes = await request(app)
      .post('/api/v1/users/doctors')
      .set('Authorization', `Bearer ${docToken}`)
      .send(payload);
    expect(docRes.status).toBe(403);

    const adminRes = await request(app)
      .post('/api/v1/users/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(adminRes.status).toBe(201);
  }, 20000);

  it('PUT /doctors/:id/schedule - SUPER_ADMIN only (RECEPTIONIST & DOCTOR => 403)', async () => {
    const payload = { slotDurationMinutes: 30 };

    const recRes = await request(app)
      .put(`/api/v1/doctors/${docId}/schedule`)
      .set('Authorization', `Bearer ${recToken}`)
      .send(payload);
    expect(recRes.status).toBe(403);

    const docRes = await request(app)
      .put(`/api/v1/doctors/${docId}/schedule`)
      .set('Authorization', `Bearer ${docToken}`)
      .send(payload);
    expect(docRes.status).toBe(403);

    const adminRes = await request(app)
      .put(`/api/v1/doctors/${docId}/schedule`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(adminRes.status).toBe(200);
  }, 20000);

  it('POST /appointments - SUPER_ADMIN & RECEPTIONIST allowed, DOCTOR => 403', async () => {
    const payload = {
      doctorId: docId,
      date: '2099-01-05',
      slotStart: '16:00',
      newPatient: { name: `Doctor Booking Test ${Date.now()}`, mobile: '5551112233' },
    };

    const docRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${docToken}`)
      .send(payload);
    expect(docRes.status).toBe(403);

    const recRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${recToken}`)
      .send(payload);
    expect(recRes.status).toBe(201);
  }, 20000);

  it('POST /appointments/:id/arrive - SUPER_ADMIN & RECEPTIONIST allowed, DOCTOR => 403', async () => {
    expect(apptId).toBeDefined();

    const docRes = await request(app)
      .post(`/api/v1/appointments/${apptId}/arrive`)
      .set('Authorization', `Bearer ${docToken}`);
    expect(docRes.status).toBe(403);

    const recRes = await request(app)
      .post(`/api/v1/appointments/${apptId}/arrive`)
      .set('Authorization', `Bearer ${recToken}`);
    expect(recRes.status).toBe(200);
  }, 20000);

  it('POST /appointments/:id/complete - SUPER_ADMIN & DOCTOR allowed, RECEPTIONIST => 403', async () => {
    expect(apptId).toBeDefined();

    const recRes = await request(app)
      .post(`/api/v1/appointments/${apptId}/complete`)
      .set('Authorization', `Bearer ${recToken}`)
      .send({ notes: 'Finished consultation' });
    expect(recRes.status).toBe(403);

    const docRes = await request(app)
      .post(`/api/v1/appointments/${apptId}/complete`)
      .set('Authorization', `Bearer ${docToken}`)
      .send({ notes: 'Patient prescribed rest and fluids' });
    expect(docRes.status).toBe(200);
  }, 20000);
});
