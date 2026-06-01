/**
 * 数据看板页面
 * pages/dashboard.js
 */

function renderDashboard(container) {
  var stats = MockData.stats;
  
  var html = '';
  html += '<div class="page-header"><h2>' + t('dashboard.title') + '</h2><p>' + t('dashboard.desc') + '</p></div>';
  
  // Stats Cards
  html += '<div class="stats-grid">';
  html += '  <div class="stat-card"><div class="stat-icon blue"><i class="fas fa-truck"></i></div><div class="stat-info"><div class="stat-value">' + stats.totalVehicles + '</div><div class="stat-label">' + t('dashboard.totalVehicles') + '</div></div></div>';
  html += '  <div class="stat-card"><div class="stat-icon green"><i class="fas fa-wifi"></i></div><div class="stat-info"><div class="stat-value">' + stats.online + '</div><div class="stat-label">' + t('dashboard.online') + '</div></div></div>';
  html += '  <div class="stat-card"><div class="stat-icon orange"><i class="fas fa-wifi-slash"></i></div><div class="stat-info"><div class="stat-value">' + stats.offline + '</div><div class="stat-label">' + t('dashboard.offline') + '</div></div></div>';
  html += '  <div class="stat-card"><div class="stat-icon blue"><i class="fas fa-road"></i></div><div class="stat-info"><div class="stat-value">' + stats.todayMileage.toLocaleString() + '</div><div class="stat-label">' + t('dashboard.todayMileage') + '</div></div></div>';
  html += '  <div class="stat-card"><div class="stat-icon purple"><i class="fas fa-route"></i></div><div class="stat-info"><div class="stat-value">' + (stats.totalMileage / 10000).toFixed(1) + '万</div><div class="stat-label">' + t('dashboard.totalMileage') + '</div></div></div>';
  html += '  <div class="stat-card"><div class="stat-icon red"><i class="fas fa-exclamation-circle"></i></div><div class="stat-info"><div class="stat-value">' + stats.todayDriveAlert + '</div><div class="stat-label">' + t('dashboard.todayDriveAlert') + '</div></div></div>';
  html += '  <div class="stat-card"><div class="stat-icon orange"><i class="fas fa-draw-polygon"></i></div><div class="stat-info"><div class="stat-value">' + stats.todayFenceAlert + '</div><div class="stat-label">' + t('dashboard.todayFenceAlert') + '</div></div></div>';
  html += '  <div class="stat-card"><div class="stat-icon red"><i class="fas fa-bug"></i></div><div class="stat-info"><div class="stat-value">' + stats.todayFaultAlert + '</div><div class="stat-label">' + t('dashboard.todayFaultAlert') + '</div></div></div>';
  html += '  <div class="stat-card"><div class="stat-icon cyan"><i class="fas fa-battery-quarter"></i></div><div class="stat-info"><div class="stat-value">' + stats.todayLowBattery + '</div><div class="stat-label">' + t('dashboard.todayLowBattery') + '</div></div></div>';
  html += '</div>';
  
  // Charts Row
  html += '<div class="dashboard-grid">';
  html += '  <div class="card"><div class="card-header"><h3>' + t('dashboard.drivingRisk') + '</h3></div><div class="chart-container" id="drivingRiskChart"></div></div>';
  html += '  <div class="card"><div class="card-header"><h3>' + t('dashboard.alertRanking') + '</h3></div><div id="alertRankingContent"></div></div>';
  html += '</div>';
  
  // Map
  html += '<div class="card"><div class="card-header"><h3>' + t('dashboard.realtimeMap') + '</h3></div><div class="chart-container" id="vehicleMapChart"></div></div>';
  
  container.innerHTML = html;

  setTimeout(function() {
    renderDrivingRiskChart();
    renderVehicleMapChart();
    renderAlertRanking();
  }, 100);
}

function renderDrivingRiskChart() {
  var chartDom = document.getElementById('drivingRiskChart');
  if (!chartDom) return;
  
  var myChart = echarts.init(chartDom);
  
  var riskTypes = [
    t('dashboard.riskTypes.rapidAccel'), t('dashboard.riskTypes.sharpTurn'),
    t('dashboard.riskTypes.rapidDecel'), t('dashboard.riskTypes.rollover'),
    t('dashboard.riskTypes.fatigueDriving'), t('dashboard.riskTypes.aebVehicleBrake'),
    t('dashboard.riskTypes.aebPedestrianBrake'), t('dashboard.riskTypes.aebVehicleWarning'),
    t('dashboard.riskTypes.aebPedestrianWarning')
  ];
  
  var colors = ['#1890ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1', '#13c2c2', '#eb2f96', '#fa8c16', '#2f54eb'];
  
  var series = MockData.drivingRiskData.map(function(item, idx) {
    return {
      name: riskTypes[idx] || item.name,
      type: 'bar',
      stack: 'total',
      barWidth: '60%',
      itemStyle: { color: colors[idx % colors.length] },
      data: item.data
    };
  });
  
  var hours = [];
  for (var i = 0; i < 24; i++) hours.push(i + ':00');
  
  var option = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { data: riskTypes, type: 'scroll', bottom: 0, textStyle: { fontSize: 11 } },
    grid: { left: '3%', right: '4%', bottom: '25%', top: '5%', containLabel: true },
    xAxis: { type: 'category', data: hours, axisLabel: { fontSize: 11, interval: 2 } },
    yAxis: { type: 'value', name: t('dashboard.alertCount') },
    series: series
  };
  
  myChart.setOption(option);
  window.addEventListener('resize', function() { myChart.resize(); });
}

function renderVehicleMapChart() {
  var chartDom = document.getElementById('vehicleMapChart');
  if (!chartDom) return;
  
  var myChart = echarts.init(chartDom);
  var positions = MockData.vehiclePositions;
  
  var onlineData = [];
  var offlineData = [];
  
  for (var i = 0; i < positions.length; i++) {
    var p = positions[i];
    var item = {
      value: [p.lng, p.lat, p.speed, p.batteryLevel, p.totalMileage, p.plate],
      name: p.plate
    };
    if (p.isOnline) onlineData.push(item);
    else offlineData.push(item);
  }
  
  var option = {
    tooltip: {
      formatter: function(params) {
        var d = params.data;
        if (!d || !d.value) return '';
        return '<div style="font-size:13px;">' +
          '<b>' + d.name + '</b><br/>' +
          t('dashboard.location') + ': ' + d.value[0].toFixed(4) + ', ' + d.value[1].toFixed(4) + '<br/>' +
          t('dashboard.speed') + ': ' + d.value[2] + ' km/h<br/>' +
          t('dashboard.batteryLevel') + ': ' + d.value[3] + '%<br/>' +
          t('dashboard.totalMileageLabel') + ': ' + d.value[4].toLocaleString() + ' km' +
          '</div>';
      }
    },
    xAxis: { show: false, min: -70.75, max: -70.55 },
    yAxis: { show: false, min: -33.50, max: -33.38 },
    series: [
      {
        name: t('dashboard.online'),
        type: 'scatter',
        data: onlineData,
        symbolSize: function(val) { return val[2] > 0 ? 18 : 12; },
        itemStyle: { color: '#52c41a', opacity: 0.8, borderColor: '#ffffff', borderWidth: 2 },
        emphasis: { itemStyle: { borderColor: '#1890ff', borderWidth: 3 } }
      },
      {
        name: t('dashboard.offline'),
        type: 'scatter',
        data: offlineData,
        symbolSize: 12,
        itemStyle: { color: '#d9d9d9', opacity: 0.6, borderColor: '#ffffff', borderWidth: 2 }
      }
    ]
  };
  
  myChart.setOption(option);
  window.addEventListener('resize', function() { myChart.resize(); });
}

function renderAlertRanking() {
  var container = document.getElementById('alertRankingContent');
  if (!container) return;
  
  var top10 = MockData.alertRanking.slice(0, 10);
  
  var html = '<table><thead><tr>';
  html += '<th>' + t('dashboard.rank') + '</th>';
  html += '<th>' + t('dashboard.plate') + '</th>';
  html += '<th>' + t('dashboard.alertCount') + '</th>';
  html += '</tr></thead><tbody>';
  
  for (var i = 0; i < top10.length; i++) {
    var item = top10[i];
    var color = i === 0 ? '#ff4d4f' : i === 1 ? '#fa8c16' : i === 2 ? '#faad14' : 'inherit';
    html += '<tr>' +
      '<td><span style="font-weight:700;color:' + color + '">' + (i + 1) + '</span></td>' +
      '<td>' + item.plate + '</td>' +
      '<td><span style="font-weight:600;color:' + (i < 3 ? '#ff4d4f' : '#333') + '">' + item.count + '</span></td>' +
      '</tr>';
  }
  
  html += '</tbody></table>';
  container.innerHTML = html;
}
