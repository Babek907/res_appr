sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/ui/Device"
], function(Controller, JSONModel, Filter, FilterOperator, MessageToast, Device) {
    "use strict";

    return Controller.extend("resappr.controller.View1", {

        onInit: function () { 
            this.oSplitApp = this.byId("splitApp"); 

            // Local JSON model for items 
            var oLocalModel = new JSONModel({ items: [] }); 
            this.getView().setModel(oLocalModel, "local"); 

            var oModel = this.getOwnerComponent().getModel();
            var that = this;

            // SplitApp default navigation
            if (Device.system.phone) { 
                this.oSplitApp.toDetail(this.byId("idStartPage"));
                // Mobil üçün master-i avtomatik aç
                setTimeout(function(){
                    that.oSplitApp.showMaster();
                }, 200);
            } else { 
                this.oSplitApp.toMaster(this.byId("idHeaderPage")); 
                this.oSplitApp.toDetail(this.byId("idStartPage")); 
            }  

            // Header data
            oModel.read("/ReservationHeaderSet", {
                success: function(oData) {
                    oData.results.forEach(function(item, index) { item.NumID = index + 1; });
                    var oJsonModel = new JSONModel({ items: oData.results });
                    that.getView().setModel(oJsonModel, "header");
                },
                error: function(err) {
                    console.error("Header load error:", err);
                    MessageToast.show("Header məlumatı yüklənmədi");
                }
            });    
        },

        onHeaderSelect: function(oEvent) {
            var oSelectedItem = oEvent.getParameter("listItem") || oEvent.getSource().getSelectedItem();
            if (!oSelectedItem) return;

            var oData = oSelectedItem.getBindingContext("header").getObject();
            var rsnum = oData.RsnumID; 

            this.oSplitApp.toDetail(this.byId("idDetailPage"), "slide");

            if (!rsnum) {
                MessageToast.show("Seçilmiş rezervasiyada Rsnum tapılmadı.");
                return;
            }

            var oModel = this.getOwnerComponent().getModel();
            var oLocalModel = this.getView().getModel("local");
            var that = this;

            oModel.setUseBatch(false);

            oModel.read("/ReservationItemSet", {
                filters: [ new Filter("Rsnum", FilterOperator.EQ, rsnum) ],
                success: function(oData) {
                    oData.results.forEach(item => item.Selected = false);
                    oLocalModel.setProperty("/items", oData.results);

                    if (Device.system.phone) {
                        setTimeout(() => that.oSplitApp.hideMaster(), 100);
                    }
                },
                error: function(err) {
                    MessageToast.show("ReservationItemSet çağırışı alınmadı!");
                    console.error(err);
                }
            });

            this.byId("btnApprove").setEnabled(false);
            this.byId("btnReject").setEnabled(false);
        },

        onItemSelect: function(oEvent) {
            var oTable = oEvent.getSource();
            var oLocalModel = this.getView().getModel("local");
            var aItems = oLocalModel.getProperty("/items");

            var aSelectedItems = oTable.getSelectedItems();
            aItems.forEach(item => {
                item.Selected = aSelectedItems.some(selItem =>
                    selItem.getBindingContext("local").getProperty("Rspos") === item.Rspos
                );
            });
            oLocalModel.refresh(true);

            var aSelected = aItems.filter(item => item.Selected);
            this.byId("btnApprove").setEnabled(aSelected.length && aSelected[0].status !== "A");
            this.byId("btnReject").setEnabled(aSelected.length && aSelected[0].status !== "R");
        },

        onToggleMaster: function() {
            this.oSplitApp.toggleMaster();
        },

        onApprove: function() { this._processSelectedItems("A"); },
        onReject: function() { this._processSelectedItems("R"); },

        _processSelectedItems: function(sStatus) {
            var oLocalModel = this.getView().getModel("local");
            var aItems = oLocalModel.getProperty("/items");
            var oModel = this.getView().getModel();
            var that = this;

            var aSelected = aItems.filter(item => item.Selected);
            if (!aSelected.length) {
                MessageToast.show("Heç bir sətir seçilməyib!");
                return;
            }

            oModel.setUseBatch(false);

            aSelected.forEach(function(item, index){
                var sPath = "/ReservationItemSet(Rsnum='" + item.Rsnum + "',Rspos='" + item.Rspos + "')";
                oModel.update(sPath, { status: sStatus }, {
                    success: function() {
                        item.status = sStatus;
                        oLocalModel.refresh(true);

                        if (index === 0) {
                            MessageToast.show(
                                sStatus === "A" ? "Rezervasiya təsdiq olundu!" : "Rezervasiya imtina edildi!"
                            );
                        }

                        that.byId("btnApprove").setEnabled(sStatus !== "A");
                        that.byId("btnReject").setEnabled(sStatus !== "R");
                    },
                    error: function(err) {
                        console.error("Update failed for Rspos:", item.Rspos, err);
                        MessageToast.show("Backend update alınmadı! Rspos: " + item.Rspos);
                    }
                });
            });
        }

    });
});