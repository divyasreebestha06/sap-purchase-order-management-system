@EndUserText.label : 'Purchase Order Workflow Audit Log'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table zpo_audit_log {
  key client  : abap.clnt not null;
  key log_id  : sysuuid_x16 not null;
  ebeln       : abap.char(10) not null;
  action_code : abap.char(20) not null;
  actor_id    : syuname not null;
  actor_role  : abap.char(20) not null;
  comments    : abap.char(255);
  logged_at   : abp_creation_tstmpl not null;
}
