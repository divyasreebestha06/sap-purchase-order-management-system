"use strict";

const { createSeedData } = require("./data/seedData");

const STATUS_LABELS = {
  D: "Draft",
  P: "Pending Approval",
  A: "Approved",
  R: "Rejected"
};

const VALID_PRIORITIES = new Set(["High", "Medium", "Low"]);
const VALID_CURRENCIES = new Set(["INR", "USD", "EUR", "GBP"]);

class ODataBusinessError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

class POWorkflowService {
  constructor() {
    this.reset();
  }

  reset() {
    const seed = createSeedData();
    this.suppliers = seed.suppliers;
    this.purchaseOrders = seed.purchaseOrders;
    this.items = seed.items;
    this.history = seed.history;
    this.nextPoNumber = 4500001008;
    this.nextLogSeq = 17;
  }

  _nowIso() {
    return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  }

  _todayDate() {
    return new Date().toISOString().slice(0, 10);
  }

  _addAuditLog(ebeln, action, actorId, actorRole, comments) {
    const seq = String(this.nextLogSeq++).padStart(4, "0");
    const entry = {
      LogId: `LOG-${seq}`,
      Ebeln: ebeln,
      Action: action,
      ActorId: actorId,
      ActorRole: actorRole,
      Comments: comments || "",
      Timestamp: this._nowIso()
    };
    this.history.unshift(entry);
    return entry;
  }

  _findPO(ebeln) {
    return this.purchaseOrders.find((po) => po.Ebeln === ebeln);
  }

  _findSupplier(lifnr) {
    return this.suppliers.find((sup) => sup.Lifnr === lifnr);
  }

  _recalculateTotal(ebeln) {
    const poItems = this.items.filter((item) => item.Ebeln === ebeln);
    const total = poItems.reduce((sum, item) => sum + Number(item.Netwr || 0), 0);
    return total.toFixed(2);
  }

  _validateHeaderPayload(payload, isUpdate = false) {
    if (!payload || typeof payload !== "object") {
      throw new ODataBusinessError(400, "PO_INVALID_PAYLOAD", "Request payload is required.");
    }

    const requiredFields = ["Bukrs", "Ekorg", "Ekgrp", "Lifnr", "ShortDesc", "Waers", "Eindt"];
    for (const field of requiredFields) {
      if (!isUpdate || payload[field] !== undefined) {
        if (!payload[field] || String(payload[field]).trim() === "") {
          throw new ODataBusinessError(400, "PO_MISSING_FIELD", `Field '${field}' is mandatory.`);
        }
      }
    }

    if (payload.Lifnr !== undefined && !this._findSupplier(payload.Lifnr)) {
      throw new ODataBusinessError(400, "PO_UNKNOWN_VENDOR", `Supplier '${payload.Lifnr}' does not exist in LFA1 master.`);
    }

    if (payload.Waers !== undefined && !VALID_CURRENCIES.has(payload.Waers)) {
      throw new ODataBusinessError(400, "PO_INVALID_CURRENCY", `Unsupported currency '${payload.Waers}'.`);
    }

    if (payload.Priority !== undefined && !VALID_PRIORITIES.has(payload.Priority)) {
      throw new ODataBusinessError(400, "PO_INVALID_PRIORITY", `Priority must be High, Medium, or Low.`);
    }

    if (payload.Eindt !== undefined) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(payload.Eindt)) {
        throw new ODataBusinessError(400, "PO_INVALID_DATE", "Delivery date (Eindt) must follow YYYY-MM-DD format.");
      }
      const bedat = payload.Bedat || this._todayDate();
      if (payload.Eindt < bedat) {
        throw new ODataBusinessError(400, "PO_PAST_DELIVERY_DATE", "Delivery date cannot be earlier than document date.");
      }
    }
  }

  _validateItemsArray(itemsList) {
    if (!Array.isArray(itemsList) || itemsList.length === 0) {
      throw new ODataBusinessError(400, "PO_NO_ITEMS", "At least one Purchase Order line item is required.");
    }

    return itemsList.map((raw, idx) => {
      const txz01 = String(raw.Txz01 || "").trim();
      const matnr = String(raw.Matnr || "").trim() || `MAT-GEN-${idx + 1}`;
      const meins = String(raw.Meins || "EA").trim().toUpperCase();
      const werks = String(raw.Werks || "1000").trim();
      const lgort = String(raw.Lgort || "0001").trim();
      const menge = Number(raw.Menge);
      const netpr = Number(raw.Netpr);

      if (!txz01) {
        throw new ODataBusinessError(400, "PO_ITEM_TEXT_REQUIRED", `Item ${idx + 1}: Short description (Txz01) is required.`);
      }
      if (!Number.isFinite(menge) || menge <= 0) {
        throw new ODataBusinessError(400, "PO_ITEM_INVALID_QTY", `Item ${idx + 1}: Quantity must be greater than zero.`);
      }
      if (!Number.isFinite(netpr) || netpr <= 0) {
        throw new ODataBusinessError(400, "PO_ITEM_INVALID_PRICE", `Item ${idx + 1}: Net price must be greater than zero.`);
      }

      const lineTotal = menge * netpr;
      return {
        Ebelp: raw.Ebelp || String((idx + 1) * 10).padStart(5, "0"),
        Matnr: matnr,
        Txz01: txz01,
        Menge: menge.toFixed(3),
        Meins: meins,
        Netpr: netpr.toFixed(2),
        Netwr: lineTotal.toFixed(2),
        Werks: werks,
        Lgort: lgort
      };
    });
  }

  _requireUserContext(userContext = {}) {
    const role = userContext.role === "Approver" ? "Approver" : "Employee";
    const userId = userContext.userId || (role === "Approver" ? "MGR_ROHAN" : "BUYER_DIVYA");
    return { role, userId };
  }

  createPO(payload, userContext) {
    const { role, userId } = this._requireUserContext(userContext);
    this._validateHeaderPayload(payload, false);

    // Support deep-insert via ToItems (SAP OData V2 standard)
    const rawItems = Array.isArray(payload.ToItems)
      ? payload.ToItems
      : Array.isArray(payload.ToItems?.results)
        ? payload.ToItems.results
        : [];

    const validatedItems = this._validateItemsArray(rawItems);
    const ebeln = String(this.nextPoNumber++);
    const supplier = this._findSupplier(payload.Lifnr);
    const submitImmediately = payload.Status === "P";
    const status = submitImmediately ? "P" : "D";
    const now = this._nowIso();

    const normalizedItems = validatedItems.map((it) => ({ Ebeln: ebeln, ...it }));
    const totalNet = normalizedItems.reduce((acc, it) => acc + Number(it.Netwr), 0).toFixed(2);

    const newPO = {
      Ebeln: ebeln,
      Bukrs: String(payload.Bukrs).trim(),
      Ekorg: String(payload.Ekorg).trim(),
      Ekgrp: String(payload.Ekgrp).trim(),
      Lifnr: supplier.Lifnr,
      VendorName: supplier.Name1,
      ShortDesc: String(payload.ShortDesc).trim(),
      Status: status,
      StatusText: STATUS_LABELS[status],
      Priority: payload.Priority || "Medium",
      Netwr: totalNet,
      Waers: payload.Waers,
      Bedat: payload.Bedat || this._todayDate(),
      Eindt: payload.Eindt,
      Ernam: userId,
      ApproverId: "",
      ApprovalComment: payload.ApprovalComment
        ? String(payload.ApprovalComment).trim()
        : submitImmediately
          ? "Submitted for approval upon creation."
          : "Saved as draft.",
      CostCenter: String(payload.CostCenter || "CC-GEN-100").trim(),
      CreatedAt: now,
      UpdatedAt: now
    };

    this.purchaseOrders.unshift(newPO);
    this.items.push(...normalizedItems);
    this._addAuditLog(ebeln, "CREATED", userId, role, `Created Purchase Order (${normalizedItems.length} line items).`);

    if (submitImmediately) {
      this._addAuditLog(ebeln, "SUBMITTED", userId, role, newPO.ApprovalComment);
    }

    return newPO;
  }

  updatePO(ebeln, payload, userContext) {
    const { role, userId } = this._requireUserContext(userContext);
    const existing = this._findPO(ebeln);
    if (!existing) {
      throw new ODataBusinessError(404, "PO_NOT_FOUND", `Purchase Order '${ebeln}' not found.`);
    }

    if (existing.Status === "A") {
      throw new ODataBusinessError(409, "PO_IMMUTABLE_APPROVED", "Approved Purchase Orders cannot be modified.");
    }

    if (existing.Status === "P" && role !== "Approver") {
      throw new ODataBusinessError(409, "PO_LOCKED_PENDING", "Pending Purchase Orders cannot be edited by Employee until returned/rejected.");
    }

    this._validateHeaderPayload(payload, true);

    const editableFields = ["Bukrs", "Ekorg", "Ekgrp", "Lifnr", "ShortDesc", "Priority", "Waers", "Eindt", "CostCenter", "ApprovalComment"];
    for (const field of editableFields) {
      if (payload[field] !== undefined) {
        existing[field] = String(payload[field]).trim();
      }
    }

    if (payload.Lifnr) {
      existing.VendorName = this._findSupplier(payload.Lifnr).Name1;
    }

    const rawItems = Array.isArray(payload.ToItems)
      ? payload.ToItems
      : Array.isArray(payload.ToItems?.results)
        ? payload.ToItems.results
        : null;

    if (rawItems !== null) {
      const validatedItems = this._validateItemsArray(rawItems);
      this.items = this.items.filter((it) => it.Ebeln !== ebeln);
      this.items.push(...validatedItems.map((it) => ({ Ebeln: ebeln, ...it })));
      existing.Netwr = this._recalculateTotal(ebeln);
    }

    existing.UpdatedAt = this._nowIso();
    this._addAuditLog(ebeln, "UPDATED", userId, role, "Purchase Order details updated.");
    return existing;
  }

  deletePO(ebeln, userContext) {
    const { role } = this._requireUserContext(userContext);
    const existing = this._findPO(ebeln);
    if (!existing) {
      throw new ODataBusinessError(404, "PO_NOT_FOUND", `Purchase Order '${ebeln}' not found.`);
    }
    if (existing.Status !== "D" && existing.Status !== "R") {
      throw new ODataBusinessError(409, "PO_DELETE_FORBIDDEN", "Only Draft or Rejected Purchase Orders can be deleted.");
    }
    if (role !== "Employee" && role !== "Approver") {
      throw new ODataBusinessError(403, "PO_FORBIDDEN", "Unauthorized role.");
    }

    this.purchaseOrders = this.purchaseOrders.filter((po) => po.Ebeln !== ebeln);
    this.items = this.items.filter((it) => it.Ebeln !== ebeln);
    this.history = this.history.filter((log) => log.Ebeln !== ebeln);
  }

  submitPO(ebeln, comment, userContext) {
    const { role, userId } = this._requireUserContext(userContext);
    const po = this._findPO(ebeln);
    if (!po) {
      throw new ODataBusinessError(404, "PO_NOT_FOUND", `Purchase Order '${ebeln}' not found.`);
    }
    if (po.Status !== "D" && po.Status !== "R") {
      throw new ODataBusinessError(409, "PO_INVALID_TRANSITION", `Cannot submit PO in status '${po.StatusText}'. Only Draft or Rejected POs can be submitted.`);
    }

    const poItems = this.items.filter((it) => it.Ebeln === ebeln);
    if (poItems.length === 0) {
      throw new ODataBusinessError(400, "PO_NO_ITEMS", "Cannot submit a Purchase Order without line items.");
    }

    po.Netwr = this._recalculateTotal(ebeln);
    if (Number(po.Netwr) <= 0) {
      throw new ODataBusinessError(400, "PO_ZERO_VALUE", "Purchase Order total value must be greater than zero.");
    }

    po.Status = "P";
    po.StatusText = STATUS_LABELS.P;
    po.ApproverId = "";
    po.ApprovalComment = (comment && String(comment).trim()) || "Submitted for management approval.";
    po.UpdatedAt = this._nowIso();

    this._addAuditLog(ebeln, "SUBMITTED", userId, role, po.ApprovalComment);
    return po;
  }

  approvePO(ebeln, comment, userContext) {
    const { role, userId } = this._requireUserContext(userContext);
    if (role !== "Approver") {
      throw new ODataBusinessError(403, "PO_RBAC_DENIED", "Access Denied: Only an Approver (Procurement Manager) can approve Purchase Orders.");
    }

    const po = this._findPO(ebeln);
    if (!po) {
      throw new ODataBusinessError(404, "PO_NOT_FOUND", `Purchase Order '${ebeln}' not found.`);
    }
    if (po.Status !== "P") {
      throw new ODataBusinessError(409, "PO_INVALID_TRANSITION", `Purchase Order '${ebeln}' is '${po.StatusText}'. Only Pending Approval POs can be approved.`);
    }

    // Segregation of Duties (SoD) check mirroring SAP GRC / release strategy best practices
    if (po.Ernam === userId) {
      throw new ODataBusinessError(403, "PO_SOD_VIOLATION", `Segregation of Duties violation: Creator '${po.Ernam}' cannot self-approve Purchase Order '${ebeln}'.`);
    }

    po.Status = "A";
    po.StatusText = STATUS_LABELS.A;
    po.ApproverId = userId;
    po.ApprovalComment = (comment && String(comment).trim()) || "Approved for procurement release.";
    po.UpdatedAt = this._nowIso();

    this._addAuditLog(ebeln, "APPROVED", userId, role, po.ApprovalComment);
    return po;
  }

  rejectPO(ebeln, reason, userContext) {
    const { role, userId } = this._requireUserContext(userContext);
    if (role !== "Approver") {
      throw new ODataBusinessError(403, "PO_RBAC_DENIED", "Access Denied: Only an Approver (Procurement Manager) can reject Purchase Orders.");
    }

    const po = this._findPO(ebeln);
    if (!po) {
      throw new ODataBusinessError(404, "PO_NOT_FOUND", `Purchase Order '${ebeln}' not found.`);
    }
    if (po.Status !== "P") {
      throw new ODataBusinessError(409, "PO_INVALID_TRANSITION", `Purchase Order '${ebeln}' is '${po.StatusText}'. Only Pending Approval POs can be rejected.`);
    }

    const cleanReason = String(reason || "").trim();
    if (cleanReason.length < 10) {
      throw new ODataBusinessError(400, "PO_REJECTION_REASON_REQUIRED", "A detailed rejection reason (at least 10 characters) is mandatory.");
    }

    po.Status = "R";
    po.StatusText = STATUS_LABELS.R;
    po.ApproverId = userId;
    po.ApprovalComment = cleanReason;
    po.UpdatedAt = this._nowIso();

    this._addAuditLog(ebeln, "REJECTED", userId, role, cleanReason);
    return po;
  }
}

module.exports = { POWorkflowService, ODataBusinessError, STATUS_LABELS };
