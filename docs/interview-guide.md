# Interview & Resume Preparation Guide

## Resume Bullet Points (ATS-Friendly)

1. **Designed and built an enterprise SAP Purchase Order Approval & Management System** using **SAPUI5 (SAP Horizon)**, **OData V2**, and **Node.js**, featuring dynamic KPI dashboards, multi-line-item (`EKPO`) order creation, OData query filtering (`$filter`, `$orderby`, `$expand`), and full approval audit trails.
2. **Engineered role-based workflow governance and business validation rules** enforcing **Employee (Buyer)** vs. **Approver (Manager)** permissions, Segregation of Duties (preventing self-approval), mandatory rejection reasoning, and immutable approved-order locking across both frontend UI and OData service layers.
3. **Authored S/4HANA ABAP RAP and CDS reference artifacts** (`ZI_PurchaseOrder`, `ZC_PurchaseOrderTP`, Managed Behavior Definitions, `ZBP_I_PURCHASEORDER` EML handlers, and `ZCL_PO_APPROVAL_TEST` ABAP Unit tests) alongside automated Node.js API and Selenium E2E browser test suites.

## Two-Minute Interview Pitch

> "I built the **SAP Purchase Order Approval & Management System** to model how enterprise procurement approvals work in SAP S/4HANA using SAPUI5 and OData.
>
> On the frontend, I developed a responsive **SAPUI5 Fiori application** with the Horizon theme. It includes a DynamicPage worklist with live KPI counters, search and multi-criteria filtering, and an ObjectPage detail view displaying header metadata, supplier master details, `EKPO`-style line items, and a chronological approval audit log.
>
> Because I didn't have a live SAP S/4HANA server on my local machine, I built two things to keep it both runnable and architecturally authentic: first, an executable **OData V2 backend simulator in Node.js**—plus a standalone **SAPUI5 MockServer mode**—that implements `$metadata`, `$expand`, `$filter`, CSRF token handling, and OData Function Imports (`SubmitPO`, `ApprovePO`, `RejectPO`). Second, I authored the corresponding **ABAP RAP and CDS View reference implementation**—covering DDIC tables, CDS view entities, UI annotations, behavior definitions with EML validation logic, and ABAP Unit tests.
>
> A key engineering highlight is workflow governance: the app supports switching between **Employee (Buyer)** and **Approver (Manager)** roles. Employees can create multi-item drafts and submit or revise rejected POs, while only Approvers can approve or reject pending orders—with backend enforcement of Segregation of Duties so a creator can never self-approve, and approved orders become immutable. Finally, I validated everything with automated HTTP OData tests and headless Chrome Selenium E2E tests."

## Key Technical Interview Questions & Answers

1. **Q: How does SAPUI5 communicate with an SAP backend, and what OData features did you use?**
   **A:** SAPUI5 binds UI controls to an `sap.ui.model.odata.v2.ODataModel`. My application consumes `/sap/opu/odata/sap/Z_MM_PO_APPROVAL_SRV/`, loading `$metadata` EDMX definitions, reading entity sets with `$filter`, `$orderby`, `$inlinecount=allpages`, and `$expand=ToItems,ToHistory,ToSupplier`, performing deep inserts (`POST /PurchaseOrderSet` with nested `ToItems`), and triggering state transitions via OData Function Imports (`SubmitPO`, `ApprovePO`, `RejectPO`) with `X-CSRF-Token` validation.

2. **Q: How do CDS Views and ABAP RAP relate to classic SAP tables like `EKKO` and `EKPO`?**
   **A:** Classic ERP stores PO headers in `EKKO` and items in `EKPO`. In modern S/4HANA ABAP RAP, we model Interface CDS View Entities (`ZI_PurchaseOrder` with `composition [0..*] of ZI_PurchaseOrderItem`), project them via `ZC_PurchaseOrderTP` with `@UI` metadata extensions, define transactional rules (actions, validations, determinations, draft handling) in a Behavior Definition (`.bdef`), implement them in a Behavior Pool class using EML (`READ ENTITIES` / `MODIFY ENTITIES`), and expose them via a Service Definition and Service Binding.

3. **Q: How did you enforce Role-Based Access Control and Segregation of Duties?**
   **A:** In the UI, the `session` JSONModel controls button visibility/enablement based on the active role (`Employee` vs. `Approver`). Critically, security is never frontend-only: `Component.js` sends `X-SAP-Role` and `X-SAP-User` headers, and the backend (`poWorkflowService.js`) rejects unauthorized actions with HTTP `403 PO_RBAC_DENIED` and blocks self-approval (`po.Ernam === userId`) with `403 PO_SOD_VIOLATION`—mirroring `AUTHORITY-CHECK OBJECT 'M_BEST_WRK'` in my ABAP behavior pool.

4. **Q: What is the difference between `sap.ui.core.util.MockServer` and your Node.js OData server?**
   **A:** `sap.ui.core.util.MockServer` runs purely inside the browser using `metadata.xml` and static JSON files (`mockServer.html`), ideal for offline UI prototyping. The Node.js OData server (`server/server.js`) provides real HTTP endpoints, multi-step state persistence, strict server-side validation, RBAC/SoD enforcement, and full automated API/E2E testability.

5. **Q: What are the limitations of your local setup compared to a live SAP S/4HANA system?**
   **A:** Because no SAP ABAP Application Server or S/4HANA tenant was available locally, the ABAP/CDS/RAP files in `abap/` are reference implementations not compiled against a live SAP DDIC, and authentication uses a simulated role switcher rather than SAP IAS/XSUAA SSO or SAP Gateway `PFCG` roles.
