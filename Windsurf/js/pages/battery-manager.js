/**
 * 电池管理页面
 * pages/battery-manager.js
 */

var batteryTab = 'monitor';
var chargePage = 1;
var dischargePage = 1;

function renderBatteryManager(container) {
  var html = '';
  html += '<div class="page-header"><h2>' + t('battery.title') + '</h2><p>' + t('battery.desc') + '</p></div>';
  
  // Tabs
  html += '<div class="tabs">';
  html += '  <div class="tab-item' + (batteryTab === 'monitor' ? ' active' : '') + '" data-tab="monitor">' + t('battery.tabMonitor') + '</div>';
  html += '  <div class="tab-item' + (batteryTab === 'charge' ? ' active' : '') + '" data-tab="charge">' + t('battery.tabCharge') + '</div>';
  html += '</div>';
  
  html += '<div id="batteryContent"></div>';
  
  container.innerHTML = html;
  
  var tabs = container.querySelectorAll('.tab-item');
  for (var i = 0; i < tabs.length; i++) {
    (function(tab) {
      tab.addEventListener('click', function() {
        batteryTab = tab.dataset.tab;
        renderBatteryManager(container);
      });
    })(tabs[i]);
  }
  
  var contentArea = document.getElementById('batteryContent');
  if (batteryTab === 'monitor') renderBatteryMonitor(contentArea);
  else renderChargeRecords(contentArea);
}

// ==========================================
// 电池监控
// ==========================================
function renderBatteryMonitor(container) {
  var html = '';
  html += '<div class="card">';
  html += '  <div class="toolbar">';
  html += '    <div class="toolbar-right">';
  html += '      <div class="search-bar" style="margin-bottom:0;">';
  html += '        <input type="text" class="form-control" id="batterySearchPlate" placeholder="' + t('battery.plate') + '" style="min-width:160px;">';
  html += '        <button class="btn btn-primary" onclick="searchBatteryMonitor()"><i class="fas fa-search"></i> ' + t('common.search') + '</button>';
  html += '        <button class="btn" onclick="resetBatterySearch()"><i class="fas fa-undo"></i> ' + t('common.reset') + '</button>';
  html += '      </div>';
  html += '    </div>';
  html += '  </div>';
  html += '  <div class="battery-grid" id="batteryCardGrid">';
  html += '  </div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  renderBatteryCards();
}

function renderBatteryCards() {
  var grid = document.getElementById('batteryCardGrid');
  if (!grid) return;
  
  var html = '';
  for (var i = 0; i < MockData.vehicles.length; i++) {
    var v = MockData.vehicles[i];
    var isLow = v.batteryLevel < 10;
    var socValue = v.batteryLevel;
    var healthValue = Math.floor(Math.random() * 20 + 80);
    var avgTemp = (Math.random() * 15 + 25).toFixed(1);
    var rangeValue = Math.floor(v.batteryLevel * 4.2);
    var chargeCount = Math.floor(Math.random() * 200 + 50);
    
    html += '<div class="battery-card' + (isLow ? ' low-battery' : '') + '" onclick="showBatteryDetail(\'' + v.plate + '\')">';
    html += '  <div class="battery-card-header">';
    html += '    <span class="plate">' + v.plate + '</span>';
    html += (isLow ? '<span class="badge badge-danger">' + t('battery.lowBatteryWarning') + '</span>' : '');
    html += '  </div>';
    html += '  <div class="battery-card-body">';
    html += '    <div class="battery-metric"><div class="value">' + healthValue + '%</div><div class="label">' + t('battery.health') + '</div></div>';
    html += '    <div class="battery-metric"><div class="value">' + socValue + '%</div><div class="label">' + t('battery.soc') + '</div></div>';
    html += '    <div class="battery-metric"><div class="value">' + avgTemp + '℃</div><div class="label">' + t('battery.avgTemp') + '</div></div>';
    html += '    <div class="battery-metric"><div class="value">' + rangeValue + '</div><div class="label">' + t('battery.range') + '</div></div>';
    html += '  </div>';
    html += '  <div style="margin-top:12px;padding-top:12px;border-top:1px solid #f0f0f0;text-align:center;font-size:12px;color:#999;">';
    html += t('battery.chargeCount') + ': ' + chargeCount;
    html += '  </div>';
    html += '</div>';
  }
  
  grid.innerHTML = html;
}

function searchBatteryMonitor() {
  var plate = document.getElementById('batterySearchPlate').value.trim().toUpperCase();
  var grid = document.getElementById('batteryCardGrid');
  if (!grid) return;
  
  var cards = grid.querySelectorAll('.battery-card');
  for (var i = 0; i < cards.length; i++) {
    var card = cards[i];
    var plateText = card.querySelector('.plate').textContent;
    if (!plate || plateText.includes(plate)) {
      card.style.display = '';
    } else {
      card.style.display = 'none';
    }
  }
}

function resetBatterySearch() {
  document.getElementById('batterySearchPlate').value = '';
  var grid = document.getElementById('batteryCardGrid');
  if (grid) {
    var cards = grid.querySelectorAll('.battery-card');
    for (var i = 0; i < cards.length; i++) {
      cards[i].style.display = '';
    }
  }
}

// ==========================================
// 电池详情弹窗
// ==========================================
function showBatteryDetail(plate) {
  var v = null;
  for (var i = 0; i < MockData.vehicles.length; i++) {
    if (MockData.vehicles[i].plate === plate) { v = MockData.vehicles[i]; break; }
  }
  if (!v) return;
  
  var healthValue = Math.floor(Math.random() * 20 + 80);
  var avgTemp = (Math.random() * 15 + 25).toFixed(1);
  var rangeValue = Math.floor(v.batteryLevel * 4.2);
  var chargeCount = Math.floor(Math.random() * 200 + 50);
  
  // Generate daily consumption data (7 days)
  var dailyData = [];
  for (var i = 0; i < 7; i++) {
    dailyData.push((Math.random() * 10 + 15).toFixed(1));
  }
  
  var content = '';
  content += '<div class="detail-grid">';
  content += '  <div class="detail-item"><span class="label">' + t('battery.plate') + '</span><span class="value">' + v.plate + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('battery.health') + '</span><span class="value">' + healthValue + '%</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('battery.soc') + '</span><span class="value">' + v.batteryLevel + '%</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('battery.avgTemp') + '</span><span class="value">' + avgTemp + '℃</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('battery.range') + '</span><span class="value">' + rangeValue + ' km</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('battery.chargeCount') + '</span><span class="value">' + chargeCount + '</span></div>';
  content += '</div>';
  
  content += '<h4 style="font-size:14px;font-weight:600;margin-bottom:12px;">' + t('battery.dailyConsumption') + '</h4>';
  content += '<div class="chart-container" id="batteryConsumptionChart" style="height:300px;"></div>';
  
  showModal(t('battery.detailTitle'), content, { large: true });
  
  setTimeout(function() {
    var dom = document.getElementById('batteryConsumptionChart');
    if (!dom) return;
    var chart = echarts.init(dom);
    chart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: '8%', right: '5%', top: '10%', bottom: '15%' },
      xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], axisLabel: { fontSize: 11 } },
      yAxis: { type: 'value', name: 'kwh/100km', axisLabel: { fontSize: 11 } },
      series: [{
        type: 'line',
        data: dailyData,
        smooth: true,
        lineStyle: { color: '#52c41a', width: 3 },
        itemStyle: { color: '#52c41a' },
        areaStyle: { color: 'rgba(82,196,26,0.1)' },
        symbol: 'circle',
        symbolSize: 8,
        markLine: {
          data: [{ type: 'average', name: 'Avg' }],
          lineStyle: { color: '#ff4d4f', type: 'dashed' },
          label: { fontSize: 11 }
        }
      }]
    });
  }, 200);
}

// ==========================================
// 充放电记录
// ==========================================
var chargeDischargeTab = 'charge';

function renderChargeRecords(container) {
  var html = '';
  html += '<div class="card">';
  
  // Sub tabs
  html += '  <div class="tabs" style="margin-bottom:16px;">';
  html += '    <div class="tab-item' + (chargeDischargeTab === 'charge' ? ' active' : '') + '" data-subtab="charge">' + t('battery.chargeTab') + '</div>';
  html += '    <div class="tab-item' + (chargeDischargeTab === 'discharge' ? ' active' : '') + '" data-subtab="discharge">' + t('battery.dischargeTab') + '</div>';
  html += '  </div>';
  
  html += '  <div class="toolbar">';
  html += '    <div class="toolbar-right">';
  html += '      <div class="search-bar" style="margin-bottom:0;">';
  html += '        <input type="text" class="form-control" id="chargeSearchPlate" placeholder="' + t('battery.plate') + '" style="min-width:160px;">';
  html += '        <button class="btn btn-primary" onclick="searchChargeRecords()"><i class="fas fa-search"></i> ' + t('common.search') + '</button>';
  html += '        <button class="btn" onclick="resetChargeSearch()"><i class="fas fa-undo"></i> ' + t('common.reset') + '</button>';
  html += '      </div>';
  html += '    </div>';
  html += '  </div>';
  
  html += '  <div id="chargeTableContent"></div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  // Sub tab click
  var subTabs = container.querySelectorAll('[data-subtab]');
  for (var i = 0; i < subTabs.length; i++) {
    (function(tab) {
      tab.addEventListener('click', function() {
        chargeDischargeTab = tab.dataset.subtab;
        renderChargeRecords(container);
      });
    })(subTabs[i]);
  }
  
  // Render table
  var tableArea = document.getElementById('chargeTableContent');
  if (chargeDischargeTab === 'charge') renderChargeTable(tableArea);
  else renderDischargeTable(tableArea);
}

function renderChargeTable(container) {
  var paginated = MockData.getPageData(MockData.chargeRecords, chargePage);
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var r = paginated.list[i];
    tableRows += '<tr>' +
      '<td>' + r.id + '</td>' +
      '<td><strong>' + r.plate + '</strong></td>' +
      '<td>' + r.chargeTime + '</td>' +
      '<td>' + r.voltage + '</td>' +
      '<td>' + r.current + '</td>' +
      '<td>' + r.power + '</td>' +
      '<td>' + r.beforeCharge + '%</td>' +
      '<td>' + r.afterCharge + '%</td>' +
      '<td>' + r.duration + '</td>' +
      '</tr>';
  }
  
  var html = '<div class="table-container">';
  html += '  <table><thead><tr>';
  html += '    <th>' + t('common.serialNo') + '</th><th>' + t('battery.plate') + '</th><th>' + t('battery.chargeTime') + '</th>';
  html += '    <th>' + t('battery.voltage') + '</th><th>' + t('battery.current') + '</th><th>' + t('battery.power') + '</th>';
  html += '    <th>' + t('battery.before\u7535\u91cf') + '</th><th>' + t('battery.after\u7535\u91cf') + '</th><th>' + t('battery.duration') + '</th>';
  html += '  </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '</div>';
  html += '<div id="chargeRecordPagination"></div>';
  
  container.innerHTML = html;
  
  renderPagination(document.getElementById('chargeRecordPagination'), paginated, function(page) {
    chargePage = page;
    renderChargeTable(container);
  });
}

function renderDischargeTable(container) {
  var paginated = MockData.getPageData(MockData.dischargeRecords, dischargePage);
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var r = paginated.list[i];
    tableRows += '<tr>' +
      '<td>' + r.id + '</td>' +
      '<td><strong>' + r.plate + '</strong></td>' +
      '<td>' + r.dischargeTime + '</td>' +
      '<td>' + r.voltage + '</td>' +
      '<td>' + r.current + '</td>' +
      '<td>' + r.power + '</td>' +
      '<td>' + r.beforeDischarge + '%</td>' +
      '<td>' + r.afterDischarge + '%</td>' +
      '<td>' + r.duration + '</td>' +
      '</tr>';
  }
  
  var html = '<div class="table-container">';
  html += '  <table><thead><tr>';
  html += '    <th>' + t('common.serialNo') + '</th><th>' + t('battery.plate') + '</th><th>' + t('battery.dischargeTime') + '</th>';
  html += '    <th>' + t('battery.voltage') + '</th><th>' + t('battery.current') + '</th><th>' + t('battery.power') + '</th>';
  html += '    <th>' + t('battery.beforeDischarge') + '</th><th>' + t('battery.afterDischarge') + '</th><th>' + t('battery.duration') + '</th>';
  html += '  </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '</div>';
  html += '<div id="dischargeRecordPagination"></div>';
  
  container.innerHTML = html;
  
  renderPagination(document.getElementById('dischargeRecordPagination'), paginated, function(page) {
    dischargePage = page;
    renderDischargeTable(container);
  });
}

function searchChargeRecords() {
  var plate = document.getElementById('chargeSearchPlate').value.trim().toUpperCase();
  // Simple filter - just re-render
  var container = document.getElementById('chargeTableContent');
  if (chargeDischargeTab === 'charge') renderChargeTable(container);
  else renderDischargeTable(container);
}

function resetChargeSearch() {
  document.getElementById('chargeSearchPlate').value = '';
  chargePage = 1;
  dischargePage = 1;
  var container = document.getElementById('chargeTableContent');
  if (chargeDischargeTab === 'charge') renderChargeTable(container);
  else renderDischargeTable(container);
}
