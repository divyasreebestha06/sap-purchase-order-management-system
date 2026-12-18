@AccessControl.authorizationCheck: #CHECK
@EndUserText.label: 'Purchase Order Line Item Interface View'
define view entity ZI_PurchaseOrderItem
  as select from zpo_item as Item
  association to parent ZI_PurchaseOrder as _PurchaseOrder on $projection.Ebeln = _PurchaseOrder.Ebeln
{
  key ebeln as Ebeln,
  key ebelp as Ebelp,
      matnr as Matnr,
      txz01 as Txz01,
      @Semantics.quantity.unitOfMeasure: 'Meins'
      menge as Menge,
      meins as Meins,
      @Semantics.amount.currencyCode: 'Waers'
      netpr as Netpr,
      @Semantics.amount.currencyCode: 'Waers'
      netwr as Netwr,
      waers as Waers,
      werks as Werks,
      lgort as Lgort,

      _PurchaseOrder
}
