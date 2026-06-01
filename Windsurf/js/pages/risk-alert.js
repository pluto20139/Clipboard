/**
 * 风控预警页面
 * pages/risk-alert.js
 */

var riskAlertTab = 'fence';
var fenceAlertPage = 1;
var faultAlertPage = 1;
var batteryAlertPage = 1;

function renderRiskAlert(container) {
  var html = '';
  html += '<div class="page-header"><h2>' + t('riskAlert.title') + '</h2><p>' + t('riskAlert.desc') + '</p></div>';
  
  // Tabs
  html += '<div class="tabs">';
  html += '  <div class="tab-item' + (riskAlertTab === 'fence' ? ' active' : '') + '" data-tab="fence">' + t('riskAlert.tabFence') + '</div>';
  html += '  <div class="tab-item' + (riskAlertTab === 'fault' ? ' active' : '') + '" data-tab="fault">' + t('riskAlert.tabFault') + '</div>';
  html += '  <div class="tab-item' + (riskAlertTab === 'battery' ? ' active' : '') + '" data-tab="battery">' + t('riskAlert.tabBattery') + '</div>';
  html += '</div>';
  
  html += '<div id="riskAlertContent"></div>';
  
  container.innerHTML = html;
  
  // Tab click
  var tabs = container.querySelectorAll('.tab-item');
  for (var i = 0; i < tabs.length; i++) {
    (function(tab) {
      tab.addEventListener('click', function() {
        riskAlertTab = tab.dataset.tab;
        renderRiskAlert(container);
      });
    })(tabs[i]);
  }
  
  // Render tab content
  var contentArea = document.getElementById('riskAlertContent');
  if (riskAlertTab === 'fence') renderFenceAlerts(contentArea);
  else if (riskAlertTab === 'fault') renderFaultAlerts(contentArea);
  else if (riskAlertTab === 'battery') renderBatteryAlerts(contentArea);
}

// ==========================================
// 围栏报警
// ==========================================
function renderFenceAlerts(container) {
  var paginated = MockData.getPageData(MockData.fenceAlerts, fenceAlertPage);
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var a = paginated.list[i];
    var typeBadge = a.riskType === '出栏' ? 'badge-warning' : 'badge-info';
    
    tableRows += '<tr>' +
      '<td>' + a.id + '</td>' +
      '<td><strong>' + a.plate + '</strong></td>' +
      '<td>' + a.alertTime + '</td>' +
      '<td><span class="badge ' + typeBadge + '">' + (a.riskType === '出栏' ? t('riskAlert.fenceOut') : t('riskAlert.fenceIn')) + '</span></td>' +
      '</tr>';
  }
  
  var html = '<div class="card">';
  html += '  <div class="table-container">';
  html += '    <table><thead><tr>';
  html += '      <th>' + t('common.serialNo') + '</th><th>' + t('riskAlert.plate') + '</th><th>' + t('riskAlert.alertTime') + '</th><th>' + t('riskAlert.riskType') + '</th>';
  html += '    </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '  </div>';
  html += '  <div id="fenceAlertPagination"></div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  renderPagination(document.getElementById('fenceAlertPagination'), paginated, function(page) {
    fenceAlertPage = page;
    renderFenceAlerts(container);
  });
}

// ==========================================
// 故障报警
// ==========================================
function renderFaultAlerts(container) {
  var paginated = MockData.getPageData(MockData.faultAlerts, faultAlertPage);
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var a = paginated.list[i];
    var typeMap = {
      'VDC故障报警': t('riskAlert.faultVDC'),
      'CDCU故障报警': t('riskAlert.faultCDCU'),
      'BDCU故障报警': t('riskAlert.faultBDCU'),
      'ADAS故障报警': t('riskAlert.faultADAS')
    };
    
    tableRows += '<tr>' +
      '<td>' + a.id + '</td>' +
      '<td><strong>' + a.plate + '</strong></td>' +
      '<td>' + a.alertTime + '</td>' +
      '<td><span class="badge badge-danger">' + (typeMap[a.riskType] || a.riskType) + '</span></td>' +
      '<td>' +
      (a.repaired
        ? '<span class="repair-notice"><i class="fas fa-check-circle"></i> ' + t('riskAlert.repairSuccess') + '</span>'
        : '<button class="btn btn-sm btn-success" onclick="repairFault(' + a.id + ')"><i class="fas fa-tools"></i> ' + t('common.repair') + '</button>') +
      '</td>' +
      '</tr>';
  }
  
  var html = '<div class="card">';
  html += '  <div class="table-container">';
  html += '    <table><thead><tr>';
  html += '      <th>' + t('common.serialNo') + '</th><th>' + t('riskAlert.plate') + '</th><th>' + t('riskAlert.alertTime') + '</th><th>' + t('riskAlert.riskType') + '</th><th>' + t('common.operation') + '</th>';
  html += '    </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '  </div>';
  html += '  <div id="faultAlertPagination"></div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  renderPagination(document.getElementById('faultAlertPagination'), paginated, function(page) {
    faultAlertPage = page;
    renderFaultAlerts(container);
  });
}

function repairFault(id) {
  if (!confirm(t('riskAlert.repairConfirm'))) return;
  
  for (var i = 0; i < MockData.faultAlerts.length; i++) {
    if (MockData.faultAlerts[i].id === id) {
      MockData.faultAlerts[i].repaired = true;
      break;
    }
  }
  
  var container = document.getElementById('riskAlertContent');
  renderFaultAlerts(container);
}

// ==========================================
// 电池报警
// ==========================================
function renderBatteryAlerts(container) {
  var paginated = MockData.getPageData(MockData.batteryAlerts, batteryAlertPage);
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var a = paginated.list[i];
    var typeMap = {
      '温度差异报警': t('riskAlert.batteryTempDiff'),
      '电池高温报警': t('riskAlert.batteryHighTemp'),
      'SOC低报警': t('riskAlert.batteryLowSOC'),
      'SOC跳变报警': t('riskAlert.batterySOCJump'),
      '充电故障报警': t('riskAlert.batteryChargeFault')
    };
    
    tableRows += '<tr>' +
      '<td>' + a.id + '</td>' +
      '<td><strong>' + a.plate + '</strong></td>' +
      '<td>' + a.alertTime + '</td>' +
      '<td><span class="badge badge-warning">' + (typeMap[a.riskType] || a.riskType) + '</span></td>' +
      '<td>' +
      (a.repaired
        ? '<span class="repair-notice"><i class="fas fa-check-circle"></i> ' + t('riskAlert.repairSuccess') + '</span>'
        : '<button class="btn btn-sm btn-success" onclick="repairBatteryAlert(' + a.id + ')"><i class="fas fa-tools"></i> ' + t('common.repair') + '</button>') +
      '</td>' +
      '</tr>';
  }
  
  var html = '<div class="card">';
  html += '  <div class="table-container">';
  html += '    <table><thead><tr>';
  html += '      <th>' + t('common.serialNo') + '</th><th>' + t('riskAlert.plate') + '</th><th>' + t('riskAlert.alertTime') + '</th><th>' + t('riskAlert.riskType') + '</th><th>' + t('common.operation') + '</th>';
  html += '    </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '  </div>';
  html += '  <div id="batteryAlertPagination"></div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  renderPagination(document.getElementById('batteryAlertPagination'), paginated, function(page) {
    batteryAlertPage = page;
    renderBatteryAlerts(container);
  });
}

function repairBatteryAlert(id) {
  if (!confirm(t('riskAlert.repairConfirm'))) return;
  
  for (var i = 0; i < MockData.batteryAlerts.length; i++) {
    if (MockData.batteryAlerts[i].id === id) {
      MockData.batteryAlerts[i].repaired = true;
      break;
    }
  }
  
  var container = document.getElementById('riskAlertContent');
  renderBatteryAlerts(container);
}
