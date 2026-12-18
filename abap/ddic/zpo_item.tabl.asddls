@EndUserText.label : 'Purchase Order Line Item (Mirrors EKPO)'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table zpo_item {
  key client  : abap.clnt not null;
  @AbapCatalog.foreignKey.screenCheck : true
  key ebeln   : abap.char(10) not null
    with foreign key [1..*,1] zpo_header
      where client = zpo_item.client
        and ebeln = zpo_item.ebeln;
  key ebelp   : abap.char(5) not null;
  matnr       : abap.char(18) not null;
  txz01       : abap.char(80) not null;
  @Semantics.quantity.unitOfMeasure : 'zpo_item.meins'
  menge       : abap.quan(13,3) not null;
  meins       : abap.unit(3) not null;
  @Semantics.amount.currencyCode : 'zpo_item.waers'
  netpr       : abap.curr(13,2) not null;
  @Semantics.amount.currencyCode : 'zpo_item.waers'
  netwr       : abap.curr(15,2) not null;
  waers       : abap.cuky not null;
  werks       : werks_d not null;
  lgort       : lgort_d;
}
