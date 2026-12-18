@Metadata.layer: #CORE
@UI: {
  headerInfo: {
    typeName: 'Purchase Order',
    typeNamePlural: 'Purchase Orders',
    title: { type: #STANDARD, value: 'Ebeln' },
    description: { type: #STANDARD, value: 'ShortDesc' }
  }
}
annotate view ZC_PurchaseOrderTP with
{
  @UI.facet: [
    { id: 'GeneralFacet', purpose: #STANDARD, type: #IDENTIFICATION_REFERENCE, label: 'Purchase Order Details', position: 10 },
    { id: 'ItemsFacet',   purpose: #STANDARD, type: #LINEITEM_REFERENCE,       label: 'Line Items',             position: 20, targetElement: '_Items' },
    { id: 'AuditFacet',   purpose: #STANDARD, type: #LINEITEM_REFERENCE,       label: 'Approval Audit Log',     position: 30, targetElement: '_AuditLogs' }
  ]

  @UI.lineItem: [
    { position: 10, importance: #HIGH },
    { type: #FOR_ACTION, dataAction: 'submitPO',  label: 'Submit for Approval' },
    { type: #FOR_ACTION, dataAction: 'approvePO', label: 'Approve' },
    { type: #FOR_ACTION, dataAction: 'rejectPO',  label: 'Reject' }
  ]
  @UI.identification: [{ position: 10 }]
  @UI.selectionField: [{ position: 10 }]
  Ebeln;

  @UI.lineItem: [{ position: 20, importance: #HIGH }]
  @UI.identification: [{ position: 20 }]
  VendorName;

  @UI.lineItem: [{ position: 30, importance: #HIGH }]
  @UI.identification: [{ position: 30 }]
  ShortDesc;

  @UI.lineItem: [{ position: 40, criticality: 'StatusCriticality', importance: #HIGH }]
  @UI.identification: [{ position: 40, criticality: 'StatusCriticality' }]
  @UI.selectionField: [{ position: 20 }]
  StatusText;

  @UI.lineItem: [{ position: 50, importance: #HIGH }]
  @UI.identification: [{ position: 50 }]
  Netwr;

  @UI.lineItem: [{ position: 60 }]
  @UI.selectionField: [{ position: 30 }]
  Bukrs;

  @UI.lineItem: [{ position: 70 }]
  Eindt;
}
