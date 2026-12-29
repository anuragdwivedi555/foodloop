import assert from 'assert';

const BASE = process.env.API_BASE_URL || 'http://localhost:5001/api';

class CookieClient {
  private cookie = '';

  async req(method: string, path: string, body?: unknown) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.cookie) headers['Cookie'] = this.cookie;
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const part = setCookie.split(';')[0];
      if (part.startsWith('foodloop_session=')) {
        this.cookie = part.endsWith('=') ? '' : part;
      }
    }
    const json = (await res.json().catch(() => ({}))) as any;
    return { status: res.status, json };
  }
}

async function run() {
  const stamp = Date.now();
  const donorClient = new CookieClient();
  const ngoClient = new CookieClient();
  const ngo2Client = new CookieClient();
  const volClient = new CookieClient();
  const adminClient = new CookieClient();
  const anonClient = new CookieClient();

  console.log('=== FoodLoop End-to-End API Verification ===');

  // 0. Health & public stats
  const health = await anonClient.req('GET', '/health');
  assert.strictEqual(health.status, 200, 'Health check failed');
  const stats = await anonClient.req('GET', '/public/stats');
  assert.strictEqual(stats.status, 200, 'Public stats failed');
  console.log('✔ Health & public stats OK');

  // 1. Invalid login & unauthorized access
  const badLogin = await anonClient.req('POST', '/auth/login', {
    email: 'admin@foodloop.demo',
    password: 'WrongPassword123!',
  });
  assert.strictEqual(badLogin.status, 401, 'Invalid login must return 401');
  const unauthMe = await anonClient.req('GET', '/auth/me');
  assert.strictEqual(unauthMe.status, 401, 'Protected route must return 401');
  const unauthAdmin = await anonClient.req('GET', '/admin/metrics');
  assert.strictEqual(unauthAdmin.status, 401, 'Admin metrics must reject anonymous');
  console.log('✔ Invalid login & unauthorized access rejected (401)');

  // 2. Public admin registration must be blocked
  const badAdminReg = await anonClient.req('POST', '/auth/register', {
    name: 'Hacker',
    email: `hacker.${stamp}@test.local`,
    password: 'Password@123',
    role: 'admin',
  });
  assert.strictEqual(badAdminReg.status, 400, 'Public admin registration must be blocked');
  console.log('✔ Public admin registration blocked (400)');

  const SAMPLE_CERT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  // 2b. Missing certificate, invalid phone & invalid FSSAI number must be blocked
  const badPhone = await anonClient.req('POST', '/auth/register', {
    name: 'Bad Phone',
    email: `bad.phone.${stamp}@test.local`,
    password: 'Password@123',
    phone: '12345',
    role: 'donor',
    registrationNumber: '11223344556677',
    verificationDocumentUrl: SAMPLE_CERT,
  });
  assert.strictEqual(badPhone.status, 400, 'Invalid phone number must return 400');

  const badDonorFssai = await anonClient.req('POST', '/auth/register', {
    name: 'Bad FSSAI',
    email: `bad.fssai.${stamp}@test.local`,
    password: 'Password@123',
    phone: '9876543210',
    role: 'donor',
    registrationNumber: '12345',
    verificationDocumentUrl: SAMPLE_CERT,
  });
  assert.strictEqual(badDonorFssai.status, 400, 'Invalid FSSAI number must return 400');

  const missingCert = await anonClient.req('POST', '/auth/register', {
    name: 'No Cert NGO',
    email: `nocert.${stamp}@test.local`,
    password: 'Password@123',
    phone: '9876543210',
    role: 'ngo',
    registrationNumber: 'KA/2026/001122',
  });
  assert.strictEqual(missingCert.status, 400, 'Missing certificate upload must return 400');
  console.log('✔ Invalid phone, invalid FSSAI & missing certificate rejected (400)');

  // 3. Donor registers & creates donation
  const donorReg = await donorClient.req('POST', '/auth/register', {
    name: 'E2E Test Donor',
    email: `e2e.donor.${stamp}@test.local`,
    password: 'Password@123',
    phone: '9876543210',
    role: 'donor',
    organisationName: 'E2E Green Bistro',
    organisationType: 'restaurant',
    registrationNumber: '11223344556677',
    verificationDocumentUrl: SAMPLE_CERT,
    address: '100 Test Road, Indiranagar',
    area: 'Indiranagar',
    city: 'Bengaluru',
  });
  assert.strictEqual(donorReg.status, 201, `Donor register failed: ${JSON.stringify(donorReg.json)}`);

  // Expired deadline creation must fail
  const expiredCreate = await donorClient.req('POST', '/donations', {
    title: 'Expired Test Food',
    description: 'Should fail validation because deadline is in the past.',
    category: 'cooked_meals',
    quantity: 10,
    unit: 'meals',
    preparedAt: new Date(Date.now() - 3600000).toISOString(),
    bestBeforeAt: new Date(Date.now() - 1800000).toISOString(),
    collectionDeadline: new Date(Date.now() - 1800000).toISOString(),
    pickupAddress: '100 Test Road',
    foodSafetyDeclared: true,
  });
  assert.strictEqual(expiredCreate.status, 400, 'Expired donation creation must return 400');

  // Valid donation creation (without coordinates to verify missing-coord support too)
  const validDon = await donorClient.req('POST', '/donations', {
    title: 'E2E Vegetable Biryani Trays',
    description: 'Freshly prepared surplus biryani trays for automated end-to-end testing.',
    category: 'cooked_meals',
    quantity: 20,
    unit: 'meals',
    preparedAt: new Date(Date.now() - 30 * 60000).toISOString(),
    bestBeforeAt: new Date(Date.now() + 6 * 3600000).toISOString(),
    collectionDeadline: new Date(Date.now() + 4 * 3600000).toISOString(),
    pickupAddress: '100 Test Road, Service Gate, Indiranagar',
    area: 'Indiranagar',
    city: 'Bengaluru',
    dietaryTags: ['vegetarian'],
    allergens: ['dairy'],
    instructions: 'Ring bell at rear entrance.',
    foodSafetyDeclared: true,
  });
  assert.strictEqual(validDon.status, 201, `Create donation failed: ${JSON.stringify(validDon.json)}`);
  const donationId = validDon.json.data.id;
  console.log('✔ Donor registered, expired donation rejected, valid donation created');

  // 4. NGO registers (pending) -> blocked from requesting
  const ngoReg = await ngoClient.req('POST', '/auth/register', {
    name: 'E2E Test NGO',
    email: `e2e.ngo.${stamp}@test.local`,
    password: 'Password@123',
    phone: '9876543211',
    role: 'ngo',
    organisationName: 'E2E Compassion Trust',
    organisationType: 'ngo',
    registrationNumber: 'KA/2026/E2E001',
    verificationDocumentUrl: SAMPLE_CERT,
    address: '12 Shelter Lane, Fraser Town',
    city: 'Bengaluru',
  });
  assert.strictEqual(ngoReg.status, 201);
  const ngoUserId = ngoReg.json.data.user.id;
  assert.strictEqual(ngoReg.json.data.user.verificationStatus, 'pending');

  const blockedReq = await ngoClient.req('POST', `/donations/${donationId}/requests`, {
    requestedQuantity: 10,
    message: 'Should be blocked while pending',
  });
  assert.strictEqual(blockedReq.status, 403, 'Pending NGO must be blocked from requesting');
  console.log('✔ Pending NGO blocked from requesting donations (403)');

  // Also register a second NGO for concurrency/over-allocation test
  const ngo2Reg = await ngo2Client.req('POST', '/auth/register', {
    name: 'E2E Test NGO 2',
    email: `e2e.ngo2.${stamp}@test.local`,
    password: 'Password@123',
    phone: '9876543212',
    role: 'ngo',
    organisationName: 'E2E Hope Trust 2',
    organisationType: 'ngo',
    registrationNumber: 'KA/2026/E2E002',
    verificationDocumentUrl: SAMPLE_CERT,
    address: '14 Shelter Lane',
    city: 'Bengaluru',
  });
  const ngo2UserId = ngo2Reg.json.data.user.id;

  // 5. Volunteer registers (pending)
  const volReg = await volClient.req('POST', '/auth/register', {
    name: 'E2E Test Volunteer',
    email: `e2e.vol.${stamp}@test.local`,
    password: 'Password@123',
    phone: '9876543213',
    role: 'volunteer',
    registrationNumber: 'KA01-2026-009911',
    verificationDocumentUrl: SAMPLE_CERT,
    vehicleInfo: 'Test Scooter',
    serviceArea: 'Indiranagar',
  });
  assert.strictEqual(volReg.status, 201);
  const volUserId = volReg.json.data.user.id;

  // Non-admin cannot access admin metrics
  const ngoAdminTry = await ngoClient.req('GET', '/admin/metrics');
  assert.strictEqual(ngoAdminTry.status, 403, 'NGO must not access admin metrics');

  // 6. Admin logs in & approves NGO1, NGO2, and Volunteer
  const adminLogin = await adminClient.req('POST', '/auth/login', {
    email: 'admin@foodloop.demo',
    password: 'Password@123',
  });
  assert.strictEqual(adminLogin.status, 200, 'Admin login failed');

  assert.strictEqual((await adminClient.req('PATCH', `/admin/verifications/${ngoUserId}`, { decision: 'approve' })).status, 200);
  assert.strictEqual((await adminClient.req('PATCH', `/admin/verifications/${ngo2UserId}`, { decision: 'approve' })).status, 200);
  assert.strictEqual((await adminClient.req('PATCH', `/admin/verifications/${volUserId}`, { decision: 'approve' })).status, 200);
  console.log('✔ Admin approved NGO1, NGO2, and Volunteer');

  // 7. Over-allocation request must fail
  const overReq = await ngoClient.req('POST', `/donations/${donationId}/requests`, {
    requestedQuantity: 99,
    message: 'Too much',
  });
  assert.strictEqual(overReq.status, 400, 'Over-quantity request must fail');

  // Valid requests from NGO1 (15) and NGO2 (15) against 20 available
  const req1 = await ngoClient.req('POST', `/donations/${donationId}/requests`, {
    requestedQuantity: 15,
    message: 'Need 15 meals',
  });
  assert.strictEqual(req1.status, 201);
  const req1Id = req1.json.data.id;

  const req2 = await ngo2Client.req('POST', `/donations/${donationId}/requests`, {
    requestedQuantity: 15,
    message: 'Also need 15 meals',
  });
  assert.strictEqual(req2.status, 201);
  const req2Id = req2.json.data.id;

  // Duplicate pending request by NGO1 blocked
  const dupReq = await ngoClient.req('POST', `/donations/${donationId}/requests`, {
    requestedQuantity: 2,
    message: 'Duplicate',
  });
  assert.strictEqual(dupReq.status, 409, 'Duplicate pending request must be blocked');

  // 8. Donor accepts BOTH concurrently — only one must succeed! (remainingQuantity = 20)
  const [dec1, dec2] = await Promise.all([
    donorClient.req('PATCH', `/requests/${req1Id}/decision`, { decision: 'accept' }),
    donorClient.req('PATCH', `/requests/${req2Id}/decision`, { decision: 'accept' }),
  ]);
  const statuses = [dec1.status, dec2.status].sort();
  assert.deepStrictEqual(statuses, [200, 409], `Expected [200, 409] for concurrent accept, got ${statuses}`);
  const acceptedReqId = dec1.status === 200 ? req1Id : req2Id;
  console.log('✔ Atomic over-allocation prevention verified (concurrent accept returned [200, 409])');

  // 9. Donor assigns volunteer
  const assign = await donorClient.req('POST', `/requests/${acceptedReqId}/assign-volunteer`, {
    volunteerId: volUserId,
    pickupNotes: 'Call gate desk',
  });
  assert.strictEqual(assign.status, 200, `Assign failed: ${JSON.stringify(assign.json)}`);
  const pickupId = assign.json.data.id;

  // 10. Volunteer marks picked up
  const pickupUpdate = await volClient.req('PATCH', `/pickups/${pickupId}/status`, {
    status: 'picked_up',
    note: 'Collected safely',
  });
  assert.strictEqual(pickupUpdate.status, 200);
  console.log('✔ Volunteer assigned & marked picked_up');

  // 11. Invalid QR verification fails
  const badQr = await volClient.req('POST', '/handovers/verify', { code: 'FL-XXXX-0000' });
  assert.strictEqual(badQr.status, 400, 'Invalid QR code must fail');

  // 12. Generate QR token & verify (first time succeeds, second time rejected as already used!)
  const genToken = await donorClient.req('POST', `/handovers/${acceptedReqId}/token`);
  assert.strictEqual(genToken.status, 201);
  const { qrPayload, manualCode } = genToken.json.data;

  // Verify no PII in QR payload
  assert.strictEqual(qrPayload.includes('email'), false, 'QR payload must not contain email');
  assert.strictEqual(qrPayload.includes('phone'), false, 'QR payload must not contain phone');

  // Verify via QR payload
  const verifyOk = await volClient.req('POST', '/handovers/verify', {
    token: qrPayload,
    requestId: acceptedReqId,
  });
  assert.strictEqual(verifyOk.status, 200, `QR verify failed: ${JSON.stringify(verifyOk.json)}`);

  // Duplicate QR usage must be rejected (409)
  const verifyReuse = await volClient.req('POST', '/handovers/verify', {
    token: qrPayload,
    requestId: acceptedReqId,
  });
  assert.strictEqual(verifyReuse.status, 409, 'Reused QR token must be rejected');

  // Manual code for same used token must ALSO be rejected (409)
  const verifyManualReuse = await volClient.req('POST', '/handovers/verify', {
    code: manualCode,
    requestId: acceptedReqId,
  });
  assert.strictEqual(verifyManualReuse.status, 409, 'Reused manual code must be rejected');
  console.log('✔ QR handover generated (zero PII), verified once, and duplicate/manual reuse blocked (409)');

  // 13. Check notifications & admin audit logs
  const adminLogs = await adminClient.req('GET', '/admin/audit-logs?limit=20');
  assert.strictEqual(adminLogs.status, 200);
  assert.ok(adminLogs.json.data.some((l: any) => l.action === 'HANDOVER_VERIFIED'), 'Audit log missing HANDOVER_VERIFIED');
  console.log('✔ Audit trail recorded handover verification');

  // 14. Clean up test donation & test users directly via admin? Leave/mark done — summary message
  console.log('\n🎉 ALL END-TO-END WORKFLOW TESTS PASSED!');
  console.log(`   (Note: Test records created with timestamp ${stamp} and domain @test.local)`);
}

run().catch((err) => {
  console.error('✖ E2E Verification Failed:', err);
  process.exit(1);
});
