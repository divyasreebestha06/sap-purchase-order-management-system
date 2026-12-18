@AccessControl.authorizationCheck: #CHECK
@EndUserText.label: 'Purchase Order Approval Consumption Projection'
@Metadata.allowExtensions: true
@Search.searchable: true
define root view entity ZC_PurchaseOrderTP
  provider contract transactional_query
  as projection on ZI_PurchaseOrder
{
      @Search.defaultSearchElement: true
  key Ebeln,
      Bukrs,
      Ekorg,
      Ekgrp,
      Lifnr,
      _Supplier.SupplierName as VendorName,
      @Search.defaultSearchElement: true
      @Search.fuzzinessThreshold: 0.8
      ShortDesc,
      Status,
      StatusText,
      StatusCriticality,
      Priority,
      @Semantics.amount.currencyCode: 'Waers'
      Netwr,
      Waers,
      Bedat,
      Eindt,
      Ernam,
      ApproverId,
      ApprovalComment,
      CostCenter,
      CreatedAt,
      LastChangedAt,

      _Items     : redirected to composition child ZI_PurchaseOrderItem,
      _AuditLogs : redirected to composition child ZI_POApprovalLog,
      _Supplier
}
