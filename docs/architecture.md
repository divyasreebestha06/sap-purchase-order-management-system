# Technical Architecture — SAP Purchase Order Approval & Management System

## 1. Architectural Overview

This solution implements a three-tier enterprise procurement approval architecture inspired by **SAP S/4HANA Materials Management (`MM-PUR`)** and the **ABAP RESTful Application Programming Model (RAP)**:

1. **Presentation Tier (`webapp/`):** Genuine **SAPUI5 (v1.120, SAP Horizon theme)** application structured using the MVC pattern, `sap.f.ShellBar`, `sap.f.DynamicPage` Worklist, `sap.uxap.ObjectPageLayout`, XML Fragments, custom `formatter.js`, and externalized `i18n` resource bundles.
2. **Application & OData V2 Service Tier (`server/`):** Zero-dependency Node.js HTTP server exposing `/sap/opu/odata/sap/Z_MM_PO_APPROVAL_SRV/` with full OData V2 EDMX `$metadata`, CSRF token handshake, `$filter`, `$orderby`, `$expand`, `$inlinecount`, `$top`/`$skip`, CRUD operations, and Function Imports (`SubmitPO`, `ApprovePO`, `RejectPO`).
3. **S/4HANA ABAP RAP Reference Tier (`abap/`):** Production-aligned ABAP Dictionary tables (`zpo_header`, `zpo_item`, `zpo_audit_log`), Interface & Consumption CDS View Entities, Metadata Extensions (`@UI.*` annotations), Managed Draft-Enabled Behavior Definitions, ABAP Behavior Pool (`ZBP_I_PURCHASEORDER`), Service Definition, and ABAP Unit tests (`ZCL_PO_APPROVAL_TEST`).

## 2. Purchase Order State Machine

```text
  [Create Draft] ──► (D: Draft) ──► SubmitPO() ──► (P: Pending Approval)
                         ▲                                │        │
                         │                                │        │
                 Edit & Resubmit                ApprovePO()    RejectPO()
                         │                                │        │
                         └────── (R: Rejected) ◄──────────┘        ▼
                                                            (A: Approved) [Immutable]
```

## 3. Role-Based Access Control (RBAC) & Segregation of Duties (SoD)

| Action / Capability | Employee (`BUYER_DIVYA`) | Approver (`MGR_ROHAN`) |
| :--- | :--- | :--- |
| View Worklist, Filter & Inspect Detail | Allowed | Allowed |
| Create / Edit / Delete Draft or Rejected PO | Allowed | Disabled in UI (`409` if Pending) |
| Submit PO for Approval (`SubmitPO`) | Allowed (`D`/`R` → `P`) | Disabled in UI |
| Approve PO (`ApprovePO`) | **Blocked (`403 PO_RBAC_DENIED`)** | Allowed (`P` → `A`, if `Ernam != User`) |
| Reject PO (`RejectPO` with ≥10-char reason) | **Blocked (`403 PO_RBAC_DENIED`)** | Allowed (`P` → `R`) |
| Self-Approval of Own PO | **Blocked** | **Blocked (`403 PO_SOD_VIOLATION`)** |
