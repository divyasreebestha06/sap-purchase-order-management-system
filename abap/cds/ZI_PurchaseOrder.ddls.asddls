@AccessControl.authorizationCheck: #CHECK
@EndUserText.label: 'Purchase Order Root Interface View'
define root view entity ZI_PurchaseOrder
  as select from zpo_header as PO
  composition [0..*] of ZI_PurchaseOrderItem as _Items
  composition [0..*] of ZI_POApprovalLog     as _AuditLogs
  association [0..1] to I_Supplier           as _Supplier on $projection.Lifnr = _Supplier.Supplier
{
  key ebeln              as Ebeln,
      bukrs              as Bukrs,
      ekorg              as Ekorg,
      ekgrp              as Ekgrp,
      lifnr              as Lifnr,
      short_desc         as ShortDesc,
      status             as Status,
      case status
        when 'A' then 'Approved'
        when 'P' then 'Pending Approval'
        when 'R' then 'Rejected'
        else 'Draft'
      end                as StatusText,
      case status
        when 'A' then 3
        when 'P' then 2
        when 'R' then 1
        else 0
      end                as StatusCriticality,
      priority           as Priority,
      @Semantics.amount.currencyCode: 'Waers'
      netwr              as Netwr,
      waers              as Waers,
      bedat              as Bedat,
      eindt              as Eindt,
      ernam              as Ernam,
      approver_id        as ApproverId,
      approval_comment   as ApprovalComment,
      cost_center        as CostCenter,
      @Semantics.systemDateTime.createdAt: true
      created_at         as CreatedAt,
      @Semantics.systemDateTime.lastChangedAt: true
      last_changed_at    as LastChangedAt,
      @Semantics.systemDateTime.localInstanceLastChangedAt: true
      local_last_changed as LocalLastChangedAt,

      _Items,
      _AuditLogs,
      _Supplier
}
