# SAP S/4HANA ABAP RAP & CDS Reference Implementation

> **Important Note:** These ABAP Dictionary (DDIC), Core Data Services (CDS), Behavior Definition (BDEF), Behavior Pool (`ZBP_I_PURCHASEORDER`), Service Definition, and ABAP Unit files are **reference implementations** authored for **SAP S/4HANA (2021+) / SAP BTP ABAP Environment** using ABAP Development Tools (ADT) in Eclipse. Because no live SAP S/4HANA ABAP Application Server is available in the local Windows environment, these artifacts are provided for architectural alignment and SAP deployment rather than executed locally.

## Mapping Between Local Runtime and S/4HANA ABAP RAP

| Layer | Local Executable Simulation | S/4HANA / ABAP Cloud Reference Artifact |
| :--- | :--- | :--- |
| Persistence | `server/data/seedData.js` | `abap/ddic/zpo_header.tabl.asddls`, `zpo_item.tabl.asddls`, `zpo_audit_log.tabl.asddls` |
| Data Modeling | `webapp/localService/metadata.xml` | `abap/cds/ZI_PurchaseOrder.ddls.asddls`, `ZI_PurchaseOrderItem.ddls.asddls` |
| UI Projection | `webapp/view/*.view.xml` | `abap/cds/ZC_PurchaseOrderTP.ddls.asddls`, `ZC_PurchaseOrderTP.ddlx.asddls` |
| Business Logic | `server/poWorkflowService.js` | `abap/rap/ZI_PurchaseOrder.bdef.asbdef`, `ZBP_I_PURCHASEORDER.clas.abap` |
| OData Exposure | `server/server.js` (`/sap/opu/odata/sap/Z_MM_PO_APPROVAL_SRV`) | `abap/odata/ZUI_PURCHASEORDER_O4.srvd.srvdsrv` |
| Automated Tests | `tests/api.test.js` | `abap/tests/ZCL_PO_APPROVAL_TEST.clas.abap` |

## Deploying to an SAP S/4HANA / BTP Trial System (ADT)

1. Create a transportable ABAP package `Z_MM_PO_APPROVAL`.
2. Import or create the DDIC tables (`ZPO_HEADER`, `ZPO_ITEM`, `ZPO_AUDIT_LOG`) and activate.
3. Create the Interface CDS View Entities (`ZI_PurchaseOrder`, `ZI_PurchaseOrderItem`, `ZI_POApprovalLog`) and Consumption Projection (`ZC_PurchaseOrderTP`) with its Metadata Extension.
4. Create the Behavior Definitions (`ZI_PurchaseOrder`, `ZC_PurchaseOrderTP`) and generate the Behavior Pool class `ZBP_I_PURCHASEORDER`.
5. Create Service Definition `ZUI_PURCHASEORDER_O4` and publish a Service Binding (`OData V4 - UI` or `OData V2 - UI`).
6. Run `ZCL_PO_APPROVAL_TEST` via **Run As -> ABAP Unit Test** (`Ctrl+Shift+F10`).
