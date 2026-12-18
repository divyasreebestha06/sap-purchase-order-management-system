# SAP Purchase Order Approval & Management System

![SAPUI5](https://img.shields.io/badge/SAPUI5-1.120%20Horizon-0a6ed1?style=flat-square&logo=sap)
![OData V2](https://img.shields.io/badge/OData-V2%20Service-107e3e?style=flat-square)
![ABAP RAP](https://img.shields.io/badge/ABAP%20RAP-CDS%20Reference-354a5f?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js)
![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

An enterprise-grade **SAP Purchase Order Approval & Management System** modeled after **SAP S/4HANA Materials Management (`MM-PUR`)** and **SAP Fiori Elements / SAPUI5** standards. Built with a responsive **SAPUI5 (SAP Horizon)** frontend, a runnable **OData V2 backend simulator (`Z_MM_PO_APPROVAL_SRV`)** with client-side `sap.ui.core.util.MockServer` support, and a full **S/4HANA ABAP RAP & CDS View reference implementation**.

---

## System Architecture

![System Architecture](docs/architecture-diagram.svg)

See [docs/architecture.md](docs/architecture.md) for the complete state machine, OData endpoint specifications, and RBAC matrix.

---

## Key Features

- **SAP Fiori Horizon Worklist & KPI Dashboard:** Live summary tiles for Total Orders, Pending Approval, Approved Orders, Rejected Orders, and INR-equivalent Pending Value, paired with `IconTabBar` status tabs.
- **Search, Multi-Criteria Filtering & Sorting:** Instant search across PO Number (`EBELN`), Vendor Name (`NAME1`), Description, and Creator (`ERNAM`), plus Company Code (`1000`, `2000`), Priority (`High`, `Medium`, `Low`), and value/date sorting.
- **Object Page (`sap.uxap.ObjectPageLayout`) Detail View:** Displays PO header KPIs, Supplier master attributes (`LFA1`), multi-line-item breakdown (`EKPO`), and a chronological **Approval Workflow Audit Trail**.
- **Purchase Order Creation & Editing:** Modal workbench (`CreateEditPODialog`) with dynamic line-item rows, automatic line/header net value (`NETWR`) calculation, and strict client + server validations (mandatory fields, positive quantity/price, delivery date check).
- **Approval & Rejection Workflow Governance:**
  - Role Switcher (`Employee (Buyer)` vs. `Approver (Manager)`) propagating `X-SAP-Role` and `X-SAP-User` headers.
  - **RBAC Enforcement:** Employees cannot invoke `ApprovePO` or `RejectPO` (`403 PO_RBAC_DENIED`).
  - **Segregation of Duties (SoD):** Creators cannot self-approve their own Purchase Orders (`403 PO_SOD_VIOLATION`).
  - **Mandatory Rejection Reason:** Rejections require a clear explanation of at least 10 characters.
  - **Immutable Approved Orders:** Approved POs cannot be modified or deleted (`409 PO_IMMUTABLE_APPROVED`).
- **Dual Execution Modes:**
  1. **Full OData V2 Server Mode (`index.html`):** Powered by `server/server.js` with persistent in-session state, OData `$filter`, `$orderby`, `$expand`, `$inlinecount`, `$top`/`$skip`, and Function Imports (`SubmitPO`, `ApprovePO`, `RejectPO`).
  2. **Standalone Browser MockServer Mode (`mockServer.html`):** Powered purely by `sap.ui.core.util.MockServer` and `webapp/localService/metadata.xml`.
- **S/4HANA ABAP RAP & CDS Reference Artifacts (`abap/`):** DDIC tables (`zpo_header`, `zpo_item`, `zpo_audit_log`), Interface & Consumption CDS Views (`ZI_PurchaseOrder`, `ZC_PurchaseOrderTP`), Metadata Extensions, Managed Draft Behavior Definitions, Behavior Pool (`ZBP_I_PURCHASEORDER`), Service Definition, and ABAP Unit tests (`ZCL_PO_APPROVAL_TEST`).

---

## Application Screenshots

### 1. Fiori Worklist & KPI Dashboard (Approver View)
![Worklist Approver Dashboard](docs/screenshots/01-worklist-approver-dashboard.png)

### 2. Purchase Order Object Page (Line Items & Audit Trail)
![PO Detail Object Page](docs/screenshots/02-po-detail-object-page.png)

### 3. Workflow Rejection Dialog with Validation
![Reject Workflow Dialog](docs/screenshots/03-reject-workflow-dialog.png)

### 4. Create Purchase Order Workbench (Employee Role)
![Create PO Dialog](docs/screenshots/04-create-po-dialog-employee.png)

### 5. Newly Submitted PO in Employee Worklist
![Employee Created PO](docs/screenshots/05-worklist-employee-created-po.png)

---

## Project Structure

```text
sap-purchase-order-management-system/
├── server/                        # Executable Node.js OData V2 Backend Simulator
│   ├── server.js                  # HTTP server + OData V2 router & static hosting
│   ├── odataEngine.js             # $filter, $orderby, $select, $expand & JSON envelope
│   ├── poWorkflowService.js       # State machine, validations, RBAC & SoD checks
│   └── data/seedData.js           # Enterprise EKKO/EKPO/LFA1/Audit seed dataset
├── webapp/                        # Genuine SAPUI5 Fiori Application
│   ├── index.html                 # Main entry (connects to Node OData V2 server)
│   ├── mockServer.html            # Standalone sap.ui.core.util.MockServer entry
│   ├── manifest.json              # App descriptor, OData V2 model & routing
│   ├── Component.js               # Session role management & OData headers
│   ├── controller/                # BaseController, App, Worklist, Detail
│   ├── view/                      # XML Views & CreateEdit/Decision Dialog fragments
│   ├── model/                     # Formatters & device/session JSON models
│   ├── i18n/                      # Externalized labels
│   └── localService/              # EDMX metadata.xml, mockserver.js & mockdata/*.json
├── abap/                          # Reference SAP S/4HANA ABAP RAP & CDS Artifacts
│   ├── ddic/                      # Transparent table definitions (zpo_header, zpo_item, zpo_audit_log)
│   ├── cds/                       # CDS View Entities & @UI Metadata Extensions
│   ├── rap/                       # Behavior Definitions (.bdef) & Behavior Pool (ZBP_I_PURCHASEORDER)
│   ├── odata/                     # Service Definition (ZUI_PURCHASEORDER_O4)
│   └── tests/                     # ABAP Unit Test class (ZCL_PO_APPROVAL_TEST)
├── tests/
│   ├── api.test.js                # Node.js OData V2 API & workflow test suite
│   └── e2e_ui_test.py             # Selenium headless Chrome E2E test & screenshot runner
└── docs/
    ├── architecture.md            # Technical architecture & RBAC specification
    ├── architecture-diagram.svg   # System architecture diagram
    ├── interview-guide.md         # Resume bullets, 2-min pitch & technical Q&A
    └── screenshots/               # Verified UI screenshots
```

---

## Quick Start (Windows / macOS / Linux)

### Prerequisites
- **Node.js v18+** (tested on Node v20.18.0; zero third-party npm packages required for the server)
- **Python 3.10+ & Google Chrome** *(optional, only needed to re-run the Selenium E2E browser suite)*

### 1. Clone and Start the Application
```powershell
git clone https://github.com/divyasreebestha06/sap-purchase-order-management-system.git
cd sap-purchase-order-management-system
npm start
```
Open your browser to:
- **Live OData V2 Mode:** `http://127.0.0.1:4004/index.html`
- **SAPUI5 MockServer Mode:** `http://127.0.0.1:4004/mockServer.html`
- **OData `$metadata` EDMX:** `http://127.0.0.1:4004/sap/opu/odata/sap/Z_MM_PO_APPROVAL_SRV/$metadata`

### 2. Run Automated Tests
```powershell
# Run Node.js OData V2 API, Validation, RBAC & Lifecycle Tests
npm test

# Run Selenium Headless Chrome E2E Browser Tests (requires python + selenium + requests)
npm run test:e2e
```

---

## Interview Demo Walkthrough (2-Minute Flow)

1. Open `http://127.0.0.1:4004/index.html` (starts in **Approver — Rohan Sharma** mode).
2. Point out the **KPI tiles** and **Status Tabs** (`Pending Approval`, `Approved`, `Rejected`, `Drafts`).
3. Click **PO `4500001001`** to open the **Object Page** showing Supplier details, `EKPO` line items, and the Audit Trail.
4. Click **Approve**, enter an optional comment, and observe the status update to `Approved` with a new audit entry.
5. Return to the Worklist, open the **Reject** action on **PO `4500001002`**, demonstrate the 10-character validation, then reject with a valid business reason.
6. Toggle the **Switch Role** control in the header to **Employee (Buyer)** — notice Approve/Reject buttons disappear and **Create Purchase Order** becomes enabled.
7. Create a multi-item PO, submit it for approval, and optionally click **Reset Demo Data** to restore the clean starting state.

---

## Limitations & Simulation Scope

- **No Live SAP S/4HANA Runtime:** No local SAP S/4HANA server or SAP BTP ABAP Environment instance was available on the development workstation. Therefore:
  - The local application runs on **genuine SAPUI5 (v1.120)** backed by a custom **Node.js OData V2 simulator** and **`sap.ui.core.util.MockServer`**.
  - The **ABAP Dictionary, CDS Views, RAP Behavior Definitions, Behavior Pool (`ZBP_I_PURCHASEORDER`), and ABAP Unit tests** in [`abap/`](abap/README.md) are **reference implementations** designed for ADT deployment and have **not** been compiled or executed on a live SAP ABAP system.
  - Authentication/authorization uses a header-based Role Switcher (`X-SAP-Role` / `X-SAP-User`) to simulate SAP Gateway `PFCG` roles and Segregation of Duties rather than SAP IAS/XSUAA SSO.

---

## References & Attribution

This project is an original implementation created for portfolio and educational demonstration, informed by official SAP architectural patterns and open-source samples:

1. **SAP-samples/abap-platform-rap110** — [GitHub](https://github.com/SAP-samples/abap-platform-rap110): Reference pattern for ABAP RAP managed business objects, determinations, and validations.
2. **SAP-samples/abap-platform-rap-opensap** — [GitHub](https://github.com/SAP-samples/abap-platform-rap-opensap): Reference structure for CDS View Entities, Metadata Extensions, and Service Definitions.
3. **SAP-samples/abap-platform-fiori-feature-showcase** — [GitHub](https://github.com/SAP-samples/abap-platform-fiori-feature-showcase): Annotation-driven action buttons and criticality semantics.
4. **SAPUI5 Demo Kit & `sap.ui.core.util.MockServer` Documentation** — [ui5.sap.com](https://ui5.sap.com/): Official UI5 controls (`sap.f.DynamicPage`, `sap.uxap.ObjectPageLayout`) and local OData V2 MockServer pattern.
5. **Original Additions in This Repository:** Custom Node.js OData V2 query & workflow engine (`odataEngine.js`, `poWorkflowService.js`), dual-mode SAPUI5 Employee/Approver Fiori workbench, Segregation of Duties guardrails, dynamic multi-item PO editor, enterprise `EKKO`/`EKPO` seed dataset, S/4HANA ABAP RAP procurement blueprint, and automated Node + Selenium E2E test suites.

---

## License

Licensed under the [MIT License](LICENSE).
