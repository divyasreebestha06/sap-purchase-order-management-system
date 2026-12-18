@EndUserText.label : 'Purchase Order Header (Mirrors EKKO)'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table zpo_header {
  key client           : abap.clnt not null;
  key ebeln            : abap.char(10) not null;
  bukrs                : bukrs not null;
  ekorg                : ekorg not null;
  ekgrp                : ekgrp not null;
  lifnr                : lifnr not null;
  short_desc           : abap.char(120) not null;
  status               : abap.char(1) not null;
  priority             : abap.char(10) not null;
  @Semantics.amount.currencyCode : 'zpo_header.waers'
  netwr                : abap.curr(15,2) not null;
  waers                : abap.cuky not null;
  bedat                : abap.dats not null;
  eindt                : abap.dats not null;
  ernam                : abp_creation_user not null;
  approver_id          : syuname;
  approval_comment     : abap.char(255);
  cost_center          : kostl;
  created_at           : abp_creation_tstmpl;
  last_changed_at      : abp_lastchange_tstmpl;
  local_last_changed   : abp_locinst_lastchange_tstmpl;
}
