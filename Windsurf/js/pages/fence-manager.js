/**
 * 围栏管理页面
 * pages/fence-manager.js
 */

var fencePage = 1;

function renderFenceManager(container) {
  var paginated = MockData.getPageData(MockData.fences, fencePage);
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var f = paginated.list[i];
    var statusBadge = f.status === '启用' ? 'badge-success' : 'badge-default';
    var typeBadge = f.type === '出栏' ? 'badge-warning' : 'badge-info';
    
    tableRows += '<tr>' +
      '<td>' + f.id + '</td>' +
      '<td><strong>' + f.name + '</strong></td>' +
      '<td><span class="badge ' + typeBadge + '">' + f.type + '</span></td>' +
      '<td style="font-size:12px;">' + f.vehicles + '</td>' +
      '<td><span class="badge ' + statusBadge + '">' + f.status + '</span></td>' +
      '<td>' + f.createTime + '</td>' +
      '<td>' +
      '<button class="btn btn-text btn-sm" onclick="showFenceDetail(' + f.id + ')">' + t('common.view') + '</button>' +
      '<button class="btn btn-text btn-sm" onclick="showFenceEditModal(' + f.id + ')">' + t('common.edit') + '</button>' +
      '<button class="btn btn-text btn-sm danger" onclick="deleteFence(' + f.id + ')">' + t('common.delete') + '</button>' +
      '</td>' +
      '</tr>';
  }
  
  var html = '';
  html += '<div class="page-header"><h2>' + t('fence.title') + '</h2><p>' + t('fence.desc') + '</p></div>';
  html += '<div class="card">';
  html += '  <div class="toolbar">';
  html += '    <div class="toolbar-left">';
  html += '      <button class="btn btn-primary" onclick="showFenceCreateModal()"><i class="fas fa-plus"></i> ' + t('common.create') + '</button>';
  html += '    </div>';
  html += '    <div class="toolbar-right">';
  html += '      <div class="search-bar" style="margin-bottom:0;">';
  html += '        <input type="text" class="form-control" id="fenceSearchName" placeholder="' + t('fence.placeholderName') + '" style="min-width:150px;">';
  html += '        <input type="text" class="form-control" id="fenceSearchPlate" placeholder="' + t('fence.placeholderPlate') + '" style="min-width:150px;">';
  html += '        <button class="btn btn-primary" onclick="searchFences()"><i class="fas fa-search"></i> ' + t('common.search') + '</button>';
  html += '        <button class="btn" onclick="resetFenceSearch()"><i class="fas fa-undo"></i> ' + t('common.reset') + '</button>';
  html += '      </div>';
  html += '    </div>';
  html += '  </div>';
  html += '  <div class="table-container">';
  html += '    <table><thead><tr>';
  html += '      <th>' + t('common.serialNo') + '</th><th>' + t('fence.name') + '</th><th>' + t('fence.type') + '</th>';
  html += '      <th>' + t('fence.vehicle') + '</th><th>' + t('fence.status') + '</th><th>' + t('fence.createTime') + '</th>';
  html += '      <th>' + t('common.operation') + '</th>';
  html += '    </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '  </div>';
  html += '  <div id="fencePagination"></div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  renderPagination(document.getElementById('fencePagination'), paginated, function(page) {
    fencePage = page;
    renderFenceManager(container);
  });
}

function searchFences() {
  var name = document.getElementById('fenceSearchName').value.trim();
  var plate = document.getElementById('fenceSearchPlate').value.trim().toUpperCase();
  
  var filtered = MockData.fences;
  if (name) filtered = filtered.filter(function(f) { return f.name.includes(name); });
  if (plate) filtered = filtered.filter(function(f) { return f.vehicles.includes(plate); });
  
  fencePage = 1;
  var paginated = MockData.getPageData(filtered, fencePage);
  
  var container = document.getElementById('contentArea');
  renderFenceManager(container);
  
  setTimeout(function() {
    var table = container.querySelector('table tbody');
    if (paginated.list.length === 0) {
      table.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:40px;color:#999;">' + t('common.noData') + '</td></tr>';
    } else {
      var rows = '';
      for (var i = 0; i < paginated.list.length; i++) {
        var f = paginated.list[i];
        var statusBadge = f.status === '启用' ? 'badge-success' : 'badge-default';
        var typeBadge = f.type === '出栏' ? 'badge-warning' : 'badge-info';
        rows += '<tr><td>' + f.id + '</td><td><strong>' + f.name + '</strong></td>' +
          '<td><span class="badge ' + typeBadge + '">' + f.type + '</span></td>' +
          '<td style="font-size:12px;">' + f.vehicles + '</td>' +
          '<td><span class="badge ' + statusBadge + '">' + f.status + '</span></td>' +
          '<td>' + f.createTime + '</td>' +
          '<td><button class="btn btn-text btn-sm" onclick="showFenceDetail(' + f.id + ')">' + t('common.view') + '</button>' +
          '<button class="btn btn-text btn-sm" onclick="showFenceEditModal(' + f.id + ')">' + t('common.edit') + '</button>' +
          '<button class="btn btn-text btn-sm danger" onclick="deleteFence(' + f.id + ')">' + t('common.delete') + '</button></td></tr>';
      }
      table.innerHTML = rows;
    }
    renderPagination(document.getElementById('fencePagination'), paginated, function(page) {
      fencePage = page;
      renderFenceManager(container);
    });
  }, 50);
}

function resetFenceSearch() {
  document.getElementById('fenceSearchName').value = '';
  document.getElementById('fenceSearchPlate').value = '';
  fencePage = 1;
  renderFenceManager(document.getElementById('contentArea'));
}

function showFenceCreateModal() {
  var content = '';
  content += '<form id="fenceForm">';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('fence.name') + '</label><input type="text" class="form-control" id="formFenceName" placeholder="' + t('fence.placeholderName') + '"></div>';
  content += '    <div class="form-group"><label>' + t('fence.type') + '</label><select class="form-control" id="formFenceType"><option value="出栏">' + t('fence.typeOut') + '</option><option value="入栏">' + t('fence.typeIn') + '</option></select></div>';
  content += '  </div>';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('fence.vehicle') + '</label><input type="text" class="form-control" id="formFenceVehicle" placeholder="' + t('fence.placeholderPlate') + '"></div>';
  content += '    <div class="form-group"><label>' + t('fence.status') + '</label><select class="form-control" id="formFenceStatus"><option value="启用">' + t('common.enabled') + '</option><option value="禁用">' + t('common.disabled') + '</option></select></div>';
  content += '  </div>';
  content += '</form>';
  
  var footer = '<button class="btn" onclick="closeModal()">' + t('common.cancel') + '</button>' +
    '<button class="btn btn-primary" onclick="saveFence()">' + t('common.save') + '</button>';
  
  showModal(t('fence.createTitle'), content, { footer: footer });
}

function showFenceEditModal(id) {
  var f = null;
  for (var i = 0; i < MockData.fences.length; i++) {
    if (MockData.fences[i].id === id) { f = MockData.fences[i]; break; }
  }
  if (!f) return;
  
  var content = '';
  content += '<form id="fenceForm">';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('fence.name') + '</label><input type="text" class="form-control" id="formFenceName" value="' + f.name + '"></div>';
  content += '    <div class="form-group"><label>' + t('fence.type') + '</label><select class="form-control" id="formFenceType"><option value="出栏"' + (f.type === '出栏' ? ' selected' : '') + '>' + t('fence.typeOut') + '</option><option value="入栏"' + (f.type === '入栏' ? ' selected' : '') + '>' + t('fence.typeIn') + '</option></select></div>';
  content += '  </div>';
  content += '  <div class="form-row">';
  content += '    <div class="form-group"><label>' + t('fence.vehicle') + '</label><input type="text" class="form-control" id="formFenceVehicle" value="' + f.vehicles + '"></div>';
  content += '    <div class="form-group"><label>' + t('fence.status') + '</label><select class="form-control" id="formFenceStatus"><option value="启用"' + (f.status === '启用' ? ' selected' : '') + '>' + t('common.enabled') + '</option><option value="禁用"' + (f.status === '禁用' ? ' selected' : '') + '>' + t('common.disabled') + '</option></select></div>';
  content += '  </div>';
  content += '</form>';
  
  var footer = '<button class="btn" onclick="closeModal()">' + t('common.cancel') + '</button>' +
    '<button class="btn btn-primary" onclick="saveFenceEdit(' + id + ')">' + t('common.save') + '</button>';
  
  showModal(t('fence.editTitle'), content, { footer: footer });
}

function showFenceDetail(id) {
  var f = null;
  for (var i = 0; i < MockData.fences.length; i++) {
    if (MockData.fences[i].id === id) { f = MockData.fences[i]; break; }
  }
  if (!f) return;
  
  var statusBadge = f.status === '启用' ? 'badge-success' : 'badge-default';
  var typeBadge = f.type === '出栏' ? 'badge-warning' : 'badge-info';
  
  var content = '';
  content += '<div class="detail-grid">';
  content += '  <div class="detail-item"><span class="label">' + t('fence.name') + '</span><span class="value">' + f.name + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('fence.type') + '</span><span class="value"><span class="badge ' + typeBadge + '">' + f.type + '</span></span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('fence.vehicle') + '</span><span class="value">' + f.vehicles + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('fence.status') + '</span><span class="value"><span class="badge ' + statusBadge + '">' + f.status + '</span></span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('fence.createTime') + '</span><span class="value">' + f.createTime + '</span></div>';
  content += '</div>';
  
  showModal(t('fence.detailTitle'), content);
}

function saveFence() {
  alert(t('common.loading'));
  closeModal();
  renderFenceManager(document.getElementById('contentArea'));
}

function saveFenceEdit(id) {
  alert(t('common.loading'));
  closeModal();
  renderFenceManager(document.getElementById('contentArea'));
}

function deleteFence(id) {
  if (confirm(t('common.loading'))) {
    MockData.fences = MockData.fences.filter(function(f) { return f.id !== id; });
    renderFenceManager(document.getElementById('contentArea'));
  }
}
