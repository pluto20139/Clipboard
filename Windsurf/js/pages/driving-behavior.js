/**
 * 驾驶行为页面
 * pages/driving-behavior.js
 */

var drivingTab = 'record';
var drivingRecordPage = 1;
var drivingReportPage = 1;
var drivingReportTimeMode = 'week';

function renderDrivingBehavior(container) {
  var html = '';
  html += '<div class="page-header"><h2>' + t('driving.title') + '</h2><p>' + t('driving.desc') + '</p></div>';
  
  // Tabs
  html += '<div class="tabs">';
  html += '  <div class="tab-item' + (drivingTab === 'record' ? ' active' : '') + '" data-tab="record">' + t('driving.tabRecord') + '</div>';
  html += '  <div class="tab-item' + (drivingTab === 'report' ? ' active' : '') + '" data-tab="report">' + t('driving.tabReport') + '</div>';
  html += '</div>';
  
  html += '<div id="drivingContent"></div>';
  
  container.innerHTML = html;
  
  var tabs = container.querySelectorAll('.tab-item');
  for (var i = 0; i < tabs.length; i++) {
    (function(tab) {
      tab.addEventListener('click', function() {
        drivingTab = tab.dataset.tab;
        renderDrivingBehavior(container);
      });
    })(tabs[i]);
  }
  
  var contentArea = document.getElementById('drivingContent');
  if (drivingTab === 'record') renderDrivingRecords(contentArea);
  else renderDrivingReports(contentArea);
}

// ==========================================
// 驾驶预警记录
// ==========================================
function renderDrivingRecords(container) {
  var paginated = MockData.getPageData(MockData.drivingRecords, drivingRecordPage);
  
  var riskEventMap = {
    '急加速': t('dashboard.riskTypes.rapidAccel'),
    '急转弯': t('dashboard.riskTypes.sharpTurn'),
    '急减速': t('dashboard.riskTypes.rapidDecel'),
    '侧翻': t('dashboard.riskTypes.rollover'),
    '疲劳驾驶': t('dashboard.riskTypes.fatigueDriving'),
    '对车AEB制动': t('dashboard.riskTypes.aebVehicleBrake'),
    '对人AEB制动': t('dashboard.riskTypes.aebPedestrianBrake'),
    '对车AEB预警': t('dashboard.riskTypes.aebVehicleWarning'),
    '对人AEB预警': t('dashboard.riskTypes.aebPedestrianWarning')
  };
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var r = paginated.list[i];
    tableRows += '<tr>' +
      '<td>' + r.id + '</td>' +
      '<td><strong>' + r.plate + '</strong></td>' +
      '<td><span class="badge badge-danger">' + (riskEventMap[r.riskEvent] || r.riskEvent) + '</span></td>' +
      '<td>' + r.triggerTime + '</td>' +
      '<td style="font-size:12px;">' + r.location + '</td>' +
      '<td>' + r.speed + '</td>' +
      '</tr>';
  }
  
  var html = '<div class="card">';
  html += '  <div class="toolbar">';
  html += '    <div class="toolbar-left">';
  html += '      <div class="search-bar" style="margin-bottom:0;">';
  html += '        <input type="text" class="form-control" id="drivingSearchPlate" placeholder="' + t('driving.plate') + '" style="min-width:130px;">';
  html += '        <input type="date" class="form-control" id="drivingSearchDate" style="min-width:140px;">';
  html += '        <select class="form-control" id="drivingSearchEvent" style="min-width:130px;">';
  html += '          <option value="">' + t('driving.triggerRisk') + '</option>';
  html += '          <option value="急加速">' + t('dashboard.riskTypes.rapidAccel') + '</option>';
  html += '          <option value="急转弯">' + t('dashboard.riskTypes.sharpTurn') + '</option>';
  html += '          <option value="急减速">' + t('dashboard.riskTypes.rapidDecel') + '</option>';
  html += '          <option value="侧翻">' + t('dashboard.riskTypes.rollover') + '</option>';
  html += '          <option value="疲劳驾驶">' + t('dashboard.riskTypes.fatigueDriving') + '</option>';
  html += '          <option value="对车AEB制动">' + t('dashboard.riskTypes.aebVehicleBrake') + '</option>';
  html += '          <option value="对人AEB制动">' + t('dashboard.riskTypes.aebPedestrianBrake') + '</option>';
  html += '          <option value="对车AEB预警">' + t('dashboard.riskTypes.aebVehicleWarning') + '</option>';
  html += '          <option value="对人AEB预警">' + t('dashboard.riskTypes.aebPedestrianWarning') + '</option>';
  html += '        </select>';
  html += '        <button class="btn btn-primary" onclick="searchDrivingRecords()"><i class="fas fa-search"></i> ' + t('common.search') + '</button>';
  html += '        <button class="btn" onclick="resetDrivingSearch()"><i class="fas fa-undo"></i> ' + t('common.reset') + '</button>';
  html += '      </div>';
  html += '    </div>';
  html += '  </div>';
  html += '  <div class="table-container">';
  html += '    <table><thead><tr>';
  html += '      <th>' + t('common.serialNo') + '</th><th>' + t('driving.plate') + '</th><th>' + t('driving.triggerRisk') + '</th>';
  html += '      <th>' + t('driving.triggerTime') + '</th><th>' + t('driving.triggerLocation') + '</th><th>' + t('driving.speed') + '</th>';
  html += '    </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '  </div>';
  html += '  <div id="drivingRecordPagination"></div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  renderPagination(document.getElementById('drivingRecordPagination'), paginated, function(page) {
    drivingRecordPage = page;
    renderDrivingRecords(container);
  });
}

function searchDrivingRecords() {
  var plate = document.getElementById('drivingSearchPlate').value.trim().toUpperCase();
  var date = document.getElementById('drivingSearchDate').value;
  var event = document.getElementById('drivingSearchEvent').value;
  
  var filtered = MockData.drivingRecords;
  if (plate) filtered = filtered.filter(function(r) { return r.plate.includes(plate); });
  if (date) filtered = filtered.filter(function(r) { return r.triggerTime.startsWith(date); });
  if (event) filtered = filtered.filter(function(r) { return r.riskEvent === event; });
  
  drivingRecordPage = 1;
  var paginated = MockData.getPageData(filtered, drivingRecordPage);
  
  var container = document.getElementById('drivingContent');
  renderDrivingRecords(container);
  
  setTimeout(function() {
    var table = container.querySelector('table tbody');
    if (paginated.list.length === 0) {
      table.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:#999;">' + t('common.noData') + '</td></tr>';
    } else {
      var riskEventMap = {
        '急加速': t('dashboard.riskTypes.rapidAccel'), '急转弯': t('dashboard.riskTypes.sharpTurn'),
        '急减速': t('dashboard.riskTypes.rapidDecel'), '侧翻': t('dashboard.riskTypes.rollover'),
        '疲劳驾驶': t('dashboard.riskTypes.fatigueDriving'), '对车AEB制动': t('dashboard.riskTypes.aebVehicleBrake'),
        '对人AEB制动': t('dashboard.riskTypes.aebPedestrianBrake'), '对车AEB预警': t('dashboard.riskTypes.aebVehicleWarning'),
        '对人AEB预警': t('dashboard.riskTypes.aebPedestrianWarning')
      };
      var rows = '';
      for (var i = 0; i < paginated.list.length; i++) {
        var r = paginated.list[i];
        rows += '<tr><td>' + r.id + '</td><td><strong>' + r.plate + '</strong></td>' +
          '<td><span class="badge badge-danger">' + (riskEventMap[r.riskEvent] || r.riskEvent) + '</span></td>' +
          '<td>' + r.triggerTime + '</td><td style="font-size:12px;">' + r.location + '</td><td>' + r.speed + '</td></tr>';
      }
      table.innerHTML = rows;
    }
    renderPagination(document.getElementById('drivingRecordPagination'), paginated, function(page) {
      drivingRecordPage = page;
      renderDrivingRecords(container);
    });
  }, 50);
}

function resetDrivingSearch() {
  document.getElementById('drivingSearchPlate').value = '';
  document.getElementById('drivingSearchDate').value = '';
  document.getElementById('drivingSearchEvent').value = '';
  drivingRecordPage = 1;
  renderDrivingRecords(document.getElementById('drivingContent'));
}

// ==========================================
// 驾驶报告
// ==========================================
function renderDrivingReports(container) {
  var paginated = MockData.getPageData(MockData.drivingReports, drivingReportPage);
  
  var tableRows = '';
  for (var i = 0; i < paginated.list.length; i++) {
    var r = paginated.list[i];
    tableRows += '<tr>' +
      '<td>' + r.id + '</td>' +
      '<td>' + r.reportTime + '</td>' +
      '<td><strong>' + r.plate + '</strong></td>' +
      '<td><span class="badge ' + getRiskLevelClass(r.riskLevel) + '">' + getRiskLevelText(r.riskLevel) + '</span></td>' +
      '<td>' + r.mileage.toLocaleString() + '</td>' +
      '<td>' + r.riskCount + '</td>' +
      '<td><strong>' + r.score + '</strong></td>' +
      '<td><button class="btn btn-text btn-sm" onclick="showDrivingReportDetail(' + r.id + ')">' + t('driving.viewDetail') + '</button></td>' +
      '</tr>';
  }
  
  var html = '<div class="card">';
  html += '  <div class="toolbar">';
  html += '    <div class="toolbar-left">';
  html += '      <div class="time-switch">';
  html += '        <div class="switch-item' + (drivingReportTimeMode === 'week' ? ' active' : '') + '" data-mode="week">' + t('driving.week') + '</div>';
  html += '        <div class="switch-item' + (drivingReportTimeMode === 'month' ? ' active' : '') + '" data-mode="month">' + t('driving.month') + '</div>';
  html += '      </div>';
  html += '    </div>';
  html += '  </div>';
  html += '  <div class="table-container">';
  html += '    <table><thead><tr>';
  html += '      <th>' + t('common.serialNo') + '</th><th>' + t('driving.reportTime') + '</th><th>' + t('driving.plate') + '</th>';
  html += '      <th>' + t('driving.riskLevel') + '</th><th>' + t('driving.mileage') + '</th><th>' + t('driving.riskCount') + '</th>';
  html += '      <th>' + t('driving.score') + '</th><th>' + t('common.operation') + '</th>';
  html += '    </tr></thead><tbody>' + tableRows + '</tbody></table>';
  html += '  </div>';
  html += '  <div id="drivingReportPagination"></div>';
  html += '</div>';
  
  container.innerHTML = html;
  
  // Time switch
  var switches = container.querySelectorAll('.switch-item');
  for (var i = 0; i < switches.length; i++) {
    (function(s) {
      s.addEventListener('click', function() {
        drivingReportTimeMode = s.dataset.mode;
        renderDrivingReports(container);
      });
    })(switches[i]);
  }
  
  renderPagination(document.getElementById('drivingReportPagination'), paginated, function(page) {
    drivingReportPage = page;
    renderDrivingReports(container);
  });
}

// ==========================================
// 驾驶报告详情
// ==========================================
function showDrivingReportDetail(id) {
  var r = null;
  for (var i = 0; i < MockData.drivingReports.length; i++) {
    if (MockData.drivingReports[i].id === id) { r = MockData.drivingReports[i]; break; }
  }
  if (!r) return;
  
  var content = '';
  
  // Report period & basic info
  content += '<div class="detail-grid">';
  content += '  <div class="detail-item"><span class="label">' + t('driving.reportPeriod') + '</span><span class="value">' + r.reportTime + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('driving.vin') + '</span><span class="value" style="font-size:12px;">' + r.vin + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('driving.model') + '</span><span class="value">' + r.model + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('driving.plateLabel') + '</span><span class="value">' + r.plate + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('driving.color') + '</span><span class="value">' + r.color + '</span></div>';
  content += '  <div class="detail-item"><span class="label">' + t('driving.age') + '</span><span class="value">' + r.age + '</span></div>';
  content += '</div>';
  
  // Overview
  content += '<h4 style="margin:16px 0 12px;font-size:14px;font-weight:600;">' + t('driving.overview') + '</h4>';
  content += '<div class="overview-grid">';
  content += '  <div class="overview-item"><div class="value">' + r.totalMileage.toLocaleString() + '</div><div class="label">' + t('driving.totalMileage') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.totalDuration + '</div><div class="label">' + t('driving.totalDuration') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.nightMileage.toLocaleString() + '</div><div class="label">' + t('driving.nightMileage') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.nightDuration + '</div><div class="label">' + t('driving.nightDuration') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.continuousDrive + '</div><div class="label">' + t('driving.continuousDrive') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.fatiguePer100km + '</div><div class="label">' + t('driving.fatiguePer100km') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.aebPer100km + '</div><div class="label">' + t('driving.aebPer100km') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.rapidAccelCount + '</div><div class="label">' + t('driving.rapidAccelCount') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.rapidDecelCount + '</div><div class="label">' + t('driving.rapidDecelCount') + '</div></div>';
  content += '  <div class="overview-item"><div class="value">' + r.sharpTurnCount + '</div><div class="label">' + t('driving.sharpTurnCount') + '</div></div>';
  content += '</div>';
  
  // Charts
  content += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">';
  content += '  <div><h5 style="font-size:13px;margin-bottom:8px;color:#666;">' + t('driving.mileageTrend') + '</h5><div class="chart-container-sm" id="mileageTrendChart"></div></div>';
  content += '  <div><h5 style="font-size:13px;margin-bottom:8px;color:#666;">' + t('driving.drivingTimeRatio') + '</h5><div class="chart-container-sm" id="timeRatioChart"></div></div>';
  content += '  <div><h5 style="font-size:13px;margin-bottom:8px;color:#666;">' + t('driving.areaDistribution') + '</h5><div class="chart-container-sm" id="areaChart"></div></div>';
  content += '  <div><h5 style="font-size:13px;margin-bottom:8px;color:#666;">' + t('driving.riskTrend') + '</h5><div class="chart-container-sm" id="riskTrendChart"></div></div>';
  content += '</div>';
  
  // Suggestions
  content += '<div class="suggestions-box">';
  content += '  <h4>' + t('driving.suggestions') + '</h4>';
  content += '  <p>' + t('driving.suggestionsContent').replace(/\n/g, '<br>') + '</p>';
  content += '</div>';
  
  showModal(t('driving.reportDetail'), content, { large: true });
  
  // Render charts after modal opens
  setTimeout(function() {
    renderMileageTrendChart(r.dailyMileage);
    renderTimeRatioChart(r.dayRatio, r.nightRatio);
    renderAreaChart(r.areaDistribution);
    renderRiskTrendChart(r.riskTrend);
  }, 200);
}

function renderMileageTrendChart(data) {
  var dom = document.getElementById('mileageTrendChart');
  if (!dom) return;
  var chart = echarts.init(dom);
  chart.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: '8%', right: '5%', top: '10%', bottom: '15%' },
    xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], axisLabel: { fontSize: 10 } },
    yAxis: { type: 'value', name: 'km', axisLabel: { fontSize: 10 } },
    series: [{ type: 'line', data: data, smooth: true, lineStyle: { color: '#1890ff' }, areaStyle: { color: 'rgba(24,144,255,0.1)' }, symbol: 'circle', symbolSize: 6 }]
  });
}

function renderTimeRatioChart(day, night) {
  var dom = document.getElementById('timeRatioChart');
  if (!dom) return;
  var chart = echarts.init(dom);
  chart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {c}%' },
    series: [{
      type: 'pie',
      radius: ['40%', '65%'],
      center: ['50%', '50%'],
      data: [
        { value: day, name: t('driving.day'), itemStyle: { color: '#1890ff' } },
        { value: night, name: t('driving.night'), itemStyle: { color: '#2f54eb' } }
      ],
      label: { fontSize: 11 },
      emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0,0,0,0.2)' } }
    }]
  });
}

function renderAreaChart(data) {
  var dom = document.getElementById('areaChart');
  if (!dom) return;
  var chart = echarts.init(dom);
  var colors = ['#1890ff', '#52c41a', '#faad14', '#ff4d4f', '#d9d9d9'];
  chart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {c}%' },
    series: [{
      type: 'pie',
      radius: ['40%', '65%'],
      data: data.map(function(d, i) { return { value: d.ratio, name: d.name, itemStyle: { color: colors[i % colors.length] } }; }),
      label: { fontSize: 11 },
      emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0,0,0,0.2)' } }
    }]
  });
}

function renderRiskTrendChart(data) {
  var dom = document.getElementById('riskTrendChart');
  if (!dom) return;
  var chart = echarts.init(dom);
  chart.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: '8%', right: '5%', top: '10%', bottom: '15%' },
    xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], axisLabel: { fontSize: 10 } },
    yAxis: { type: 'value', axisLabel: { fontSize: 10 } },
    series: [{ type: 'line', data: data, smooth: true, lineStyle: { color: '#ff4d4f' }, areaStyle: { color: 'rgba(255,77,79,0.1)' }, symbol: 'circle', symbolSize: 6 }]
  });
}
