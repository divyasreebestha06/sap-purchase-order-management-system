@AccessControl.authorizationCheck: #CHECK
@EndUserText.label: 'Purchase Order Workflow Audit Log View'
define view entity ZI_POApprovalLog
  as select from zpo_audit_log
  association to parent ZI_PurchaseOrder as _PurchaseOrder on $projection.Ebeln = _PurchaseOrder.Ebeln
{
  key log_id      as LogId,
      ebeln       as Ebeln,
      action_code as ActionCode,
      actor_id    as ActorId,
      actor_role  as ActorRole,
      comments    as Comments,
      logged_at   as LoggedAt,

      _PurchaseOrder
}
