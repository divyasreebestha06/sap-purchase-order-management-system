"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createAppServer, SERVICE_PREFIX } = require("../server/server");

let server;
let baseUrl;
let serviceUrl;

test.before(async () => {
  const app = createAppServer();
  server = app.server;
  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      serviceUrl = `${baseUrl}${SERVICE_PREFIX}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

async function odataRequest(path, { method = "GET", body, role = "Approver", user } = {}) {
  const headers = {
    "Accept": "application/json",
    "X-SAP-Role": role
  };
  if (user) headers["X-SAP-User"] = user;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${serviceUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let json = null;
  if (text && res.headers.get("content-type")?.includes("application/json")) {
    json = JSON.parse(text);
  }
  return { status: res.status, headers: res.headers, text, json };
}

test("1. Serves valid OData V2 $metadata XML and CSRF token", async () => {
  const res = await fetch(`${serviceUrl}/$metadata`, {
    headers: { "X-CSRF-Token": "Fetch" }
  });
  assert.equal(res.status, 200);
  assert.ok(res.headers.get("x-csrf-token"));
  const xml = await res.text();
  assert.match(xml, /EntitySet Name="PurchaseOrderSet"/);
  assert.match(xml, /FunctionImport Name="ApprovePO"/);
  assert.match(xml, /FunctionImport Name="RejectPO"/);
});

test("2. Lists PurchaseOrders with $filter, $orderby, $expand, and $inlinecount", async () => {
  const res = await odataRequest(
    "/PurchaseOrderSet?$filter=Status eq 'P'&$orderby=Netwr desc&$expand=ToItems,ToHistory&$inlinecount=allpages"
  );
  assert.equal(res.status, 200);
  const results = res.json.d.results;
  assert.equal(results.length, 3);
  assert.equal(res.json.d.__count, "3");
  assert.ok(Array.isArray(results[0].ToItems.results));
  assert.ok(results[0].ToItems.results.length >= 1);
  assert.ok(Array.isArray(results[0].ToHistory.results));
});

test("3. Enforces validation rules on PurchaseOrder creation", async () => {
  // Missing items
  const noItems = await odataRequest("/PurchaseOrderSet", {
    method: "POST",
    role: "Employee",
    body: {
      Bukrs: "1000",
      Ekorg: "1000",
      Ekgrp: "001",
      Lifnr: "0000100001",
      ShortDesc: "Invalid Empty PO",
      Waers: "INR",
      Eindt: "2027-01-15",
      ToItems: []
    }
  });
  assert.equal(noItems.status, 400);
  assert.equal(noItems.json.error.code, "PO_NO_ITEMS");

  // Past delivery date
  const pastDate = await odataRequest("/PurchaseOrderSet", {
    method: "POST",
    role: "Employee",
    body: {
      Bukrs: "1000",
      Ekorg: "1000",
      Ekgrp: "001",
      Lifnr: "0000100001",
      ShortDesc: "Past Date PO",
      Waers: "INR",
      Bedat: "2026-12-18",
      Eindt: "2026-12-01",
      ToItems: [{ Txz01: "Server", Menge: "1", Meins: "EA", Netpr: "5000", Werks: "1000" }]
    }
  });
  assert.equal(pastDate.status, 400);
  assert.equal(pastDate.json.error.code, "PO_PAST_DELIVERY_DATE");
});

test("4. Enforces RBAC and Segregation of Duties on Approve/Reject", async () => {
  // Employee cannot approve
  const empApprove = await odataRequest("/ApprovePO?Ebeln='4500001001'&Comment='Trying'", {
    method: "POST",
    role: "Employee",
    user: "BUYER_DIVYA"
  });
  assert.equal(empApprove.status, 403);
  assert.equal(empApprove.json.error.code, "PO_RBAC_DENIED");

  // Creator cannot self-approve even if role is Approver (SoD)
  const selfApprove = await odataRequest("/ApprovePO?Ebeln='4500001001'&Comment='Self'", {
    method: "POST",
    role: "Approver",
    user: "BUYER_DIVYA"
  });
  assert.equal(selfApprove.status, 403);
  assert.equal(selfApprove.json.error.code, "PO_SOD_VIOLATION");

  // Rejection requires >= 10 chars
  const shortReject = await odataRequest("/RejectPO?Ebeln='4500001001'&Reason='bad'", {
    method: "POST",
    role: "Approver",
    user: "MGR_ROHAN"
  });
  assert.equal(shortReject.status, 400);
  assert.equal(shortReject.json.error.code, "PO_REJECTION_REASON_REQUIRED");
});

test("5. Full lifecycle: Create Draft -> Submit -> Reject -> Edit -> Resubmit -> Approve", async () => {
  // Create Draft as Employee
  const createRes = await odataRequest("/PurchaseOrderSet", {
    method: "POST",
    role: "Employee",
    user: "BUYER_DIVYA",
    body: {
      Bukrs: "1000",
      Ekorg: "1000",
      Ekgrp: "001",
      Lifnr: "0000100003",
      ShortDesc: "Cloud Backup Storage Expansion",
      Priority: "High",
      Waers: "INR",
      Eindt: "2027-01-20",
      Status: "D",
      ToItems: [
        { Matnr: "MAT-STG-10", Txz01: "Enterprise NVMe Storage Array", Menge: "2", Meins: "EA", Netpr: "75000", Werks: "1000" }
      ]
    }
  });
  assert.equal(createRes.status, 201);
  const ebeln = createRes.json.d.Ebeln;
  assert.equal(createRes.json.d.Status, "D");
  assert.equal(createRes.json.d.Netwr, "150000.00");

  // Submit for Approval (D -> P)
  const submitRes = await odataRequest(`/SubmitPO?Ebeln='${ebeln}'&Comment='Ready for review'`, {
    method: "POST",
    role: "Employee",
    user: "BUYER_DIVYA"
  });
  assert.equal(submitRes.status, 200);
  assert.equal(submitRes.json.d.Status, "P");

  // Reject by Approver (P -> R)
  const rejectRes = await odataRequest(`/RejectPO?Ebeln='${ebeln}'&Reason='Reduce quantity from 2 units to 1 unit per budget.'`, {
    method: "POST",
    role: "Approver",
    user: "MGR_ROHAN"
  });
  assert.equal(rejectRes.status, 200);
  assert.equal(rejectRes.json.d.Status, "R");

  // Employee updates rejected PO (qty 2 -> 1)
  const updateRes = await odataRequest(`/PurchaseOrderSet('${ebeln}')`, {
    method: "MERGE",
    role: "Employee",
    user: "BUYER_DIVYA",
    body: {
      ToItems: [
        { Matnr: "MAT-STG-10", Txz01: "Enterprise NVMe Storage Array", Menge: "1", Meins: "EA", Netpr: "75000", Werks: "1000" }
      ]
    }
  });
  assert.equal(updateRes.status, 204);

  // Resubmit (R -> P)
  const resubmitRes = await odataRequest(`/SubmitPO?Ebeln='${ebeln}'&Comment='Updated to 1 unit as requested.'`, {
    method: "POST",
    role: "Employee",
    user: "BUYER_DIVYA"
  });
  assert.equal(resubmitRes.status, 200);
  assert.equal(resubmitRes.json.d.Netwr, "75000.00");

  // Approve (P -> A)
  const approveRes = await odataRequest(`/ApprovePO?Ebeln='${ebeln}'&Comment='Approved after revision.'`, {
    method: "POST",
    role: "Approver",
    user: "MGR_ROHAN"
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.json.d.Status, "A");

  // Verify Approved PO is immutable
  const lockCheck = await odataRequest(`/PurchaseOrderSet('${ebeln}')`, {
    method: "MERGE",
    role: "Employee",
    user: "BUYER_DIVYA",
    body: { ShortDesc: "Tamper attempt" }
  });
  assert.equal(lockCheck.status, 409);
  assert.equal(lockCheck.json.error.code, "PO_IMMUTABLE_APPROVED");

  // Verify audit trail has 5 entries (CREATED, SUBMITTED, REJECTED, UPDATED, SUBMITTED, APPROVED = 6)
  const histRes = await odataRequest(`/PurchaseOrderSet('${ebeln}')/ToHistory`);
  assert.equal(histRes.status, 200);
  assert.equal(histRes.json.d.results.length, 6);
});
