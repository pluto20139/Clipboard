/**
 * 车辆管理页面
 * pages/vehicle-manager.js
 */

var vehiclePage = 1;

function renderVehicleManager(container) {
  var paginated = MockData.getPageData(MockData.vehicles, vehiclePage);
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var v = paginated.list[i];
    tableRows += '<tr>' +
      '<td>' + v.id + '</td>' +
      '<td><strong>' + v.plate + '</strong></td>' +
      '<td style="font-size:12px;">' + v.vin + '</td>' +
      '<td>' + v.model + '</td>' +
      '<td>' + v.color + '</td>' +
      '<td>' + v.batteryVer + '</td>' +
      '<td>' + v.purchaseDate + '</td>' +
      '<td>' + v.age + '</td>' +
      '<td>' + v.totalMileage.toLocaleString() + '</td>' +
      '<td>' + v.batteryLevel + '%</td>' +
      '<td><button class="btn btn-text btn-sm" onclick="showVehicleDetail(' + v.id + ')">' + t('common.view') + '</button>' +
      '<button class="btn btn-text btn-sm" onclick="showVehicleEditModal(' + v.id + ')">' + t('common.edit') + '</button></td>' +
      '</tr>';
  }
  
  var html = '';
  html += '<div class="page-header"><h2>' + t('vehicle.title') + '</h2><p>' + t('vehicle.desc') + '</p></div>';
  html += '<div class="card">';
  html += '  <div class="toolbar">';
  html += '    <div class="toolbar-left">';
  html += '      <button class="btn btn-primary" onclick="showVehicleCreateModal()"><i class="fas fa-plus"></i> ' + t('common.create') + '</button>';
  html += '      <button class="btn" onclick="showVehicleImportModal()"><i class="fas fa-upload"></i> ' + t('common.import') + '</button>';
  html += '    </div>';
  html += '    <div class="toolbar-right">';
  html += '      <div class="search-bar" style="margin-bottom:0;">';
  html += '        <input type="text" class="form-control" id="vehicleSearchPlate" placeholder="' + t('vehicle.placeholderPlate') + '" style="min-width:130px;">';
  html += '        <input type="text" class="form-control" id="vehicleSearchVin" placeholder="' + t('vehicle.placeholderVin') + '" style="min-width:130px;">';
  html += '        <select class="form-control" id="vehicleSearchBattery" style="min-width:120px;"><option value="">' + t('vehicle.placeholderBatteryVer') + '</option><option value="420km版">420km版</option></select>';
  html += '        <button class="btn btn-primary" onclick="searchVehicles()"><i class="fas fa-search"></i> ' + t('common.search') + '</button>';
  html += '        <button class="btn" onclick="resetVehicleSearch()"><i class="fas fa-undo"></i> ' + t('common.reset') + '</button>';
  html += '      </div>';
  html += '    </div>';
  html += '  </div>';
  html += '  <div class="table-container">';
  html += '    <table><thead><tr>';
  html += '      <th>' + t('common.serialNo') + '</th><th>' + t('vehicle.plate') + '</th><th>' + t('vehicle.vin') + '</th>';
  html += '      <th>' + t('vehicle.model') + '</th><th>' + t('vehicle.color') + '</th><th>' + t('vehicle.batteryVer') + '</th>';
  html += '      <th>' + t('vehicle.purchaseDate') + '</th><th>' + t('vehicle.age') + '</th><th>' + t('vehicle.totalMileage') + '</th>';
  html += '      <th>' + t('vehicle.batteryLevel') + '</th><th>' + t('common.operation') + '</th>';
  html += '    </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '  </div>';
  html += '  <div id="vehiclePagination"></div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  renderPagination(document.getElementById('vehiclePagination'), paginated, function(page) {
    vehiclePage = page;
    renderVehicleManager(container);
  });
}

function searchVehicles() {
  var plate = document.getElementById('vehicleSearchPlate').value.trim().toUpperCase();
  var vin = document.getElementById('vehicleSearchVin').value.trim().toUpperCase();
  var battery = document.getElementById('vehicleSearchBattery').value;
  
  var filtered = MockData.vehicles;
  if (plate) filtered = filtered.filter(function(v) { return v.plate.includes(plate); });
  if (vin) filtered = filtered.filter(function(v) { return v.vin.includes(vin); });
  if (battery) filtered = filtered.filter(function(v) { return v.batteryVer === battery; });
  
  vehiclePage = 1;
  var paginated = MockData.getPageData(filtered, vehiclePage);
  
  var container = document.getElementById('contentArea');
  renderVehicleManager(container);
  
  setTimeout(function() {
    var table = container.querySelector('table tbody');
    if (paginated.list.length === 0) {
      table.innerHTML = '<tr><td colspan="11" style="text-align:center;padding:40px;color:#999;">' + t('common.noData') + '</td></tr>';
    } else {
      var rows = '';
      for (var i = 0; i < paginated.list.length; i++) {
        var v = paginated.list[i];
        rows += '<tr><td>' + v.id + '</td><td><strong>' + v.plate + '</strong></td><td style="font-size:12px;">' + v.vin + '</td>' +
          '<td>' + v.model + '</td><td>' + v.color + '</td><td>' + v.batteryVer + '</td>' +
          '<td>' + v.purchaseDate + '</td><td>' + v.age + '</td><td>' + v.totalMileage.toLocaleString() + '</td>' +
          '<td>' + v.batteryLevel + '%</td>' +
          '<td><button class="btn btn-text btn-sm" onclick="showVehicleDetail(' + v.id + ')">' + t('common.view') + '</button>' +
          '<button class="btn btn-text btn-sm" onclick="showVehicleEditModal(' + v.id + ')">' + t('common.edit') + '</button></td></tr>';
      }
      table.innerHTML = rows;
    }
    renderPagination(document.getElementById('vehiclePagination'), paginated, function(page) {
      vehiclePage = page;
      renderVehicleManager(container);
    });
  }, 50);
}

function resetVehicleSearch() {
  document.getElementById('vehicleSearchPlate').value = '';
  document.getElementById('vehicleSearchVin').value = '';
  document.getElementById('vehicleSearchBattery').value = '';
  vehiclePage = 1;
  renderVehicleManager(document.getElementById('contentArea'));
}

function showVehicleCreateModal() {
  var content = '';
  content += '<form id="vehicleForm">';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('vehicle.plate') + '</label><input type="text" class="form-control" id="formPlate" placeholder="' + t('vehicle.placeholderPlate') + '"></div>';
  content += '    <div class="form-group"><label>' + t('vehicle.vin') + '</label><input type="text" class="form-control" id="formVin" placeholder="' + t('vehicle.placeholderVin') + '"></div>';
  content += '  </div>';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('vehicle.model') + '</label><input type="text" class="form-control" id="formModel" value="' + t('vehicle.modelE700') + '" readonly></div>';
  content += '    <div class="form-group"><label>' + t('vehicle.color') + '</label><select class="form-control" id="formColor"><option value="珍珠白">珍珠白</option><option value="极夜黑">极夜黑</option><option value="星空银">星空银</option><option value="深海蓝">深海蓝</option><option value="烈焰红">烈焰红</option><option value="冰川灰">冰川灰</option></select></div>';
  content += '  </div>';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('vehicle.batteryVer') + '</label><select class="form-control" id="formBattery"><option value="420km版">' + t('vehicle.battery420') + '</option></select></div>';
  content += '    <div class="form-group"><label>' + t('vehicle.purchaseDate') + '</label><input type="date" class="form-control" id="formPurchaseDate"></div>';
  content += '  </div>';
  content += '</form>';
  
  var footer = '<button class="btn" onclick="closeModal()">' + t('common.cancel') + '</button>' +
    '<button class="btn btn-primary" onclick="saveVehicle()">' + t('common.save') + '</button>';
  
  showModal(t('vehicle.createTitle'), content, { footer: footer });
}

function showVehicleEditModal(id) {
  var v = null;
  for (var i = 0; i < MockData.vehicles.length; i++) {
    if (MockData.vehicles[i].id === id) { v = MockData.vehicles[i]; break; }
  }
  if (!v) return;
  
  var content = '';
  content += '<form id="vehicleForm">';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('vehicle.plate') + '</label><input type="text" class="form-control" id="formPlate" value="' + v.plate + '"></div>';
  content += '    <div class="form-group"><label>' + t('vehicle.vin') + '</label><input type="text" class="form-control" id="formVin" value="' + v.vin + '"></div>';
  content += '  </div>';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('vehicle.model') + '</label><input type="text" class="form-control" id="formModel" value="' + v.model + '" readonly></div>';
  content += '    <div class="form-group"><label>' + t('vehicle.color') + '</label><select class="form-control" id="formColor">';
  content += '      <option value="珍珠白"' + (v.color === '珍珠白' ? ' selected' : '') + '>珍珠白</option>';
  content += '      <option value="极夜黑"' + (v.color === '极夜黑' ? ' selected' : '') + '>极夜黑</option>';
  content += '      <option value="星空银"' + (v.color === '星空银' ? ' selected' : '') + '>星空银</option>';
  content += '      <option value="深海蓝"' + (v.color === '深海蓝' ? ' selected' : '') + '>深海蓝</option>';
  content += '      <option value="烈焰红"' + (v.color === '烈焰红' ? ' selected' : '') + '>烈焰红</option>';
  content += '      <option value="冰川灰"' + (v.color === '冰川灰' ? ' selected' : '') + '>冰川灰</option>';
  content += '    </select></div>';
  content += '  </div>';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('vehicle.batteryVer') + '</label><select class="form-control" id="formBattery"><option value="420km版"' + (v.batteryVer === '420km版' ? ' selected' : '') + '>' + t('vehicle.battery420') + '</option></select></div>';
  content += '    <div class="form-group"><label>' + t('vehicle.purchaseDate') + '</label><input type="date" class="form-control" id="formPurchaseDate" value="' + v.purchaseDate + '"></div>';
  content += '  </div>';
  content += '</form>';
  
  var footer = '<button class="btn" onclick="closeModal()">' + t('common.cancel') + '</button>' +
    '<button class="btn btn-primary" onclick="saveVehicleEdit(' + id + ')">' + t('common.save') + '</button>';
  
  showModal(t('vehicle.editTitle'), content, { footer: footer });
}

function showVehicleImportModal() {
  var content = '';
  content += '<div style="text-align:center;padding:30px;">';
  content += '  <i class="fas fa-file-excel" style="font-size:48px;color:#52c41a;margin-bottom:16px;"></i>';
  content += '  <p>' + t('vehicle.importTip') + '</p>';
  content += '  <div style="margin-top:20px;">';
  content += '    <button class="btn btn-primary" onclick="alert(\'' + t('common.loading') + '\')"><i class="fas fa-upload"></i> ' + t('vehicle.selectFile') + '</button>';
  content += '  </div>';
  content += '</div>';
  
  showModal(t('vehicle.importTitle'), content);
}

function saveVehicle() {
  alert(t('common.loading'));
  closeModal();
  renderVehicleManager(document.getElementById('contentArea'));
}

function saveVehicleEdit(id) {
  alert(t('common.loading'));
  closeModal();
  renderVehicleManager(document.getElementById('contentArea'));
}

function showVehicleDetail(id) {
  var v = null;
  for (var i = 0; i < MockData.vehicles.length; i++) {
    if (MockData.vehicles[i].id === id) { v = MockData.vehicles[i]; break; }
  }
  if (!v) return;
  
  var content = '';
  content += '<div class="detail-grid">';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.plate') + '</span><span class="value">' + v.plate + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.vin') + '</span><span class="value" style="font-size:12px;">' + v.vin + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.model') + '</span><span class="value">' + v.model + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.color') + '</span><span class="value">' + v.color + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.batteryVer') + '</span><span class="value">' + v.batteryVer + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.purchaseDate') + '</span><span class="value">' + v.purchaseDate + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.age') + '</span><span class="value">' + v.age + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.totalMileage') + '</span><span class="value">' + v.totalMileage.toLocaleString() + ' km</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('vehicle.batteryLevel') + '</span><span class="value">' + v.batteryLevel + '%</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('common.status') + '</span><span class="value"><span class="badge ' + (v.isOnline ? 'badge-success' : 'badge-default') + '">' + (v.isOnline ? t('dashboard.online') : t('dashboard.offline')) + '</span></span></div>';
  content += '</div>';
  
  showModal(t('vehicle.detailTitle'), content);
}
